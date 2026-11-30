import { useRef, useState } from 'react';
import {
  EyeOff,
  Lock,
  Unlock,
  Upload,
  Download,
  Copy,
  Check,
  ShieldCheck,
  AlertCircle,
  Image as ImageIcon,
} from 'lucide-react';

const MAGIC = [0x4b, 0x4f, 0x52, 0x41]; // "KORA"
const HEADER_BYTES = 9; // 4 magic + 1 flag + 4 length

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function deriveAesKey(password, salt) {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 120000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptMessage(text, password) {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(text)
  );
  const cipher = new Uint8Array(cipherBuf);
  const out = new Uint8Array(16 + 12 + cipher.length);
  out.set(salt, 0);
  out.set(iv, 16);
  out.set(cipher, 28);
  return out;
}

async function decryptMessage(payload, password) {
  if (payload.length < 29) {
    throw new Error('Şifreli veri bozuk.');
  }
  const salt = payload.slice(0, 16);
  const iv = payload.slice(16, 28);
  const cipher = payload.slice(28);
  const key = await deriveAesKey(password, salt);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    cipher
  );
  return new TextDecoder().decode(plainBuf);
}

function loadImageToCanvas(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      resolve({ canvas, ctx, width: canvas.width, height: canvas.height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Görsel yüklenemedi.'));
    };
    img.src = url;
  });
}

function writeBitsToPixels(imageData, packetBytes) {
  const data = imageData.data;
  const totalBits = packetBytes.length * 8;
  let bitIdx = 0;

  for (let i = 0; i < data.length && bitIdx < totalBits; i += 4) {
    // Ensure opaque alpha so browser canvas PNG export never alters RGB via premultiplication
    if (data[i + 3] < 255) {
      data[i + 3] = 255;
    }
    for (let ch = 0; ch < 3 && bitIdx < totalBits; ch++) {
      const bytePos = bitIdx >> 3;
      const bitPos = 7 - (bitIdx & 7);
      const bit = (packetBytes[bytePos] >> bitPos) & 1;
      data[i + ch] = (data[i + ch] & 0xfe) | bit;
      bitIdx++;
    }
  }

  return bitIdx === totalBits;
}

function readBytesFromPixels(data, byteCount, startByteOffset = 0) {
  const out = new Uint8Array(byteCount);
  const startBit = startByteOffset * 8;
  const endBit = startBit + byteCount * 8;

  let bitCursor = 0;
  for (let i = 0; i < data.length && bitCursor < endBit; i += 4) {
    for (let ch = 0; ch < 3 && bitCursor < endBit; ch++) {
      if (bitCursor >= startBit) {
        const relBit = bitCursor - startBit;
        const outByte = relBit >> 3;
        const outBitPos = 7 - (relBit & 7);
        out[outByte] |= (data[i + ch] & 1) << outBitPos;
      }
      bitCursor++;
    }
  }
  return out;
}

export default function SteganographyTool() {
  const encodeInputRef = useRef(null);
  const decodeInputRef = useRef(null);

  const [tab, setTab] = useState('encode'); // 'encode' | 'decode'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // Encode state
  const [srcFile, setSrcFile] = useState(null);
  const [srcPreview, setSrcPreview] = useState('');
  const [maxCapacityBytes, setMaxCapacityBytes] = useState(0);
  const [secretText, setSecretText] = useState('');
  const [encPassword, setEncPassword] = useState('');
  const [encodedUrl, setEncodedUrl] = useState('');
  const [encodedName, setEncodedName] = useState('kora-gizli.png');

  // Decode state
  const [decFile, setDecFile] = useState(null);
  const [decPreview, setDecPreview] = useState('');
  const [decPassword, setDecPassword] = useState('');
  const [decodedText, setDecodedText] = useState('');
  const [needsPassword, setNeedsPassword] = useState(false);

  const handleSelectEncodeFile = async (file) => {
    if (!file || !file.type.startsWith('image/')) {
      setError('Lütfen geçerli bir görsel dosyası seçin.');
      return;
    }
    setError('');
    setEncodedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });

    try {
      const { width, height } = await loadImageToCanvas(file);
      const capacity = Math.max(0, Math.floor((width * height * 3) / 8) - HEADER_BYTES - 32);
      setSrcFile(file);
      setMaxCapacityBytes(capacity);
      const preview = URL.createObjectURL(file);
      setSrcPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return preview;
      });
      const base = file.name.replace(/\.[^.]+$/, '');
      setEncodedName(`${base}-gizli.png`);
    } catch {
      setError('Görsel okunamadı.');
    }
  };

  const handleEncode = async () => {
    if (!srcFile) {
      setError('Önce bir kaynak görsel seçin.');
      return;
    }
    if (!secretText.trim()) {
      setError('Gizlenecek metni yazın.');
      return;
    }

    setError('');
    setBusy(true);
    try {
      const { canvas, ctx, width, height } = await loadImageToCanvas(srcFile);
      const imageData = ctx.getImageData(0, 0, width, height);

      const useAes = encPassword.length > 0;
      const payload = useAes
        ? await encryptMessage(secretText, encPassword)
        : new TextEncoder().encode(secretText);

      const totalCapacity = Math.floor((width * height * 3) / 8);
      if (HEADER_BYTES + payload.length > totalCapacity) {
        setError(
          `Mesaj bu görsel için çok uzun (maksimum ~${formatBytes(totalCapacity - HEADER_BYTES)}). Daha büyük bir görsel kullanın.`
        );
        setBusy(false);
        return;
      }

      const packet = new Uint8Array(HEADER_BYTES + payload.length);
      packet.set(MAGIC, 0);
      packet[4] = useAes ? 1 : 0;
      packet[5] = (payload.length >>> 24) & 0xff;
      packet[6] = (payload.length >>> 16) & 0xff;
      packet[7] = (payload.length >>> 8) & 0xff;
      packet[8] = payload.length & 0xff;
      packet.set(payload, HEADER_BYTES);

      const ok = writeBitsToPixels(imageData, packet);
      if (!ok) {
        throw new Error('Piksel kapasitesi yetersiz.');
      }

      ctx.putImageData(imageData, 0, 0);
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      const outUrl = URL.createObjectURL(blob);
      setEncodedUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return outUrl;
      });
    } catch {
      setError('Mesaj gizlenirken bir hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectDecodeFile = (file) => {
    if (!file || !file.type.startsWith('image/')) {
      setError('Lütfen bir PNG görseli seçin.');
      return;
    }
    setError('');
    setDecodedText('');
    setNeedsPassword(false);
    setDecFile(file);
    const preview = URL.createObjectURL(file);
    setDecPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return preview;
    });
  };

  const handleDecode = async () => {
    if (!decFile) {
      setError('Önce içinde gizli mesaj olan PNG görselini seçin.');
      return;
    }
    setError('');
    setDecodedText('');
    setBusy(true);

    try {
      const { ctx, width, height } = await loadImageToCanvas(decFile);
      const { data } = ctx.getImageData(0, 0, width, height);

      const header = readBytesFromPixels(data, HEADER_BYTES, 0);
      const magicValid = MAGIC.every((m, idx) => header[idx] === m);
      if (!magicValid) {
        setError(
          'Bu görselde Kora steganografi verisi bulunamadı (veya görsel WhatsApp/sosyal medya tarafından sıkıştırılmış).'
        );
        setBusy(false);
        return;
      }

      const flag = header[4];
      const len =
        ((header[5] << 24) | (header[6] << 16) | (header[7] << 8) | header[8]) >>> 0;
      const maxPossible = Math.floor((width * height * 3) / 8) - HEADER_BYTES;
      if (len === 0 || len > maxPossible) {
        setError('Gizli veri başlığı bozuk görünüyor.');
        setBusy(false);
        return;
      }

      const payload = readBytesFromPixels(data, len, HEADER_BYTES);
      if (flag === 1) {
        setNeedsPassword(true);
        if (!decPassword) {
          setError('Bu görseldeki mesaj AES-256 ile şifreli. Lütfen parolayı girin.');
          setBusy(false);
          return;
        }
        try {
          const text = await decryptMessage(payload, decPassword);
          setDecodedText(text);
        } catch {
          setError('Parola yanlış veya veri bozulmuş.');
        }
      } else {
        setNeedsPassword(false);
        setDecodedText(new TextDecoder().decode(payload));
      }
    } catch {
      setError('Görsel çözümlenirken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!decodedText) return;
    await navigator.clipboard.writeText(decodedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs text-emerald-400">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>AES-256 + LSB Piksel Gizleme · %100 Tarayıcı İçi</span>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('encode');
              setError('');
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === 'encode'
                ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Mesaj Gizle</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('decode');
              setError('');
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === 'decode'
                ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Unlock className="h-3.5 w-3.5" />
            <span>Mesaj Oku</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ENCODE TAB */}
      {tab === 'encode' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <input
              ref={encodeInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleSelectEncodeFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <div
              onClick={() => encodeInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleSelectEncodeFile(e.dataTransfer.files?.[0]);
              }}
              className="flex min-h-[220px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 p-4 text-center transition-colors hover:border-[var(--ink-primary)]/45"
            >
              {srcPreview ? (
                <img
                  src={srcPreview}
                  alt="Kaynak görsel"
                  className="max-h-56 rounded-xl object-contain"
                />
              ) : (
                <>
                  <ImageIcon className="h-8 w-8 text-[var(--ink-muted)]" />
                  <p className="mt-3 text-sm font-medium text-[var(--ink-primary)]">
                    Taşıyıcı görsel seçin (PNG / JPG / WebP)
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    Çıktı kayıpsız PNG olarak üretilir
                  </p>
                </>
              )}
            </div>

            {srcFile && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 px-4 py-3 font-mono-tech text-xs text-[var(--ink-muted)]">
                <div className="flex justify-between">
                  <span>Dosya</span>
                  <span className="truncate max-w-[180px] text-[var(--ink-primary)]">{srcFile.name}</span>
                </div>
                <div className="mt-1.5 flex justify-between">
                  <span>Maks. Kapasite</span>
                  <span className="text-emerald-400">{formatBytes(maxCapacityBytes)}</span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]">
                Gizlenecek Mesaj
              </label>
              <textarea
                rows={5}
                value={secretText}
                onChange={(e) => setSecretText(e.target.value)}
                placeholder="Görselin piksellerine gömülecek gizli metni yazın..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-3.5 text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]">
                Şifreleme Parolası (İsteğe Bağlı · AES-256-GCM)
              </label>
              <input
                type="password"
                value={encPassword}
                onChange={(e) => setEncPassword(e.target.value)}
                placeholder="Parola girerseniz mesaj AES-256 ile şifrelenir"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy || !srcFile}
                onClick={handleEncode}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--ink-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                <EyeOff className="h-4 w-4" />
                <span>{busy ? 'İşleniyor...' : 'Mesajı Görsele Gizle'}</span>
              </button>

              {encodedUrl && (
                <a
                  href={encodedUrl}
                  download={encodedName}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-5 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                >
                  <Download className="h-4 w-4" />
                  <span>Şifreli PNG İndir</span>
                </a>
              )}
            </div>

            <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
              Not: Oluşan PNG görselini WhatsApp/Instagram gibi fotoğraf sıkıştıran yerlerden
              değil, <strong>Belge / Dosya</strong> olarak veya doğrudan paylaşın; aksi halde
              yeniden sıkıştırma piksel bitlerini bozar.
            </p>
          </div>
        </div>
      )}

      {/* DECODE TAB */}
      {tab === 'decode' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <input
              ref={decodeInputRef}
              type="file"
              accept="image/png,image/*"
              className="hidden"
              onChange={(e) => {
                handleSelectDecodeFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <div
              onClick={() => decodeInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleSelectDecodeFile(e.dataTransfer.files?.[0]);
              }}
              className="flex min-h-[220px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 p-4 text-center transition-colors hover:border-[var(--ink-primary)]/45"
            >
              {decPreview ? (
                <img
                  src={decPreview}
                  alt="Çözülecek PNG"
                  className="max-h-56 rounded-xl object-contain"
                />
              ) : (
                <>
                  <Upload className="h-8 w-8 text-[var(--ink-muted)]" />
                  <p className="mt-3 text-sm font-medium text-[var(--ink-primary)]">
                    Gizli mesaj içeren PNG görselini seçin
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    Kora ile gizlenmiş pikseller otomatik taranır
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]">
                Parola {needsPassword ? '(Gerekli)' : '(Şifreli ise girin)'}
              </label>
              <input
                type="password"
                value={decPassword}
                onChange={(e) => setDecPassword(e.target.value)}
                placeholder="Mesaj parola ile gizlendiyse parolayı yazın"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={busy || !decFile}
              onClick={handleDecode}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--ink-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <Unlock className="h-4 w-4" />
              <span>{busy ? 'Çözümleniyor...' : 'Gizli Mesajı Çöz'}</span>
            </button>

            {decodedText && (
              <div className="space-y-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-300">
                    Çözülen Gizli Mesaj
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-500/30 px-2.5 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/20"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
                  </button>
                </div>
                <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-words font-mono-tech text-xs text-[var(--ink-primary)]">
                  {decodedText}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

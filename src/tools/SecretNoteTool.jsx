import { useEffect, useRef, useState } from 'react';
import {
  Lock,
  Unlock,
  Copy,
  Check,
  ImagePlus,
  Trash2,
  Download,
  ShieldCheck,
  AlertCircle,
  Link2,
  Sparkles,
} from 'lucide-react';

const HASH_PREFIX = '#kora=';

function toBase64Url(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function deriveKey(password, salt) {
  const rawKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' },
    rawKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptPayload(obj, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const plain = new TextEncoder().encode(JSON.stringify(obj));
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain)
  );
  const combined = new Uint8Array(28 + cipher.length);
  combined.set(salt, 0);
  combined.set(iv, 16);
  combined.set(cipher, 28);
  return toBase64Url(combined);
}

async function decryptPayload(token, password) {
  const bytes = fromBase64Url(token);
  if (bytes.length < 29) throw new Error('Geçersiz veri.');
  const salt = bytes.slice(0, 16);
  const iv = bytes.slice(16, 28);
  const cipher = bytes.slice(28);
  const key = await deriveKey(password, salt);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return JSON.parse(new TextDecoder().decode(plain));
}

function optimizePhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      let dataUrl = canvas.toDataURL('image/webp', 0.84);
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = canvas.toDataURL('image/jpeg', 0.84);
      }
      resolve({
        dataUrl,
        sizeKb: Math.round((dataUrl.length * 3) / 4 / 1024),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Fotoğraf okunamadı.'));
    };
    img.src = url;
  });
}

function parseLinkOrToken(val) {
  const trimmed = val.trim();
  if (!trimmed) return { kind: 'none', value: '' };
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const u = new URL(trimmed);
      const id = u.searchParams.get('id');
      if (id) return { kind: 'id', value: id };
      if (u.hash.startsWith(HASH_PREFIX)) {
        return { kind: 'token', value: u.hash.slice(HASH_PREFIX.length) };
      }
    }
  } catch {
    // fallback
  }
  const idx = trimmed.indexOf(HASH_PREFIX);
  if (idx !== -1) return { kind: 'token', value: trimmed.slice(idx + HASH_PREFIX.length).trim() };
  if (/^[A-Za-z0-9_-]{6,20}$/.test(trimmed)) return { kind: 'id', value: trimmed };
  return { kind: 'token', value: trimmed };
}

export default function SecretNoteTool() {
  const fileRef = useRef(null);
  const [tab, setTab] = useState('create'); // 'create' | 'open'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // Create state
  const [noteText, setNoteText] = useState('');
  const [photo, setPhoto] = useState(null); // { dataUrl, name, sizeKb }
  const [createPass, setCreatePass] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const [linkModeInfo, setLinkModeInfo] = useState('');

  // Open state
  const [tokenInput, setTokenInput] = useState('');
  const [openPass, setOpenPass] = useState('');
  const [openedNote, setOpenedNote] = useState(null);

  useEffect(() => {
    const syncFromLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const noteId = params.get('id');
      if (noteId) {
        setTokenInput(window.location.href);
        setTab('open');
        return;
      }
      if (window.location.hash.startsWith(HASH_PREFIX)) {
        const tok = window.location.hash.slice(HASH_PREFIX.length);
        if (tok) {
          setTokenInput(tok);
          setTab('open');
        }
      }
    };
    syncFromLocation();
    window.addEventListener('hashchange', syncFromLocation);
    return () => window.removeEventListener('hashchange', syncFromLocation);
  }, []);

  const handlePhotoSelect = async (file) => {
    if (!file || !file.type.startsWith('image/')) {
      setError('Lütfen geçerli bir görsel seçin.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const compressed = await optimizePhoto(file);
      setPhoto({
        dataUrl: compressed.dataUrl,
        name: file.name.replace(/\.[^.]+$/, '') + '.webp',
        sizeKb: compressed.sizeKb,
      });
    } catch {
      setError('Fotoğraf işlenirken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateLink = async () => {
    if (!noteText.trim() && !photo) {
      setError('Şifrelemek için bir not yazın veya fotoğraf ekleyin.');
      return;
    }
    if (createPass.length < 4) {
      setError('En az 4 karakterlik bir parola belirleyin.');
      return;
    }
    setError('');
    setShareUrl('');
    setLinkModeInfo('');
    setBusy(true);

    try {
      const token = await encryptPayload(
        {
          t: noteText,
          img: photo?.dataUrl || '',
          imgName: photo?.name || '',
          ts: Date.now(),
        },
        createPass
      );
      const origin = window.location.origin;

      // WhatsApp / mobil linkler ~1200 karakter üstünde kesildiği için fotoğraf veya uzun notlarda
      // yalnızca tarayıcıda şifrelenmiş (zero-knowledge) veriyi kısa linkle (?id=...) paylaşıyoruz.
      if (photo || token.length > 1000) {
        const res = await fetch('/api/secret-note', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok || !json.id) {
          throw new Error(json?.error || 'Kısa link oluşturulamadı.');
        }
        setShareUrl(`${origin}/sifreli-not?id=${json.id}`);
        setLinkModeInfo(
          'Fotoğraflı/uzun notlar WhatsApp’ta kesilmemesi için 1 saatlik kısa şifreli link olarak oluşturuldu; 1 saat sonra otomatik silinir (sunucu içeriği göremez).'
        );
      } else {
        setShareUrl(`${origin}/sifreli-not${HASH_PREFIX}${token}`);
        setLinkModeInfo('Kısa metin notu doğrudan linkin #kısmına gömüldü (sunucuya gönderilmedi).');
      }
    } catch (err) {
      setError(err?.message || 'Şifreli link oluşturulurken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDecrypt = async () => {
    const parsed = parseLinkOrToken(tokenInput);
    if (parsed.kind === 'none' || !parsed.value) {
      setError('Lütfen şifreli linki veya kodu yapıştırın.');
      return;
    }
    if (!openPass) {
      setError('Notu açmak için parolayı girin.');
      return;
    }
    setError('');
    setOpenedNote(null);
    setBusy(true);

    try {
      let token = parsed.value;
      if (parsed.kind === 'id') {
        const res = await fetch(`/api/secret-note?id=${encodeURIComponent(parsed.value)}`);
        const json = await res.json();
        if (!res.ok || !json.ok || !json.token) {
          setError(json?.error || 'Şifreli not bulunamadı veya süresi doldu.');
          setBusy(false);
          return;
        }
        token = json.token;
      }

      const data = await decryptPayload(token, openPass);
      setOpenedNote(data);
    } catch {
      setError('Parola yanlış veya şifreli veri bozulmuş.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs text-emerald-400">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Uçtan Uca AES-256-GCM · Parola ve içerik yalnızca tarayıcıda çözülür</span>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setError('');
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === 'create'
                ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Şifreli Link Oluştur</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('open');
              setError('');
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
              tab === 'open'
                ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Unlock className="h-3.5 w-3.5" />
            <span>Linki Çöz</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {tab === 'create' && (
        <div className="space-y-4">
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <label className="block text-xs font-medium text-[var(--ink-primary)]">
                Gizli Notunuz
              </label>
              <textarea
                rows={6}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Sadece parolayı bilen kişinin okuyabileceği notu yazın..."
                className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-3.5 text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <div className="space-y-3 lg:col-span-5">
              <label className="block text-xs font-medium text-[var(--ink-primary)]">
                Fotoğraf Ekle (İsteğe Bağlı · Kısa Link ile WhatsApp Uyumlu)
              </label>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handlePhotoSelect(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              {photo ? (
                <div className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-2">
                  <img
                    src={photo.dataUrl}
                    alt="Eklenen fotoğraf"
                    className="max-h-40 w-full rounded-xl object-contain"
                  />
                  <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-[var(--ink-muted)]">
                    <span className="truncate">{photo.name} (~{photo.sizeKb} KB)</span>
                    <button
                      type="button"
                      onClick={() => setPhoto(null)}
                      className="inline-flex cursor-pointer items-center gap-1 text-rose-400 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Kaldır</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex h-[152px] w-full cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 p-4 text-center hover:border-[var(--ink-primary)]/45"
                >
                  <ImagePlus className="h-6 w-6 text-[var(--ink-muted)]" />
                  <span className="mt-2 text-xs font-medium text-[var(--ink-primary)]">
                    Nota Fotoğraf Ekle
                  </span>
                  <span className="mt-1 text-[11px] text-[var(--ink-muted)]">
                    Şifrelenip kısa link olarak paylaşılır
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]">
                Açılış Parolası (AES-256-GCM)
              </label>
              <input
                type="password"
                value={createPass}
                onChange={(e) => setCreatePass(e.target.value)}
                placeholder="Karşı tarafla paylaşacağınız parolayı girin"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGenerateLink}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-40"
            >
              <Sparkles className="h-4 w-4" />
              <span>{busy ? 'Şifreleniyor...' : 'Şifreli Link Üret'}</span>
            </button>
          </div>

          {shareUrl && (
            <div className="space-y-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <Link2 className="h-4 w-4" />
                  <span>Şifreli Linkiniz Hazır (1 Saat Geçerli)</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Kopyalandı' : 'Linki Kopyala'}</span>
                </button>
              </div>
              <input
                type="text"
                readOnly
                value={shareUrl}
                onClick={(e) => e.target.select()}
                className="font-mono w-full rounded-xl border border-emerald-500/25 bg-black/25 px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
              />
              {linkModeInfo && (
                <p className="text-[11px] text-emerald-200/80">{linkModeInfo}</p>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'open' && (
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]">
              Şifreli Link (veya ?id= / #kora= kodu)
            </label>
            <textarea
              rows={2}
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="https://kora-araclar.vercel.app/sifreli-not?id=..."
              className="font-mono w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-3 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]">
                Parola
              </label>
              <input
                type="password"
                value={openPass}
                onChange={(e) => setOpenPass(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleDecrypt()}
                placeholder="Notu açmak için parolayı girin"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleDecrypt}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-40"
            >
              <Unlock className="h-4 w-4" />
              <span>{busy ? 'Çözülüyor...' : 'Notu Çöz'}</span>
            </button>
          </div>

          {openedNote && (
            <div className="space-y-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4">
              <div className="flex items-center justify-between text-xs text-emerald-300">
                <span className="font-semibold">Şifreli Not Çözüldü</span>
                {openedNote.ts && (
                  <span className="font-mono-tech text-[11px] opacity-80">
                    {new Date(openedNote.ts).toLocaleString('tr-TR')}
                  </span>
                )}
              </div>

              {openedNote.t && (
                <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-white/10 bg-black/20 p-3.5 text-sm text-[var(--ink-primary)]">
                  {openedNote.t}
                </pre>
              )}

              {openedNote.img && (
                <div className="space-y-2">
                  <img
                    src={openedNote.img}
                    alt="Gizli fotoğraf"
                    className="max-h-96 rounded-xl border border-white/10 object-contain"
                  />
                  <a
                    href={openedNote.img}
                    download={openedNote.imgName || 'kora-gizli-foto.webp'}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    <Download className="h-4 w-4" />
                    <span>Fotoğrafı İndir</span>
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { useRef, useState } from 'react';
import {
  FileLock2,
  Lock,
  Unlock,
  Upload,
  Download,
  ShieldCheck,
  AlertCircle,
  Check,
} from 'lucide-react';

const VAULT_MAGIC = new Uint8Array([0x4b, 0x4f, 0x52, 0x41, 0x56, 0x31]); // "KORAV1"

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function deriveVaultKey(password, salt) {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function FileVaultTool() {
  const fileRef = useRef(null);
  const [mode, setMode] = useState('encrypt'); // 'encrypt' | 'decrypt'
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  const handleSelectFile = (f) => {
    if (!f) return;
    setError('');
    setDoneMsg('');
    setFile(f);
    if (f.name.toLowerCase().endsWith('.kora')) {
      setMode('decrypt');
    }
  };

  const handleEncrypt = async () => {
    if (!file) {
      setError('Önce şifrelenecek dosyayı seçin.');
      return;
    }
    if (password.length < 4) {
      setError('En az 4 karakterlik bir parola belirleyin.');
      return;
    }
    setError('');
    setDoneMsg('');
    setBusy(true);

    try {
      const fileBytes = new Uint8Array(await file.arrayBuffer());
      const metaBytes = new TextEncoder().encode(
        JSON.stringify({ name: file.name, type: file.type || 'application/octet-stream' })
      );

      // Inner plaintext: [4-byte metaLen][metaBytes][fileBytes]
      const inner = new Uint8Array(4 + metaBytes.length + fileBytes.length);
      const dv = new DataView(inner.buffer);
      dv.setUint32(0, metaBytes.length, false);
      inner.set(metaBytes, 4);
      inner.set(fileBytes, 4 + metaBytes.length);

      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveVaultKey(password, salt);
      const cipher = new Uint8Array(
        await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, inner)
      );

      // Outer container: [6-byte magic][16-byte salt][12-byte iv][ciphertext]
      const out = new Uint8Array(VAULT_MAGIC.length + 16 + 12 + cipher.length);
      out.set(VAULT_MAGIC, 0);
      out.set(salt, 6);
      out.set(iv, 22);
      out.set(cipher, 34);

      const outName = `${file.name}.kora`;
      triggerDownload(new Blob([out], { type: 'application/octet-stream' }), outName);
      setDoneMsg(`"${outName}" şifrelendi ve indirildi (${formatBytes(out.length)}).`);
    } catch {
      setError('Dosya şifrelenirken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleDecrypt = async () => {
    if (!file) {
      setError('Önce çözülecek .kora dosyasını seçin.');
      return;
    }
    if (!password) {
      setError('Dosyayı açmak için parolayı girin.');
      return;
    }
    setError('');
    setDoneMsg('');
    setBusy(true);

    try {
      const raw = new Uint8Array(await file.arrayBuffer());
      if (raw.length < 40) throw new Error('Geçersiz dosya.');
      const magicMatch = VAULT_MAGIC.every((b, idx) => raw[idx] === b);
      if (!magicMatch) {
        setError('Bu dosya geçerli bir Kora şifreli kasa dosyası (.kora) değil.');
        setBusy(false);
        return;
      }

      const salt = raw.slice(6, 22);
      const iv = raw.slice(22, 34);
      const cipher = raw.slice(34);
      const key = await deriveVaultKey(password, salt);
      const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
      const plain = new Uint8Array(plainBuf);

      const metaLen = new DataView(plain.buffer).getUint32(0, false);
      const metaJson = new TextDecoder().decode(plain.slice(4, 4 + metaLen));
      const meta = JSON.parse(metaJson);
      const restoredBytes = plain.slice(4 + metaLen);

      const outName = meta.name || file.name.replace(/\.kora$/i, '') || 'cozulmus-dosya';
      triggerDownload(
        new Blob([restoredBytes], { type: meta.type || 'application/octet-stream' }),
        outName
      );
      setDoneMsg(`"${outName}" başarıyla çözüldü ve orijinal haliyle indirildi.`);
    } catch {
      setError('Parola yanlış veya dosya bozulmuş.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs text-emerald-400">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>AES-256-GCM · Dosyanız cihazınızdan çıkmadan şifrelenir</span>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('encrypt');
              setError('');
              setDoneMsg('');
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
              mode === 'encrypt'
                ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Dosya Şifrele</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('decrypt');
              setError('');
              setDoneMsg('');
            }}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
              mode === 'decrypt'
                ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Unlock className="h-3.5 w-3.5" />
            <span>Dosya Çöz (.kora)</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {doneMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
          <span>{doneMsg}</span>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          handleSelectFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <div
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleSelectFile(e.dataTransfer.files?.[0]);
        }}
        className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 px-6 py-10 text-center transition-colors hover:border-[var(--ink-primary)]/45"
      >
        {file ? (
          <>
            <FileLock2 className="h-8 w-8 text-emerald-400" />
            <p className="mt-3 text-sm font-semibold text-[var(--ink-primary)]">{file.name}</p>
            <p className="mt-1 font-mono-tech text-xs text-[var(--ink-muted)]">
              {formatBytes(file.size)} · Değiştirmek için tıklayın
            </p>
          </>
        ) : (
          <>
            <Upload className="h-8 w-8 text-[var(--ink-muted)]" />
            <p className="mt-3 text-sm font-medium text-[var(--ink-primary)]">
              {mode === 'encrypt'
                ? 'Şifrelemek istediğiniz herhangi bir dosyayı seçin (PDF, ZIP, Fotoğraf...)'
                : 'Çözmek istediğiniz .kora dosyasını seçin'}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Sürükleyip bırakın veya tıklayın · Orijinal dosya adı şifreli pakette korunur
            </p>
          </>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]">
            Kasa Parolası
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) =>
              e.key === 'Enter' && (mode === 'encrypt' ? handleEncrypt() : handleDecrypt())
            }
            placeholder={
              mode === 'encrypt'
                ? 'Dosyayı kilitlemek için güçlü bir parola yazın'
                : 'Kilidi açmak için parolayı girin'
            }
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none"
          />
        </div>

        <button
          type="button"
          disabled={busy || !file}
          onClick={mode === 'encrypt' ? handleEncrypt : handleDecrypt}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-40"
        >
          <Download className="h-4 w-4" />
          <span>
            {busy
              ? 'İşleniyor...'
              : mode === 'encrypt'
                ? 'Şifrele ve .kora İndir'
                : 'Çöz ve Orijinal Dosyayı İndir'}
          </span>
        </button>
      </div>
    </div>
  );
}

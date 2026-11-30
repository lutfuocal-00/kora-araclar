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

function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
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

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildSelfOpeningVaultHtml(originalName, sizeLabel, payloadBase64) {
  const safeName = escapeHtml(originalName);
  const safeSize = escapeHtml(sizeLabel);
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Kora Dosya Kasası — ${safeName}</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:#0a0b10;color:#f4f4f6;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.card{width:100%;max-width:440px;background:rgba(22,24,34,.92);border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:28px;box-shadow:0 24px 80px rgba(0,0,0,.55)}
.badge{display:inline-block;padding:5px 12px;border-radius:999px;font-size:11px;background:rgba(16,185,129,.14);color:#6ee7b7;border:1px solid rgba(16,185,129,.3);margin-bottom:14px}
h1{margin:0 0 6px;font-size:20px}
p{margin:0 0 18px;font-size:13px;color:rgba(244,244,246,.68);line-height:1.5}
.meta{padding:12px 14px;border-radius:14px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08);font-size:12px;margin-bottom:16px;word-break:break-all}
input{width:100%;padding:12px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:#0a0b10;color:#fff;font-size:14px;margin-bottom:12px;outline:none}
input:focus{border-color:#fff}
button{width:100%;padding:12px 16px;border-radius:12px;border:0;background:#f4f4f6;color:#0a0b10;font-weight:600;font-size:13px;cursor:pointer}
button:disabled{opacity:.5;cursor:wait}
.err{margin-top:12px;padding:10px 12px;border-radius:10px;background:rgba(244,63,94,.14);border:1px solid rgba(244,63,94,.35);color:#fda4af;font-size:12px;display:none}
.ok{margin-top:12px;padding:10px 12px;border-radius:10px;background:rgba(16,185,129,.14);border:1px solid rgba(16,185,129,.35);color:#6ee7b7;font-size:12px;display:none}
.foot{margin-top:18px;text-align:center;font-size:11px;color:rgba(244,244,246,.5)}
.foot a{color:#93c5fd;text-decoration:none}
</style>
</head>
<body>
<div class="card">
  <div class="badge">AES-256-GCM · Tarayıcı İçi Şifreli Kasa</div>
  <h1>Korumalı Dosyayı Aç</h1>
  <p>Bu dosya şifrelenmiştir. Orijinal dosyayı cihazınızda çözüp indirmek için parolayı girin.</p>
  <div class="meta"><strong>Dosya:</strong> ${safeName}<br/><strong>Boyut:</strong> ${safeSize}</div>
  <input id="pwd" type="password" placeholder="Kasa parolasını girin..." />
  <button id="btn">Kilidi Aç ve İndir</button>
  <div id="err" class="err"></div>
  <div id="ok" class="ok"></div>
  <div class="foot">Kora Araçlar ile oluşturuldu · <a href="https://kora-araclar.vercel.app/dosya-kasasi" target="_blank" rel="noopener">kora-araclar.vercel.app</a></div>
</div>
<script id="kora-vault-data" type="application/octet-stream">${payloadBase64}</script>
<script>
const btn = document.getElementById('btn');
const pwd = document.getElementById('pwd');
const err = document.getElementById('err');
const ok = document.getElementById('ok');

async function unlock() {
  err.style.display = 'none';
  ok.style.display = 'none';
  if (!pwd.value) { err.textContent = 'Lütfen parolayı girin.'; err.style.display = 'block'; return; }
  btn.disabled = true; btn.textContent = 'Çözülüyor...';
  try {
    const b64 = document.getElementById('kora-vault-data').textContent.trim();
    const bin = atob(b64);
    const raw = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i);
    const salt = raw.slice(6, 22);
    const iv = raw.slice(22, 34);
    const cipher = raw.slice(34);
    const baseKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(pwd.value), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher));
    const metaLen = new DataView(plain.buffer).getUint32(0, false);
    const meta = JSON.parse(new TextDecoder().decode(plain.slice(4, 4 + metaLen)));
    const fileBytes = plain.slice(4 + metaLen);
    const blob = new Blob([fileBytes], { type: meta.type || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = meta.name || 'dosya'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    ok.textContent = '"' + (meta.name || 'dosya') + '" çözüldü ve indirildi.';
    ok.style.display = 'block';
  } catch (e) {
    err.textContent = 'Parola yanlış veya dosya bozulmuş.';
    err.style.display = 'block';
  } finally {
    btn.disabled = false; btn.textContent = 'Kilidi Aç ve İndir';
  }
}
btn.addEventListener('click', unlock);
pwd.addEventListener('keydown', (e) => { if (e.key === 'Enter') unlock(); });
</script>
</body>
</html>`;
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
    const lower = f.name.toLowerCase();
    if (lower.endsWith('.kora') || lower.endsWith('.kora.html')) {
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

      const html = buildSelfOpeningVaultHtml(
        file.name,
        formatBytes(file.size),
        bytesToBase64(out)
      );
      const outName = `${file.name}.kora.html`;
      triggerDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), outName);
      setDoneMsg(
        `"${outName}" oluşturuldu. Karşı taraf dosyaya tıkladığında doğrudan tarayıcıda kilit açma ekranı açılır.`
      );
    } catch {
      setError('Dosya şifrelenirken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleDecrypt = async () => {
    if (!file) {
      setError('Önce çözülecek .kora.html veya .kora dosyasını seçin.');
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
      let raw;
      if (file.name.toLowerCase().endsWith('.html')) {
        const text = await file.text();
        const match = text.match(/id="kora-vault-data"[^>]*>([^<]+)</);
        if (!match) {
          setError('Bu HTML dosyasında Kora kasa verisi bulunamadı.');
          setBusy(false);
          return;
        }
        raw = base64ToBytes(match[1]);
      } else {
        raw = new Uint8Array(await file.arrayBuffer());
      }

      if (raw.length < 40) throw new Error('Geçersiz dosya.');
      const magicMatch = VAULT_MAGIC.every((b, idx) => raw[idx] === b);
      if (!magicMatch) {
        setError('Bu dosya geçerli bir Kora şifreli kasa dosyası değil.');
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

      const outName =
        meta.name || file.name.replace(/\.kora(\.html)?$/i, '') || 'cozulmus-dosya';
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
          <span>AES-256-GCM · Tek Tıkla Açılan .kora.html Kasa</span>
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
            <span>Dosya Çöz</span>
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
                : 'Çözmek istediğiniz .kora.html veya .kora dosyasını seçin'}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Çıktı (.kora.html) WhatsApp veya e-posta ile atıldığında tek tıkla tarayıcıda açılır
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
                ? 'Şifrele ve .kora.html İndir'
                : 'Çöz ve Orijinal Dosyayı İndir'}
          </span>
        </button>
      </div>
    </div>
  );
}

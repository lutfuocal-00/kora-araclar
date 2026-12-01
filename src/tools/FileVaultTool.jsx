import { useEffect, useRef, useState } from 'react';
import {
  FileLock2,
  Lock,
  Unlock,
  Upload,
  Download,
  ShieldCheck,
  AlertCircle,
  Check,
  Image as ImageIcon,
  Trash2,
  Link2,
  Copy,
} from 'lucide-react';

const MAGIC_V1 = [0x4b, 0x4f, 0x52, 0x41, 0x56, 0x31]; // "KORAV1"
const MAGIC_V2 = [0x4b, 0x4f, 0x52, 0x41, 0x56, 0x32]; // "KORAV2" (multi-file)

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
  const bin = atob(b64.replace(/\s+/g, ''));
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
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function matchesMagic(raw, magic) {
  return magic.every((b, idx) => raw[idx] === b);
}

function unpackPlaintext(plain, isV2, fallbackName) {
  const metaLen = new DataView(plain.buffer, plain.byteOffset, 4).getUint32(0, false);
  const metaJson = new TextDecoder().decode(plain.subarray(4, 4 + metaLen));
  const meta = JSON.parse(metaJson);
  const body = plain.subarray(4 + metaLen);

  if (!isV2) {
    return [
      {
        name: meta.name || fallbackName || 'cozulmus-dosya',
        type: meta.type || 'application/octet-stream',
        bytes: body,
      },
    ];
  }

  const out = [];
  let offset = 0;
  for (const item of meta.files || []) {
    const len = Number(item.size) || 0;
    out.push({
      name: item.name || `dosya-${out.length + 1}`,
      type: item.type || 'application/octet-stream',
      bytes: body.subarray(offset, offset + len),
    });
    offset += len;
  }
  return out;
}

function compressImageIfNeeded(file, targetMaxBytes) {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/') || file.size <= targetMaxBytes) {
      file.arrayBuffer().then((buf) =>
        resolve({
          name: file.name,
          type: file.type || 'application/octet-stream',
          bytes: new Uint8Array(buf),
        })
      );
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        async (blob) => {
          if (!blob) {
            const buf = await file.arrayBuffer();
            resolve({
              name: file.name,
              type: file.type,
              bytes: new Uint8Array(buf),
            });
            return;
          }
          const buf = await blob.arrayBuffer();
          resolve({
            name: file.name.replace(/\.[^.]+$/, '') + '.jpg',
            type: 'image/jpeg',
            bytes: new Uint8Array(buf),
          });
        },
        'image/jpeg',
        0.82
      );
    };
    img.onerror = async () => {
      URL.revokeObjectURL(url);
      const buf = await file.arrayBuffer();
      resolve({
        name: file.name,
        type: file.type || 'application/octet-stream',
        bytes: new Uint8Array(buf),
      });
    };
    img.src = url;
  });
}

async function encryptBuffersV2(buffers, password) {
  const totalBodyLen = buffers.reduce((s, b) => s + b.bytes.length, 0);
  const metaBytes = new TextEncoder().encode(
    JSON.stringify({
      files: buffers.map((b) => ({
        name: b.name,
        type: b.type,
        size: b.bytes.length,
      })),
    })
  );

  const inner = new Uint8Array(4 + metaBytes.length + totalBodyLen);
  new DataView(inner.buffer).setUint32(0, metaBytes.length, false);
  inner.set(metaBytes, 4);
  let offset = 4 + metaBytes.length;
  for (const b of buffers) {
    inner.set(b.bytes, offset);
    offset += b.bytes.length;
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveVaultKey(password, salt);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, inner)
  );

  const out = new Uint8Array(6 + 16 + 12 + cipher.length);
  out.set(MAGIC_V2, 0);
  out.set(salt, 6);
  out.set(iv, 22);
  out.set(cipher, 34);
  return { out, totalBodyLen };
}

function buildSelfOpeningVaultHtml(summaryTitle, sizeLabel, fileCount, payloadBase64) {
  const safeName = escapeHtml(summaryTitle);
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
.card{width:100%;max-width:460px;background:rgba(22,24,34,.92);border:1px solid rgba(255,255,255,.12);border-radius:24px;padding:26px;box-shadow:0 24px 80px rgba(0,0,0,.55)}
.badge{display:inline-block;padding:5px 12px;border-radius:999px;font-size:11px;background:rgba(16,185,129,.14);color:#6ee7b7;border:1px solid rgba(16,185,129,.3);margin-bottom:14px}
h1{margin:0 0 6px;font-size:20px}
p{margin:0 0 16px;font-size:13px;color:rgba(244,244,246,.68);line-height:1.5}
.meta{padding:12px 14px;border-radius:14px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08);font-size:12px;margin-bottom:16px;word-break:break-word}
input{width:100%;padding:12px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:#0a0b10;color:#fff;font-size:15px;margin-bottom:12px;outline:none}
input:focus{border-color:#fff}
button{width:100%;padding:12px 16px;border-radius:12px;border:0;background:#f4f4f6;color:#0a0b10;font-weight:600;font-size:13px;cursor:pointer}
button:disabled{opacity:.5;cursor:wait}
.err{margin-top:12px;padding:10px 12px;border-radius:10px;background:rgba(244,63,94,.14);border:1px solid rgba(244,63,94,.35);color:#fda4af;font-size:12px;display:none;line-height:1.5}
.ok{margin-top:12px;padding:10px 12px;border-radius:10px;background:rgba(16,185,129,.14);border:1px solid rgba(16,185,129,.35);color:#6ee7b7;font-size:12px;display:none}
.files{margin-top:12px;display:flex;flex-direction:column;gap:8px}
.frow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);font-size:12px}
.fbtn{width:auto;padding:6px 12px;font-size:11px;border-radius:8px;background:#6ee7b7;color:#06281e}
.foot{margin-top:18px;text-align:center;font-size:11px;color:rgba(244,244,246,.55);line-height:1.6}
.foot a{color:#93c5fd;text-decoration:none}
</style>
</head>
<body>
<div class="card">
  <div class="badge">AES-256-GCM · Tarayıcı İçi Şifreli Kasa</div>
  <h1>Korumalı Dosyaları Aç</h1>
  <p>İçeriği cihazınızda çözmek için parolayı girin.</p>
  <div class="meta"><strong>İçerik:</strong> ${safeName} (${fileCount} dosya)<br/><strong>Toplam Boyut:</strong> ${safeSize}</div>
  <input id="pwd" type="password" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Kasa parolasını girin..." />
  <button id="btn">Kilidi Aç</button>
  <div id="err" class="err"></div>
  <div id="ok" class="ok"></div>
  <div id="files" class="files"></div>
  <div class="foot">Kora Araçlar · <a href="https://kora-araclar.vercel.app/dosya-kasasi" target="_blank" rel="noopener">kora-araclar.vercel.app</a></div>
</div>
<script id="kora-vault-data" type="application/octet-stream">${payloadBase64}</script>
<script>
const btn = document.getElementById('btn');
const pwd = document.getElementById('pwd');
const err = document.getElementById('err');
const ok = document.getElementById('ok');
const filesEl = document.getElementById('files');

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

async function unlock() {
  err.style.display = 'none';
  ok.style.display = 'none';
  filesEl.innerHTML = '';
  if (!window.crypto || !window.crypto.subtle) {
    err.innerHTML = 'Bu yerel önizlemede şifreleme motoru kapalı. Bir dahaki sefere <strong>WhatsApp / iPhone Linki Üret</strong> seçeneğini kullanın veya dosyayı kaydedip Safari\\'den <strong>kora-araclar.vercel.app/dosya-kasasi</strong> sayfasına yükleyin.';
    err.style.display = 'block';
    return;
  }
  if (!pwd.value) { err.textContent = 'Lütfen parolayı girin.'; err.style.display = 'block'; return; }
  btn.disabled = true; btn.textContent = 'Çözülüyor...';
  try {
    const b64 = document.getElementById('kora-vault-data').textContent.replace(/\\s+/g, '');
    const bin = atob(b64);
    const raw = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i);
    const isV2 = raw[0]===0x4b && raw[1]===0x4f && raw[2]===0x52 && raw[3]===0x41 && raw[4]===0x56 && raw[5]===0x32;
    const salt = raw.slice(6, 22);
    const iv = raw.slice(22, 34);
    const cipher = raw.slice(34);
    const baseKey = await crypto.subtle.importKey('raw', new TextEncoder().encode(pwd.value), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher));
    const metaLen = new DataView(plain.buffer, plain.byteOffset, 4).getUint32(0, false);
    const meta = JSON.parse(new TextDecoder().decode(plain.subarray(4, 4 + metaLen)));
    const body = plain.subarray(4 + metaLen);
    const list = [];
    if (!isV2) {
      list.push({ name: meta.name || 'dosya', type: meta.type || 'application/octet-stream', bytes: body });
    } else {
      let off = 0;
      for (const f of (meta.files || [])) {
        const sz = Number(f.size) || 0;
        list.push({ name: f.name || 'dosya', type: f.type || 'application/octet-stream', bytes: body.subarray(off, off + sz) });
        off += sz;
      }
    }
    ok.textContent = list.length + ' dosya başarıyla çözüldü!';
    ok.style.display = 'block';
    list.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'frow';
      const label = document.createElement('span');
      label.textContent = item.name;
      const dbtn = document.createElement('button');
      dbtn.className = 'fbtn';
      dbtn.textContent = 'İndir';
      dbtn.onclick = () => saveBlob(new Blob([item.bytes], { type: item.type }), item.name);
      row.appendChild(label); row.appendChild(dbtn);
      filesEl.appendChild(row);
    });
    if (list.length === 1) {
      saveBlob(new Blob([list[0].bytes], { type: list[0].type }), list[0].name);
    }
  } catch (e) {
    err.textContent = 'Parola yanlış veya dosya bozulmuş.';
    err.style.display = 'block';
  } finally {
    btn.disabled = false; btn.textContent = 'Kilidi Aç';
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
  const galleryRef = useRef(null);
  const decryptRef = useRef(null);

  const [mode, setMode] = useState('encrypt'); // 'encrypt' | 'decrypt'
  const [filesToLock, setFilesToLock] = useState([]);
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const [vaultId, setVaultId] = useState('');
  const [vaultFile, setVaultFile] = useState(null);
  const [unlockedFiles, setUnlockedFiles] = useState([]);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (id) {
      setVaultId(id);
      setMode('decrypt');
    }
  }, []);

  const addFilesToLock = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    setError('');
    setDoneMsg('');
    setShareUrl('');
    setFilesToLock((prev) => [...prev, ...incoming]);
  };

  const handleSelectVaultFile = (f) => {
    if (!f) return;
    setError('');
    setDoneMsg('');
    setVaultId('');
    setUnlockedFiles([]);
    setVaultFile(f);
  };

  const handleCreateShortLink = async () => {
    if (!filesToLock.length) {
      setError('Önce şifrelenecek en az 1 dosya veya fotoğraf seçin.');
      return;
    }
    if (password.length < 4) {
      setError('En az 4 karakterlik bir parola belirleyin.');
      return;
    }
    setError('');
    setDoneMsg('');
    setShareUrl('');
    setBusy(true);

    try {
      const perFileBudget = Math.max(220 * 1024, Math.floor((1_450_000) / filesToLock.length));
      const buffers = await Promise.all(
        filesToLock.map((f) => compressImageIfNeeded(f, perFileBudget))
      );

      const { out } = await encryptBuffersV2(buffers, password);
      const b64 = bytesToBase64(out);
      if (b64.length > 2_350_000) {
        setError(
          'Seçili dosyalar kısa link için çok büyük (maks. ~1.7 MB). Bunun yerine ".kora.html İndir" butonunu kullanın.'
        );
        setBusy(false);
        return;
      }

      const res = await fetch('/api/vault-share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload: b64 }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.id) {
        throw new Error(json?.error || 'Kısa link oluşturulamadı.');
      }

      const link = `${window.location.origin}/dosya-kasasi?id=${json.id}`;
      setShareUrl(link);
      setDoneMsg(
        'WhatsApp / iPhone uyumlu kısa şifreli link hazır! Karşı taraf linke tıklayıp doğrudan parolayı girebilir.'
      );
    } catch (err) {
      setError(err?.message || 'Link oluşturulurken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleEncryptDownloadHtml = async () => {
    if (!filesToLock.length) {
      setError('Önce şifrelenecek en az 1 dosya veya fotoğraf seçin.');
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
      const buffers = await Promise.all(
        filesToLock.map(async (f) => ({
          name: f.name,
          type: f.type || 'application/octet-stream',
          bytes: new Uint8Array(await f.arrayBuffer()),
        }))
      );

      const { out, totalBodyLen } = await encryptBuffersV2(buffers, password);
      const baseLabel =
        filesToLock.length === 1 ? filesToLock[0].name : `kora-paket-${filesToLock.length}-dosya`;
      const html = buildSelfOpeningVaultHtml(
        baseLabel,
        formatBytes(totalBodyLen),
        filesToLock.length,
        bytesToBase64(out)
      );
      const outName = `${baseLabel}.kora.html`;
      triggerDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), outName);
      setDoneMsg(`"${outName}" (${filesToLock.length} dosya) indirildi.`);
    } catch {
      setError('Dosyalar şifrelenirken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleDecrypt = async () => {
    if (!vaultId && !vaultFile) {
      setError('Önce çözülecek .kora.html veya .kora dosyasını seçin.');
      return;
    }
    if (!password) {
      setError('Dosyayı açmak için parolayı girin.');
      return;
    }
    setError('');
    setDoneMsg('');
    setUnlockedFiles([]);
    setBusy(true);

    try {
      let raw;
      if (vaultId) {
        const res = await fetch(`/api/vault-share?id=${encodeURIComponent(vaultId)}`);
        const json = await res.json();
        if (!res.ok || !json.ok || !json.payload) {
          setError(json?.error || 'Şifreli kasa bulunamadı veya 24 saatlik süresi doldu.');
          setBusy(false);
          return;
        }
        raw = base64ToBytes(json.payload);
      } else {
        const lower = vaultFile.name.toLowerCase();
        if (lower.endsWith('.html') || lower.endsWith('.htm')) {
          const text = await vaultFile.text();
          const match = text.match(/id="kora-vault-data"[^>]*>([\s\S]*?)<\/script>/i);
          if (!match) {
            setError('Bu HTML dosyasında Kora kasa verisi bulunamadı.');
            setBusy(false);
            return;
          }
          raw = base64ToBytes(match[1]);
        } else {
          raw = new Uint8Array(await vaultFile.arrayBuffer());
        }
      }

      const isV1 = raw.length >= 40 && matchesMagic(raw, MAGIC_V1);
      const isV2 = raw.length >= 40 && matchesMagic(raw, MAGIC_V2);
      if (!isV1 && !isV2) {
        setError('Bu dosya geçerli bir Kora şifreli kasa verisi değil.');
        setBusy(false);
        return;
      }

      const salt = raw.slice(6, 22);
      const iv = raw.slice(22, 34);
      const cipher = raw.slice(34);
      const key = await deriveVaultKey(password, salt);
      const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
      const plain = new Uint8Array(plainBuf);

      const fallback = vaultFile?.name?.replace(/\.kora(\.html)?$/i, '') || 'dosya';
      const restored = unpackPlaintext(plain, isV2, fallback).map((item) => ({
        ...item,
        previewUrl: item.type.startsWith('image/')
          ? URL.createObjectURL(new Blob([item.bytes], { type: item.type }))
          : '',
      }));
      setUnlockedFiles(restored);
      setDoneMsg(`${restored.length} dosya başarıyla çözüldü!`);
    } catch {
      setError('Parola yanlış veya veri bozulmuş.');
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs text-emerald-400">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>AES-256-GCM · WhatsApp / iPhone Kısa Link &amp; Çoklu Dosya</span>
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

      {mode === 'encrypt' ? (
        <div className="space-y-4">
          <input
            ref={fileRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              addFilesToLock(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={galleryRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(e) => {
              addFilesToLock(e.target.files);
              e.target.value = '';
            }}
          />

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              addFilesToLock(e.dataTransfer.files);
            }}
            className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 px-4 py-8 text-center"
          >
            <Upload className="h-7 w-7 text-[var(--ink-muted)]" />
            <p className="mt-2.5 text-sm font-medium text-[var(--ink-primary)]">
              Birden fazla dosya veya fotoğraf ekleyebilirsiniz
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--ink-primary)]/45"
              >
                <FileLock2 className="h-4 w-4" />
                <span>Dosya Seç</span>
              </button>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
              >
                <ImageIcon className="h-4 w-4" />
                <span>Galeriden Fotoğraf / Video Seç</span>
              </button>
            </div>
          </div>

          {filesToLock.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                <span>Seçili Dosyalar ({filesToLock.length})</span>
                <button
                  type="button"
                  onClick={() => {
                    setFilesToLock([]);
                    setShareUrl('');
                  }}
                  className="cursor-pointer text-rose-400 hover:underline"
                >
                  Tümünü Temizle
                </button>
              </div>
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {filesToLock.map((f, idx) => (
                  <div
                    key={`${f.name}-${f.size}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--ink-primary)]">{f.name}</p>
                      <p className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                        {formatBytes(f.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFilesToLock((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Kaldır"
                      className="cursor-pointer rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {vaultId ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-4 text-xs">
              <div>
                <p className="font-semibold text-emerald-300">
                  Şifreli Kasa Linkten Hazır (#{vaultId})
                </p>
                <p className="mt-0.5 text-[var(--ink-muted)]">
                  Dosya seçmenize gerek yok; sadece aşağıya parolayı yazıp çözün.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVaultId('')}
                className="shrink-0 cursor-pointer rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[var(--ink-muted)] hover:text-white"
              >
                Dosya Seç
              </button>
            </div>
          ) : (
            <>
              <input
                ref={decryptRef}
                type="file"
                accept=".kora,.html,.htm,text/html,application/octet-stream"
                className="hidden"
                onChange={(e) => {
                  handleSelectVaultFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <div
                onClick={() => decryptRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleSelectVaultFile(e.dataTransfer.files?.[0]);
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 px-6 py-10 text-center transition-colors hover:border-[var(--ink-primary)]/45"
              >
                {vaultFile ? (
                  <>
                    <FileLock2 className="h-8 w-8 text-emerald-400" />
                    <p className="mt-3 text-sm font-semibold text-[var(--ink-primary)]">
                      {vaultFile.name}
                    </p>
                    <p className="mt-1 font-mono-tech text-xs text-[var(--ink-muted)]">
                      {formatBytes(vaultFile.size)} · Değiştirmek için tıklayın
                    </p>
                  </>
                ) : (
                  <>
                    <Upload className="h-8 w-8 text-[var(--ink-muted)]" />
                    <p className="mt-3 text-sm font-medium text-[var(--ink-primary)]">
                      Çözmek istediğiniz .kora.html veya .kora dosyasını seçin
                    </p>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">
                      iPhone / Android cihazlar arasında tam uyumlu çalışır
                    </p>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}

      <div className="space-y-3">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]">
            Kasa Parolası
          </label>
          <input
            type="password"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (mode === 'encrypt') handleCreateShortLink();
                else handleDecrypt();
              }
            }}
            placeholder={
              mode === 'encrypt'
                ? 'Dosyaları kilitlemek için parola yazın'
                : 'Kilidi açmak için parolayı girin'
            }
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none"
          />
        </div>

        {mode === 'encrypt' ? (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy || filesToLock.length === 0}
              onClick={handleCreateShortLink}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-40"
            >
              <Link2 className="h-4 w-4" />
              <span>{busy ? 'Şifreleniyor...' : 'WhatsApp / iPhone Linki Üret'}</span>
            </button>
            <button
              type="button"
              disabled={busy || filesToLock.length === 0}
              onClick={handleEncryptDownloadHtml}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--ink-primary)]/45 disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              <span>.kora.html İndir</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy || (!vaultId && !vaultFile)}
            onClick={handleDecrypt}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-40"
          >
            <Unlock className="h-4 w-4" />
            <span>{busy ? 'Çözülüyor...' : 'Kilidi Aç ve Dosyaları Göster'}</span>
          </button>
        )}
      </div>

      {mode === 'encrypt' && shareUrl && (
        <div className="space-y-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              <Link2 className="h-4 w-4" />
              <span>Tek Tıkla Açılan Kasa Linki (24 Saat)</span>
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
        </div>
      )}

      {mode === 'decrypt' && unlockedFiles.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4">
          <p className="text-xs font-semibold text-emerald-300">
            Çözülen Dosyalar ({unlockedFiles.length})
          </p>
          <div className="space-y-3">
            {unlockedFiles.map((item, idx) => (
              <div
                key={`${item.name}-${idx}`}
                className="space-y-2.5 rounded-xl border border-emerald-500/25 bg-black/25 p-3 text-xs"
              >
                {item.previewUrl && (
                  <img
                    src={item.previewUrl}
                    alt={item.name}
                    className="max-h-72 w-full rounded-lg object-contain"
                  />
                )}
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink-primary)]">{item.name}</p>
                    <p className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                      {formatBytes(item.bytes.length)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      triggerDownload(
                        new Blob([item.bytes], { type: item.type }),
                        item.name
                      )
                    }
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 text-[11px] font-semibold text-black hover:bg-emerald-300"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>İndir</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

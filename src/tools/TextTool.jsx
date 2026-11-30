import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

function turkishSlug(str) {
  const map = {
    ç: 'c', Ç: 'c', ğ: 'g', Ğ: 'g', ı: 'i', I: 'i',
    İ: 'i', ö: 'o', Ö: 'o', ş: 's', Ş: 's', ü: 'u', Ü: 'u',
  };
  return str
    .split('')
    .map((c) => map[c] || c)
    .join('')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export default function TextTool() {
  const [input, setInput] = useState(
    '{"stüdyo": "Kora Araçlar", "reklam": false, "hız": "anlık"}'
  );
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const words = input.trim() ? input.trim().split(/\s+/).length : 0;
  const chars = input.length;
  const readSec = Math.max(1, Math.round((words / 200) * 60));

  const formatJson = () => {
    try {
      const parsed = JSON.parse(input);
      setInput(JSON.stringify(parsed, null, 2));
      setError('');
    } catch (e) {
      setError('Geçersiz JSON sözdizimi: ' + e.message);
    }
  };

  const encodeB64 = () => {
    try {
      setInput(btoa(unescape(encodeURIComponent(input))));
      setError('');
    } catch {
      setError('Base64 kodlama hatası');
    }
  };

  const decodeB64 = () => {
    try {
      setInput(decodeURIComponent(escape(atob(input.trim()))));
      setError('');
    } catch {
      setError('Geçersiz Base64 verisi');
    }
  };

  const copyText = async () => {
    await navigator.clipboard.writeText(input);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'JSON Biçimlendir', fn: formatJson },
            { label: 'Türkçe URL Slug', fn: () => { setError(''); setInput(turkishSlug(input)); } },
            { label: 'BÜYÜK HARF', fn: () => { setError(''); setInput(input.toLocaleUpperCase('tr-TR')); } },
            { label: 'küçük harf', fn: () => { setError(''); setInput(input.toLocaleLowerCase('tr-TR')); } },
            { label: 'Base64 Kodla', fn: encodeB64 },
            { label: 'Base64 Çöz', fn: decodeB64 },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={btn.fn}
              className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--ink-primary)] hover:text-[var(--bg-primary)]"
            >
              {btn.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={copyText}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--ink-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--bg-primary)]"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Kopyalandı' : 'Kopyala'}
        </button>
      </div>

      <textarea
        rows={8}
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          if (error) setError('');
        }}
        placeholder="Metninizi veya JSON verinizi buraya yapıştırın..."
        className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 p-4 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
      />

      {error && <p className="text-xs text-rose-400">{error}</p>}

      <div className="flex flex-wrap gap-6 font-mono text-xs text-[var(--ink-muted)]">
        <span>{words} kelime</span>
        <span>{chars} karakter</span>
        <span>~{readSec} sn okuma süresi</span>
      </div>
    </div>
  );
}

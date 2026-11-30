import { useEffect, useState } from 'react';
import { Copy, Check, RefreshCw } from 'lucide-react';

export default function PasswordTool() {
  const [length, setLength] = useState(18);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [password, setPassword] = useState('');
  const [copied, setCopied] = useState(false);

  const generate = () => {
    let chars = '';
    if (upper) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (lower) chars += 'abcdefghijklmnopqrstuvwxyz';
    if (numbers) chars += '0123456789';
    if (symbols) chars += '!@#$%^&*()-_=+[]{};:,.?';
    if (!chars) chars = 'abcdefghijklmnopqrstuvwxyz0123456789';

    const array = new Uint32Array(length);
    window.crypto.getRandomValues(array);
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars[array[i] % chars.length];
    }
    setPassword(result);
  };

  useEffect(() => {
    generate();
  }, [length, upper, lower, numbers, symbols]);

  const copyPw = async () => {
    await navigator.clipboard.writeText(password);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const strengthScore =
    (length >= 16 ? 2 : length >= 12 ? 1 : 0) +
    (upper ? 1 : 0) +
    (numbers ? 1 : 0) +
    (symbols ? 1 : 0);

  const strengthLabel =
    strengthScore >= 4 ? 'Çok Güçlü' : strengthScore >= 2 ? 'Orta' : 'Zayıf';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 p-5 sm:flex-row sm:items-center">
        <code className="break-all font-mono text-lg font-semibold tracking-wide text-[var(--ink-primary)] sm:text-xl">
          {password}
        </code>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={generate}
            aria-label="Yenile"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)]"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={copyPw}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--ink-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-85"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Kopyalandı' : 'Kopyala'}
          </button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-5">
          <div className="flex justify-between text-xs">
            <span>Şifre Uzunluğu</span>
            <span className="font-mono font-semibold">{length} karakter</span>
          </div>
          <input
            type="range"
            min="6"
            max="48"
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
            className="mt-3 w-full cursor-pointer accent-[var(--ink-primary)]"
          />
          <div className="mt-4 flex items-center justify-between text-xs">
            <span className="text-[var(--ink-muted)]">Güvenlik Seviyesi</span>
            <span className="font-semibold text-emerald-400">{strengthLabel}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Büyük Harf (A-Z)', state: upper, set: setUpper },
            { label: 'Küçük Harf (a-z)', state: lower, set: setLower },
            { label: 'Rakamlar (0-9)', state: numbers, set: setNumbers },
            { label: 'Semboller (!@#)', state: symbols, set: setSymbols },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => opt.set(!opt.state)}
              className={`cursor-pointer rounded-xl border px-3.5 py-3 text-left text-xs font-medium transition-colors ${
                opt.state
                  ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)]/12 text-[var(--ink-primary)]'
                  : 'border-[var(--border-subtle)] text-[var(--ink-muted)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

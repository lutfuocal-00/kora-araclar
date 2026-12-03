import { useMemo, useState } from 'react';
import {
  KeyRound,
  RefreshCw,
  Copy,
  Check,
  ShieldCheck,
  ShieldAlert,
  Search,
  Eye,
  EyeOff,
} from 'lucide-react';

const TR_WORDS = [
  'ankara', 'deniz', 'bulut', 'kale', 'fener', 'orman', 'yildiz', 'kaya',
  'nehir', 'ruzgar', 'gunes', 'ayaz', 'toprak', 'liman', 'yayla', 'zirve',
  'pusula', 'demir', 'altin', 'gumus', 'cicek', 'yaprak', 'dalga', 'kartal',
  'sahin', 'kurt', 'aslan', 'kaplan', 'marti', 'turna', 'sedir', 'cinar',
  'mavi', 'yesil', 'kirmizi', 'siyah', 'beyaz', 'turuncu', 'mor', 'bordo',
  'kitap', 'kalem', 'defter', 'saat', 'anahtar', 'kilit', 'kalkan', 'zihin',
  'ses', 'isik', 'golge', 'vadi', 'ada', 'korfez', 'bozkir', 'cam',
];

function secureRandomInt(max) {
  const arr = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / max) * max;
  let val;
  do {
    crypto.getRandomValues(arr);
    val = arr[0];
  } while (val >= limit);
  return val % max;
}

function generateRandomPassword({ length, upper, lower, digits, symbols, noAmbiguous }) {
  let u = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let l = 'abcdefghijklmnopqrstuvwxyz';
  let d = '0123456789';
  const s = '!@#$%^&*()-_=+[]{};:,.?/';
  if (noAmbiguous) {
    u = u.replace(/[IO]/g, '');
    l = l.replace(/[lo]/g, '');
    d = d.replace(/[01]/g, '');
  }

  const pools = [];
  if (upper) pools.push(u);
  if (lower) pools.push(l);
  if (digits) pools.push(d);
  if (symbols) pools.push(s);
  if (!pools.length) pools.push(l);

  const all = pools.join('');
  const chars = pools.map((p) => p[secureRandomInt(p.length)]);
  while (chars.length < length) {
    chars.push(all[secureRandomInt(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function generatePassphrase(wordCount, separator, capitalize = true) {
  const picked = [];
  for (let i = 0; i < wordCount; i++) {
    const w = TR_WORDS[secureRandomInt(TR_WORDS.length)];
    picked.push(capitalize ? w.charAt(0).toUpperCase() + w.slice(1) : w);
  }
  const num = secureRandomInt(90) + 10;
  return `${picked.join(separator)}${separator}${num}`;
}

function estimateCrackTime(password) {
  if (!password) return { entropy: 0, label: '—', level: 'weak', pct: 0 };
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(password)) pool += 32;
  if (pool === 0) pool = 26;

  const entropy = Math.round(password.length * Math.log2(pool));
  // Assume 10^10 guesses/sec offline GPU cluster
  const seconds = Math.pow(2, Math.min(entropy, 128)) / 1e10;

  let label = 'Anında (< 1 sn)';
  if (seconds >= 1 && seconds < 60) label = `${Math.round(seconds)} saniye`;
  else if (seconds >= 60 && seconds < 3600) label = `${Math.round(seconds / 60)} dakika`;
  else if (seconds >= 3600 && seconds < 86400) label = `${Math.round(seconds / 3600)} saat`;
  else if (seconds >= 86400 && seconds < 31536000) label = `${Math.round(seconds / 86400)} gün`;
  else if (seconds >= 31536000 && seconds < 31536000 * 1000) {
    label = `${Math.round(seconds / 31536000)} yıl`;
  } else if (seconds >= 31536000 * 1000) {
    label = 'Yüzyıllar+';
  }

  let level = 'weak';
  if (entropy >= 80) level = 'strong';
  else if (entropy >= 55) level = 'medium';

  const pct = Math.min(100, Math.round((entropy / 110) * 100));
  return { entropy, label, level, pct };
}

async function sha1Hex(text) {
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export default function PasswordBreachTool() {
  const [mode, setMode] = useState('random'); // 'random' | 'passphrase'
  const [length, setLength] = useState(16);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [digits, setDigits] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [noAmbiguous, setNoAmbiguous] = useState(false);

  const [wordCount, setWordCount] = useState(4);
  const [separator, setSeparator] = useState('-');
  const [capWords, setCapWords] = useState(true);

  const [password, setPassword] = useState(() =>
    generateRandomPassword({
      length: 16,
      upper: true,
      lower: true,
      digits: true,
      symbols: true,
      noAmbiguous: false,
    })
  );
  const [showPass, setShowPass] = useState(true);
  const [copied, setCopied] = useState(false);

  // Breach check state
  const [activeTab, setActiveTab] = useState('generate'); // 'generate' | 'breach'
  const [checking, setChecking] = useState(false);
  const [breachResult, setBreachResult] = useState(null); // { count, prefix } | { error }

  const stats = useMemo(() => estimateCrackTime(password), [password]);

  const regenerate = () => {
    setBreachResult(null);
    if (mode === 'random') {
      setPassword(
        generateRandomPassword({ length, upper, lower, digits, symbols, noAmbiguous })
      );
    } else {
      setPassword(generatePassphrase(wordCount, separator, capWords));
    }
  };

  const handleCopy = async () => {
    if (!password) return;
    await navigator.clipboard.writeText(password);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const checkBreach = async () => {
    if (!password) return;
    setChecking(true);
    setBreachResult(null);

    try {
      const hash = await sha1Hex(password);
      const prefix = hash.slice(0, 5);
      const suffix = hash.slice(5);

      const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
        headers: { 'Add-Padding': 'true' },
      });
      if (!res.ok) throw new Error('API hatası');
      const text = await res.text();
      const lines = text.split('\n');
      let count = 0;
      for (const line of lines) {
        const [sfx, cnt] = line.trim().split(':');
        if (sfx === suffix) {
          count = parseInt(cnt, 10) || 0;
          break;
        }
      }
      setBreachResult({ count, prefix });
    } catch {
      setBreachResult({
        error: 'Sızıntı veritabanına şu an ulaşılamadı (bağlantınızı kontrol edin).',
      });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('generate')}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'generate'
                ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            Parola Üret
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('breach')}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'breach'
                ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            Sızıntı Kontrol Et
          </button>
        </div>

        {activeTab === 'generate' ? (
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMode('random');
                setBreachResult(null);
              }}
              className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'random'
                  ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Rastgele
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('passphrase');
                setBreachResult(null);
                setPassword(generatePassphrase(wordCount, separator, capWords));
              }}
              className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'passphrase'
                  ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Kelime Öbeği
            </button>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>k-Anonymity · Gizli</span>
          </div>
        )}
      </div>

      {/* Password Input / Display */}
      <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <input
              type={showPass ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setBreachResult(null);
              }}
              placeholder="Parola üretin veya kontrol etmek istediğiniz parolayı yazın"
              className="font-mono w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 py-3 pr-10 pl-3.5 text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPass((s) => !s)}
              aria-label={showPass ? 'Gizle' : 'Göster'}
              className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <button
            type="button"
            onClick={regenerate}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-3 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--ink-primary)]/45"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Üret</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--ink-primary)] px-4 py-3 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
          </button>
        </div>

        {/* Strength Meter */}
        <div className="space-y-1.5 pt-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              style={{ width: `${stats.pct}%` }}
              className={`h-full rounded-full transition-all duration-300 ${
                stats.level === 'strong'
                  ? 'bg-emerald-400'
                  : stats.level === 'medium'
                    ? 'bg-amber-400'
                    : 'bg-rose-400'
              }`}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px] text-[var(--ink-muted)]">
            <span>Entropi: {stats.entropy} bit</span>
            <span>
              Tahmini Kırılma Süresi (GPU):{' '}
              <strong className="text-[var(--ink-primary)]">{stats.label}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Generator Options (only in generate tab) */}
      {activeTab === 'generate' && (mode === 'random' ? (
        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--ink-primary)]">Uzunluk</span>
            <span className="font-mono-tech text-sm font-semibold text-[var(--ink-primary)]">
              {length} karakter
            </span>
          </div>
          <input
            type="range"
            min={8}
            max={48}
            value={length}
            onChange={(e) => {
              const val = Number(e.target.value);
              setLength(val);
              setBreachResult(null);
              setPassword(
                generateRandomPassword({
                  length: val,
                  upper,
                  lower,
                  digits,
                  symbols,
                  noAmbiguous,
                })
              );
            }}
            className="w-full accent-[var(--horizon-color,#1153FA)]"
          />

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {[
              { key: 'upper', label: 'Büyük Harf (A-Z)', val: upper },
              { key: 'lower', label: 'Küçük Harf (a-z)', val: lower },
              { key: 'digits', label: 'Rakam (0-9)', val: digits },
              { key: 'symbols', label: 'Sembol (!@#)', val: symbols },
              { key: 'noAmbiguous', label: 'Benzerleri Hariç (0/O, 1/l)', val: noAmbiguous },
            ].map((opt) => (
              <label
                key={opt.label}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3 py-2 text-xs text-[var(--ink-primary)]"
              >
                <input
                  type="checkbox"
                  checked={opt.val}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    const nextOpts = {
                      length,
                      upper: opt.key === 'upper' ? checked : upper,
                      lower: opt.key === 'lower' ? checked : lower,
                      digits: opt.key === 'digits' ? checked : digits,
                      symbols: opt.key === 'symbols' ? checked : symbols,
                      noAmbiguous: opt.key === 'noAmbiguous' ? checked : noAmbiguous,
                    };
                    if (!nextOpts.upper && !nextOpts.lower && !nextOpts.digits && !nextOpts.symbols) {
                      return;
                    }
                    if (opt.key === 'upper') setUpper(checked);
                    if (opt.key === 'lower') setLower(checked);
                    if (opt.key === 'digits') setDigits(checked);
                    if (opt.key === 'symbols') setSymbols(checked);
                    if (opt.key === 'noAmbiguous') setNoAmbiguous(checked);
                    setBreachResult(null);
                    setPassword(generateRandomPassword(nextOpts));
                  }}
                  className="accent-[var(--horizon-color,#1153FA)]"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 p-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]">
              Kelime Sayısı ({wordCount})
            </label>
            <input
              type="range"
              min={3}
              max={8}
              value={wordCount}
              onChange={(e) => {
                const n = Number(e.target.value);
                setWordCount(n);
                setPassword(generatePassphrase(n, separator, capWords));
              }}
              className="w-full accent-[var(--horizon-color,#1153FA)]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]">
              Ayırıcı
            </label>
            <div className="flex gap-2">
              {['-', '.', '_', ' '].map((sep) => (
                <button
                  key={sep}
                  type="button"
                  onClick={() => {
                    setSeparator(sep);
                    setPassword(generatePassphrase(wordCount, sep, capWords));
                  }}
                  className={`flex-1 cursor-pointer rounded-xl border py-2 font-mono-tech text-xs ${
                    separator === sep
                      ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                      : 'border-[var(--border-subtle)] text-[var(--ink-primary)]'
                  }`}
                >
                  {sep === ' ' ? 'Boşluk' : sep}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--ink-primary)]">
              Harf Biçimi
            </label>
            <button
              type="button"
              onClick={() => {
                const next = !capWords;
                setCapWords(next);
                setPassword(generatePassphrase(wordCount, separator, next));
              }}
              className={`w-full cursor-pointer rounded-xl border py-2 text-xs font-medium ${
                capWords
                  ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : 'border-[var(--border-subtle)] text-[var(--ink-primary)]'
              }`}
            >
              {capWords ? 'Büyük + Küçük Harf' : 'Sadece Küçük Harf'}
            </button>
          </div>
        </div>
      ))}

      {/* Breach Check (only in breach tab) */}
      {activeTab === 'breach' && (
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 p-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
            <KeyRound className="h-4 w-4" />
            <span>Veri Sızıntısı Kontrolü</span>
          </h3>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Parolanızın bilinen sızıntılarda geçip geçmediğini sorgulayın.
          </p>
        </div>
        <button
          type="button"
          disabled={checking || !password}
          onClick={checkBreach}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-40"
        >
          <Search className="h-4 w-4" />
          <span>{checking ? 'Sorgulanıyor...' : 'Sızıntıda Ara'}</span>
        </button>
      </div>
      )}

      {breachResult && (
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 text-xs ${
            breachResult.error
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              : breachResult.count > 0
                ? 'border-rose-500/45 bg-rose-500/12 text-rose-200'
                : 'border-emerald-500/40 bg-emerald-500/12 text-emerald-200'
          }`}
        >
          {breachResult.count > 0 ? (
            <ShieldAlert className="h-5 w-5 shrink-0 text-rose-400" />
          ) : (
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
          )}
          <div>
            {breachResult.error ? (
              <p>{breachResult.error}</p>
            ) : breachResult.count > 0 ? (
              <p>
                <strong>Dikkat:</strong> Bu parola bilinen veri sızıntılarında{' '}
                <strong>{breachResult.count.toLocaleString('tr-TR')} kez</strong> görüldü.
                Kesinlikle kullanmayın!
              </p>
            ) : (
              <p>
                <strong>Temiz:</strong> Bu parola bilinen sızıntı veritabanlarında bulunamadı.
                (Sorgulanan SHA-1 öneki: <code>{breachResult.prefix}</code>)
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

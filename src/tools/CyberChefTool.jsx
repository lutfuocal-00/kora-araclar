import { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Check,
  Wand2,
  Search,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  CYBER_CATEGORIES,
  CYBER_OPERATIONS,
  runCyberOperation,
} from './cyberOperations';

export default function CyberChefTool() {
  const [searchOp, setSearchOp] = useState('');
  const [activeCategory, setActiveCategory] = useState('Tümü');
  const [input, setInput] = useState(
    'eyJzdHVkeW8iOiAiS29yYSBTaWJlciBTZWYiLCAiZHVydW0iOiAiSGF6aXIifQ=='
  );
  const [recipe, setRecipe] = useState([
    { uid: '1', id: 'from_base64', name: 'Base64 Çöz', enabled: true, paramVal: '' },
    { uid: '2', id: 'json_pretty', name: 'JSON Biçimlendir', enabled: true, paramVal: '' },
  ]);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState('io'); // 'io' | 'ops' | 'recipe'

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let current = input;
      try {
        for (const step of recipe) {
          if (!step.enabled) continue;
          current = await runCyberOperation(current, step);
        }
        if (!cancelled) {
          setOutput(current);
          setError('');
        }
      } catch (e) {
        if (!cancelled) {
          setOutput(current);
          setError(`İşlem hatası: ${e.message}`);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [input, recipe]);

  const filteredOps = CYBER_OPERATIONS.filter((op) => {
    const matchCat = activeCategory === 'Tümü' || op.category === activeCategory;
    const q = searchOp.toLocaleLowerCase('tr-TR');
    const matchSearch =
      op.name.toLocaleLowerCase('tr-TR').includes(q) ||
      op.category.toLocaleLowerCase('tr-TR').includes(q);
    return matchCat && matchSearch;
  });

  const addStep = (op) => {
    setRecipe((prev) => [
      ...prev,
      {
        uid: `${Date.now()}-${Math.random()}`,
        id: op.id,
        name: op.name,
        enabled: true,
        param: op.param,
        paramVal: op.defaultParam || '',
      },
    ]);
  };

  const moveStep = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= recipe.length) return;
    setRecipe((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const toggleStep = (uid) => {
    setRecipe((prev) =>
      prev.map((s) => (s.uid === uid ? { ...s, enabled: !s.enabled } : s))
    );
  };

  const removeStep = (uid) => {
    setRecipe((prev) => prev.filter((s) => s.uid !== uid));
  };

  const updateParam = (uid, paramVal) => {
    setRecipe((prev) => prev.map((s) => (s.uid === uid ? { ...s, paramVal } : s)));
  };

  const isMostlyPrintable = (str) => {
    if (!str || str.length === 0) return false;
    let printable = 0;
    for (const ch of str) {
      const code = ch.charCodeAt(0);
      if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 65533)) {
        printable++;
      }
    }
    return printable / str.length >= 0.85;
  };

  const magicDecode = async () => {
    let current = input;
    const autoSteps = [];

    for (let depth = 0; depth < 6; depth++) {
      const trimmed = current.trim();
      if (!trimmed) break;

      let matched = null;

      // 1. JWT
      if (/^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+$/.test(trimmed)) {
        matched = { id: 'jwt_decode', name: 'JWT Çöz (Header+Payload)' };
      }
      // 1b. UUEncode
      else if (/^begin\s+[0-7]{3,4}\s+\S+/m.test(trimmed)) {
        matched = { id: 'from_uuencode', name: 'UUEncode Çöz' };
      }
      // 1c. ASCII85 / Base85
      else if (/^<~[\s\S]+~>$/.test(trimmed)) {
        matched = { id: 'from_base85', name: 'ASCII85 / Base85 Çöz' };
      }
      // 1d. Braille
      else if (/^[\u2800-\u28FF\s]+$/.test(trimmed) && /[\u2801-\u28FF]/.test(trimmed)) {
        matched = { id: 'from_braille', name: 'Braille Alfabesi Çöz' };
      }
      // 1e. Punycode
      else if (/xn--[a-zA-Z0-9-]+/i.test(trimmed)) {
        matched = { id: 'from_punycode', name: 'Punycode (xn--) Çöz' };
      }
      // 1f. Cryptographic Hash Identification (32/40/56/64/96/128 hex or bcrypt/argon2)
      else if (
        /^(?:[a-fA-F0-9]{32}|[a-fA-F0-9]{40}|[a-fA-F0-9]{56}|[a-fA-F0-9]{64}|[a-fA-F0-9]{96}|[a-fA-F0-9]{128})$/.test(trimmed) ||
        /^\$(?:2[aby]|argon2|6)\$/.test(trimmed)
      ) {
        matched = { id: 'identify_hash', name: 'Hash Türü Tanımla (Analiz)' };
      }
      // 2. Gzip Base64 (magic prefix H4sI)
      else if (/^H4sI[A-Za-z0-9+/]+=*$/.test(trimmed)) {
        try {
          const testOut = await runCyberOperation(trimmed, { id: 'gunzip_b64' });
          if (isMostlyPrintable(testOut)) {
            matched = { id: 'gunzip_b64', name: 'Gzip Aç ← Base64' };
          }
        } catch {
          // ignore
        }
      }
      // 3. Hex Dump (xxd / hexdump -C)
      else if (/^\s*[0-9a-fA-F]{4,16}\s+(?:[0-9a-fA-F]{2}\s+){2,}/.test(trimmed)) {
        matched = { id: 'from_hexdump', name: 'Hex Dump (xxd) Çöz' };
      }
      // 4. Binary
      else if (/^([01]{8}[\s\r\n]*)+$/.test(trimmed) && trimmed.replace(/\s+/g, '').length >= 8) {
        matched = { id: 'from_binary', name: 'Binary (01) Çöz' };
      }
      // 5. Morse Code
      else if (/^[.\-\s/]+$/.test(trimmed) && (trimmed.includes('.') || trimmed.includes('-')) && /\s/.test(trimmed)) {
        matched = { id: 'from_morse', name: 'Morse Kodu Çöz' };
      }
      // 6. Octal (3-digit groups separated by spaces)
      else if (/^([0-7]{3}\s+){2,}[0-7]{3}$/.test(trimmed)) {
        matched = { id: 'from_octal', name: "Octal (8'lik) Çöz" };
      }
      // 7. Hex string
      else if (/^([0-9a-fA-F]{2}[\s:-]*)+$/.test(trimmed) && trimmed.replace(/[^0-9a-fA-F]/g, '').length >= 4) {
        try {
          const testOut = await runCyberOperation(trimmed, { id: 'from_hex' });
          if (isMostlyPrintable(testOut)) {
            matched = { id: 'from_hex', name: 'Hex Çöz' };
          }
        } catch {
          // ignore
        }
      }
      // 8. Base32 (checked BEFORE Base64 so uppercase+2-7+=== isn't misclassified as Base64)
      else if (/^[A-Z2-7\s]+=*$/.test(trimmed) && trimmed.replace(/\s+/g, '').length % 8 === 0) {
        try {
          const testOut = await runCyberOperation(trimmed, { id: 'from_base32' });
          if (isMostlyPrintable(testOut)) {
            matched = { id: 'from_base32', name: 'Base32 Çöz' };
          }
        } catch {
          // ignore
        }
      }

      // 9. Base64 / Base64URL
      if (!matched && /^[A-Za-z0-9+/_-]+={0,2}$/.test(trimmed) && trimmed.length >= 4) {
        const opId = trimmed.includes('-') || trimmed.includes('_') ? 'from_base64url' : 'from_base64';
        const opName = opId === 'from_base64url' ? 'Base64URL Çöz' : 'Base64 Çöz';
        try {
          const testOut = await runCyberOperation(trimmed, { id: opId });
          if (isMostlyPrintable(testOut) && testOut !== trimmed) {
            matched = { id: opId, name: opName };
          }
        } catch {
          // ignore
        }
      }

      // 10. Unicode Escape (\uXXXX)
      if (!matched && /\\u[0-9a-fA-F]{4}/.test(trimmed)) {
        matched = { id: 'from_unicode', name: 'Unicode Unescape' };
      }

      // 11. HTML Entity
      if (!matched && /&(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[0-9a-fA-F]+);/.test(trimmed)) {
        matched = { id: 'html_unescape', name: 'HTML Entity Çöz' };
      }

      // 11b. Quoted-Printable
      if (!matched && /(?:=[0-9A-F]{2}){2,}/.test(trimmed)) {
        matched = { id: 'from_qp', name: 'Quoted-Printable Çöz' };
      }

      // 12. URL Encoded
      if (!matched && /%[0-9a-fA-F]{2}/.test(trimmed)) {
        matched = { id: 'url_decode', name: 'URL Çöz' };
      }

      // 8. Pretty-print JSON if valid JSON object/array and not already formatted
      if (!matched && (trimmed.startsWith('{') || trimmed.startsWith('['))) {
        try {
          const pretty = JSON.stringify(JSON.parse(trimmed), null, 2);
          if (pretty !== trimmed) {
            matched = { id: 'json_pretty', name: 'JSON Biçimlendir' };
          }
        } catch {
          // ignore
        }
      }

      if (!matched) break;

      try {
        const nextVal = await runCyberOperation(current, matched);
        if (!nextVal || nextVal === current) break;
        autoSteps.push({
          uid: `m-${depth}-${Date.now()}`,
          id: matched.id,
          name: matched.name,
          enabled: true,
          paramVal: '',
        });
        current = nextVal;
      } catch {
        break;
      }
    }

    if (autoSteps.length > 0) {
      setRecipe(autoSteps);
    } else {
      setRecipe([{ uid: 'm-url', id: 'extract_urls', name: 'URL & IPv4 Ayıkla', enabled: true, paramVal: '' }]);
    }
  };

  const copyOutput = async () => {
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-4">
      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CYBER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                activeCategory === cat
                  ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : 'border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={magicDecode}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--ink-primary)]/10 px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--ink-primary)]/20"
        >
          <Wand2 className="h-3.5 w-3.5" />
          Otomatik Algıla (Magic)
        </button>
      </div>

      {/* Mobile Tabs */}
      <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-1 lg:hidden">
        {[
          { id: 'io', label: 'Girdi / Çıktı' },
          { id: 'ops', label: 'İşlemler' },
          { id: 'recipe', label: `Tarif (${recipe.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setMobileTab(t.id)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mobileTab === t.id
                ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                : 'text-[var(--ink-muted)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Column 1: Searchable 50+ Operation Library */}
        <div className={`min-w-0 flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4 lg:col-span-3 lg:flex ${mobileTab === 'ops' ? 'flex' : 'hidden'}`}>
          <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
            İŞLEMLER ({filteredOps.length})
          </span>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={searchOp}
              onChange={(e) => setSearchOp(e.target.value)}
              placeholder="Base32, Morse, HMAC, XOR..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 py-1.5 pr-2.5 pl-8 text-xs focus:border-[var(--ink-primary)] focus:outline-none"
            />
          </div>

          <div className="hide-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-1 lg:max-h-80 lg:flex-col lg:overflow-y-auto lg:pr-1">
            {filteredOps.map((op) => (
              <button
                key={op.id}
                type="button"
                onClick={() => addStep(op)}
                className="flex shrink-0 cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 px-3 py-2 text-left text-xs text-[var(--ink-primary)] transition-colors hover:border-[var(--ink-primary)]/40"
              >
                <div>
                  <span className="block font-medium">{op.name}</span>
                  <span className="font-mono text-[9px] text-[var(--ink-muted)] uppercase">
                    {op.category}
                  </span>
                </div>
                <Plus className="h-3.5 w-3.5 shrink-0 opacity-60" />
              </button>
            ))}
          </div>
        </div>

        {/* Column 2: Active Recipe Pipeline */}
        <div className={`min-w-0 space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4 lg:col-span-4 lg:block ${mobileTab === 'recipe' ? 'block' : 'hidden'}`}>
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
              TARİF ZİNCİRİ ({recipe.length} ADIM)
            </span>
            {recipe.length > 0 && (
              <button
                type="button"
                onClick={() => setRecipe([])}
                className="cursor-pointer text-[11px] text-[var(--ink-muted)] hover:text-rose-400"
              >
                Temizle
              </button>
            )}
          </div>

          {recipe.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] py-10 text-center text-xs text-[var(--ink-muted)]">
              Soldan işlem ekleyerek dönüştürme zinciri oluşturun.
            </div>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {recipe.map((step, idx) => (
                <div
                  key={step.uid}
                  className={`rounded-xl border p-3 transition-opacity ${
                    step.enabled
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/25 opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium">
                      {idx + 1}. {step.name}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleStep(step.uid)}
                        aria-label={step.enabled ? 'Adımı devre dışı bırak' : 'Adımı etkinleştir'}
                        className="cursor-pointer p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        {step.enabled ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(idx, -1)}
                        aria-label="Yukarı taşı"
                        className="cursor-pointer p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(idx, 1)}
                        aria-label="Aşağı taşı"
                        className="cursor-pointer p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStep(step.uid)}
                        aria-label="Adımı sil"
                        className="cursor-pointer p-1 text-[var(--ink-muted)] hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {step.param && (
                    <input
                      type={step.param === 'shift' ? 'number' : 'text'}
                      value={step.paramVal}
                      onChange={(e) => updateParam(step.uid, e.target.value)}
                      placeholder={step.param === 'shift' ? 'Kaydırma (ör. 3)' : 'Anahtar...'}
                      className="mt-2 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 px-2.5 py-1 font-mono text-xs focus:outline-none"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Column 3: Input -> Output */}
        <div className={`min-w-0 flex-col gap-4 lg:col-span-5 lg:flex ${mobileTab === 'io' ? 'flex' : 'hidden'}`}>
          <div>
            <label className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
              GİRDİ (INPUT)
            </label>
            <textarea
              rows={5}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Base32, Base58, Base64, Hex, Binary, Morse, JWT veya metin yapıştırın..."
              className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 p-3 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
            />
          </div>

          <div className="flex-1">
            <div className="flex items-center justify-between">
              <label className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                ÇIKTI (OUTPUT)
              </label>
              <button
                type="button"
                onClick={copyOutput}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--ink-primary)]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Kopyalandı' : 'Kopyala'}
              </button>
            </div>
            <textarea
              rows={7}
              readOnly
              value={output}
              className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 p-3 font-mono text-xs text-[var(--ink-primary)] focus:outline-none"
            />
            {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

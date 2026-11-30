import { useEffect, useState } from 'react';
import { Copy, Check } from 'lucide-react';

async function computeHash(alg, text) {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest(alg, data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function decodeBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const json = decodeURIComponent(escape(atob(padded)));
  return JSON.stringify(JSON.parse(json), null, 2);
}

function encodeBase64Url(str) {
  return btoa(unescape(encodeURIComponent(str)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function signHs256(signingInput, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(signingInput));
  const bytes = new Uint8Array(sig);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const INITIAL_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IktvcmEgU3TDvGR5byIsInJvbGUiOiJzZWN1cml0eSIsImlhdCI6MTUxNjIzOTAyMn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

export default function SecurityHashJwtTool() {
  const [tab, setTab] = useState('hash'); // 'hash' | 'jwt'
  const [hashInput, setHashInput] = useState('kora-guvenlik-test');
  const [hashes, setHashes] = useState({ 'SHA-256': '', 'SHA-512': '', 'SHA-1': '' });
  const [copiedAlg, setCopiedAlg] = useState('');

  const [jwtInput, setJwtInput] = useState(INITIAL_JWT);
  const [headerText, setHeaderText] = useState(() => decodeBase64Url(INITIAL_JWT.split('.')[0]));
  const [payloadText, setPayloadText] = useState(() => decodeBase64Url(INITIAL_JWT.split('.')[1]));
  const [secret, setSecret] = useState('');
  const [jwtError, setJwtError] = useState('');
  const [copiedJwt, setCopiedJwt] = useState(false);

  useEffect(() => {
    Promise.all([
      computeHash('SHA-256', hashInput),
      computeHash('SHA-512', hashInput),
      computeHash('SHA-1', hashInput),
    ]).then(([s256, s512, s1]) => {
      setHashes({ 'SHA-256': s256, 'SHA-512': s512, 'SHA-1': s1 });
    });
  }, [hashInput]);

  // Left -> Right: decode pasted JWT
  const handleJwtPaste = (val) => {
    setJwtInput(val);
    try {
      const parts = val.trim().split('.');
      if (parts.length < 2) throw new Error('Geçerli bir JWT en az 2 parçadan oluşmalıdır.');
      setHeaderText(decodeBase64Url(parts[0]));
      setPayloadText(decodeBase64Url(parts[1]));
      setJwtError('');
    } catch (e) {
      setJwtError(e.message);
    }
  };

  // Right -> Left: re-encode Header / Payload edits back into the JWT token
  const rebuildJwt = async (nextHeader, nextPayload, nextSecret) => {
    try {
      const hMin = JSON.stringify(JSON.parse(nextHeader));
      const pMin = JSON.stringify(JSON.parse(nextPayload));
      const encodedHead = encodeBase64Url(hMin);
      const encodedPay = encodeBase64Url(pMin);
      const signingInput = `${encodedHead}.${encodedPay}`;

      const currentSig = jwtInput.trim().split('.')[2] || 'imza';
      const sigPart = nextSecret ? await signHs256(signingInput, nextSecret) : currentSig;

      setJwtInput(`${signingInput}.${sigPart}`);
      setJwtError('');
    } catch (e) {
      setJwtError('JSON sözdizimi hatası: ' + e.message);
    }
  };

  const copyHash = async (alg, val) => {
    await navigator.clipboard.writeText(val);
    setCopiedAlg(alg);
    setTimeout(() => setCopiedAlg(''), 1500);
  };

  const copyJwt = async () => {
    await navigator.clipboard.writeText(jwtInput);
    setCopiedJwt(true);
    setTimeout(() => setCopiedJwt(false), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        {[
          { id: 'hash', label: 'Hash Üretici (SHA-256 / 512)' },
          { id: 'jwt', label: 'JWT Token Çözümleyici & Düzenleyici' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              tab === t.id
                ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                : 'border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'hash' ? (
        <div className="space-y-4">
          <div>
            <label className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
              ÖZETİ ALINACAK METİN
            </label>
            <textarea
              rows={3}
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 p-3.5 font-mono text-sm focus:border-[var(--ink-primary)] focus:outline-none"
            />
          </div>

          <div className="space-y-3">
            {Object.entries(hashes).map(([alg, val]) => (
              <div
                key={alg}
                className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-3.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                    {alg}
                  </span>
                  <div className="mt-1 truncate font-mono text-xs text-[var(--ink-primary)]">
                    {val}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyHash(alg, val)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs hover:bg-[var(--bg-secondary)]"
                >
                  {copiedAlg === alg ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedAlg === alg ? 'Kopyalandı' : 'Kopyala'}
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <label className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                  JWT TOKEN (ÇİFT YÖNLÜ)
                </label>
                <button
                  type="button"
                  onClick={copyJwt}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs text-[var(--ink-primary)]"
                >
                  {copiedJwt ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copiedJwt ? 'Kopyalandı' : 'Kopyala'}
                </button>
              </div>
              <textarea
                rows={7}
                value={jwtInput}
                onChange={(e) => handleJwtPaste(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 p-3.5 font-mono text-xs break-all focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                HS256 İMZA ANAHTARI (İSTEĞE BAĞLI)
              </label>
              <input
                type="text"
                value={secret}
                onChange={(e) => {
                  const s = e.target.value;
                  setSecret(s);
                  rebuildJwt(headerText, payloadText, s);
                }}
                placeholder="Değişiklikleri imzalamak için gizli anahtar..."
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 px-3.5 py-2.5 font-mono text-xs focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div>
              <label className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                HEADER (DÜZENLENEBİLİR JSON)
              </label>
              <textarea
                rows={4}
                value={headerText}
                onChange={(e) => {
                  const next = e.target.value;
                  setHeaderText(next);
                  rebuildJwt(next, payloadText, secret);
                }}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 p-3 font-mono text-xs text-sky-300 focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                PAYLOAD (DÜZENLENEBİLİR JSON)
              </label>
              <textarea
                rows={6}
                value={payloadText}
                onChange={(e) => {
                  const next = e.target.value;
                  setPayloadText(next);
                  rebuildJwt(headerText, next, secret);
                }}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 p-3 font-mono text-xs text-emerald-300 focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            {jwtError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {jwtError}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

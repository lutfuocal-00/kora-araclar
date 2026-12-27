import { useMemo, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Globe,
  ExternalLink,
  Loader2,
} from 'lucide-react';

const SUSPICIOUS_KEYWORDS = [
  'login', 'verify', 'update', 'secure', 'account', 'bank',
  'giris', 'dogrula', 'odeme', 'sifre', 'kart', 'hediye',
];
const SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'cutt.ly', 'is.gd'];
const RISKY_TLDS = ['.tk', '.ml', '.ga', '.cf', '.gq', '.xyz', '.top', '.zip', '.mov'];

function getRootDomain(hostname) {
  const parts = hostname.split('.').filter(Boolean);
  if (parts.length <= 2) return hostname;
  return parts.slice(-2).join('.');
}

function analyzeUrlStatic(rawInput) {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  let normalized = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    return { invalid: true };
  }

  const checks = [];
  let score = 0;

  if (parsed.protocol !== 'https:') {
    score += 22;
    checks.push({
      level: 'warn',
      title: 'Şifresiz HTTP Bağlantısı',
      detail: 'Site HTTPS yerine şifrelenmemiş HTTP protokolü kullanıyor.',
    });
  } else {
    checks.push({
      level: 'ok',
      title: 'HTTPS Protokolü',
      detail: 'Bağlantı TLS/HTTPS kullanıyor.',
    });
  }

  if (parsed.hostname.includes('xn--') || /[^\x00-\x7F]/.test(trimmed)) {
    score += 30;
    checks.push({
      level: 'danger',
      title: 'Punycode / Görsel Taklit (Homograph) Riski',
      detail: 'Alan adı "xn--" veya ASCII dışı karakterler içeriyor.',
    });
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(parsed.hostname)) {
    score += 28;
    checks.push({
      level: 'danger',
      title: 'Alan Adı Yerine IP Adresi',
      detail: `Bağlantı doğrudan IP adresine (${parsed.hostname}) gidiyor.`,
    });
  }

  if (parsed.username || parsed.password || trimmed.includes('@')) {
    score += 32;
    checks.push({
      level: 'danger',
      title: '"@" İşareti ile Yanıltma',
      detail: 'Tarayıcı "@" öncesini yok sayıp sonraki adrese yönlenir.',
    });
  }

  const hostParts = parsed.hostname.split('.');
  if (hostParts.length >= 4) {
    score += 16;
    checks.push({
      level: 'warn',
      title: 'Çok Katmanlı Alt Alan Adı',
      detail: `${hostParts.length} parçalı alan adı (${parsed.hostname}) marka taklidi olabilir.`,
    });
  }

  if (SHORTENERS.some((s) => parsed.hostname.endsWith(s))) {
    score += 18;
    checks.push({
      level: 'warn',
      title: 'Kısaltılmış Bağlantı',
      detail: 'Hedef adres gizlenmiş; nihai adresi doğrulayın.',
    });
  }

  if (RISKY_TLDS.some((tld) => parsed.hostname.endsWith(tld))) {
    score += 15;
    checks.push({
      level: 'warn',
      title: 'Yüksek Riskli Alan Adı Uzantısı',
      detail: 'Bu uzantı kimlik avı kampanyalarında sıkça görülür.',
    });
  }

  const lowerFull = normalized.toLocaleLowerCase('tr-TR');
  const foundKeywords = SUSPICIOUS_KEYWORDS.filter((kw) => lowerFull.includes(kw));
  if (foundKeywords.length > 0) {
    score += Math.min(20, foundKeywords.length * 7);
    checks.push({
      level: 'warn',
      title: 'Hassas Anahtar Kelimeler',
      detail: `Tespit edilen kelimeler: ${foundKeywords.join(', ')}`,
    });
  }

  const redirectKeys = ['redirect', 'next', 'url', 'return', 'goto', 'target'];
  const redirectHits = [];
  parsed.searchParams.forEach((val, key) => {
    if (redirectKeys.includes(key.toLowerCase()) || /^https?:\/\//i.test(val)) {
      redirectHits.push(`${key}=${val}`);
    }
  });
  if (redirectHits.length > 0) {
    score += 20;
    checks.push({
      level: 'warn',
      title: 'Gizli Yönlendirme Parametresi',
      detail: `Harici yönlendirme parametresi (${redirectHits[0]}).`,
    });
  }

  return { parsed, checks, staticScore: Math.min(100, score) };
}

async function fetchDns(domain, type) {
  const res = await fetch(
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`,
    { headers: { accept: 'application/dns-json' } }
  );
  if (!res.ok) throw new Error('DNS yanıtı alınamadı');
  return res.json();
}

export default function PhishingUrlTool() {
  const [urlInput, setUrlInput] = useState('https://google.com');
  const [liveState, setLiveState] = useState({
    loading: false,
    error: '',
    data: null,
  });

  const staticReport = useMemo(() => analyzeUrlStatic(urlInput), [urlInput]);

  const runLiveLookup = async () => {
    if (!staticReport || staticReport.invalid) return;
    const hostname = staticReport.parsed.hostname;
    const rootDomain = getRootDomain(hostname);

    setLiveState({ loading: true, error: '', data: null });

    try {
      const [aRes, mxRes, txtRes, rdapRes] = await Promise.allSettled([
        fetchDns(hostname, 'A'),
        fetchDns(rootDomain, 'MX'),
        fetchDns(rootDomain, 'TXT'),
        fetch(`/api/site-state?scope=rdap&domain=${encodeURIComponent(rootDomain)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((json) => (json?.ok ? json.data : null)),
      ]);

      const aRecords =
        aRes.status === 'fulfilled' && aRes.value.Answer
          ? aRes.value.Answer.map((a) => a.data)
          : [];
      const mxRecords =
        mxRes.status === 'fulfilled' && mxRes.value.Answer
          ? mxRes.value.Answer.map((m) => m.data)
          : [];
      const txtRecords =
        txtRes.status === 'fulfilled' && txtRes.value.Answer
          ? txtRes.value.Answer.map((t) => t.data)
          : [];
      const hasSpf = txtRecords.some((t) => t.toLowerCase().includes('v=spf1'));

      let registeredDate = null;
      let ageDays = null;
      if (rdapRes.status === 'fulfilled' && rdapRes.value?.events) {
        const regEvent = rdapRes.value.events.find((e) => e.eventAction === 'registration');
        if (regEvent?.eventDate) {
          registeredDate = new Date(regEvent.eventDate);
          ageDays = Math.floor((Date.now() - registeredDate.getTime()) / (1000 * 60 * 60 * 24));
        }
      }

      setLiveState({
        loading: false,
        error: '',
        data: {
          hostname,
          rootDomain,
          aRecords,
          mxRecords,
          hasSpf,
          registeredDate: registeredDate
            ? registeredDate.toLocaleDateString('tr-TR')
            : 'Bilinmiyor (RDAP kısıtlı)',
          ageDays,
        },
      });
    } catch (e) {
      setLiveState({
        loading: false,
        error: 'Canlı DNS/RDAP sorgusu başarısız oldu: ' + e.message,
        data: null,
      });
    }
  };

  // Combine static score + live DNS/age signals
  let totalScore = staticReport && !staticReport.invalid ? staticReport.staticScore : 0;
  const liveChecks = [];
  if (liveState.data) {
    if (liveState.data.aRecords.length === 0) {
      totalScore += 20;
      liveChecks.push({
        level: 'danger',
        title: 'DNS A Kaydı Bulunamadı',
        detail: `${liveState.data.hostname} için aktif bir IP adresi çözümlenemedi.`,
      });
    } else {
      liveChecks.push({
        level: 'ok',
        title: 'Aktif DNS A Kaydı',
        detail: `IP Adresleri: ${liveState.data.aRecords.slice(0, 3).join(', ')}`,
      });
    }

    if (liveState.data.ageDays !== null) {
      if (liveState.data.ageDays < 30) {
        totalScore += 35;
        liveChecks.push({
          level: 'danger',
          title: `Çok Yeni Alan Adı (${liveState.data.ageDays} Günlük)`,
          detail: '30 günden genç alan adları phishing saldırılarında çok yüksek risk taşır.',
        });
      } else {
        liveChecks.push({
          level: 'ok',
          title: `Alan Adı Yaşı: ${liveState.data.ageDays} Gün`,
          detail: `Kayıt Tarihi: ${liveState.data.registeredDate}`,
        });
      }
    }

    liveChecks.push({
      level: liveState.data.hasSpf ? 'ok' : 'warn',
      title: liveState.data.hasSpf ? 'SPF E-posta Doğrulaması Mevcut' : 'SPF Kaydı Tespit Edilemedi',
      detail: liveState.data.mxRecords.length
        ? `MX Kayıtları: ${liveState.data.mxRecords.slice(0, 2).join(', ')}`
        : 'Aktif MX mail sunucusu kaydı yok.',
    });
  }

  const finalScore = Math.min(100, totalScore);
  const verdict =
    finalScore >= 50
      ? { label: 'Yüksek Risk', color: 'text-rose-400', badge: 'bg-rose-500/15 border-rose-500/30' }
      : finalScore >= 20
      ? { label: 'Orta Risk', color: 'text-amber-400', badge: 'bg-amber-500/15 border-amber-500/30' }
      : { label: 'Düşük Risk', color: 'text-emerald-400', badge: 'bg-emerald-500/15 border-emerald-500/30' };

  const allChecks = [...liveChecks, ...(staticReport?.checks || [])];
  const hostForLinks = staticReport?.parsed?.hostname || '';

  return (
    <div className="min-w-0 space-y-6">
      <div className="min-w-0">
        <label className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
          URL VEYA ALAN ADI
        </label>
        <div className="mt-2 flex min-w-0 flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => {
              setUrlInput(e.target.value);
              setLiveState({ loading: false, error: '', data: null });
            }}
            placeholder="https://ornek-site.com/..."
            className="min-w-0 w-full flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 px-4 py-3 font-mono text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={runLiveLookup}
            disabled={liveState.loading || !staticReport || staticReport.invalid}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] px-5 py-3 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-85 disabled:opacity-40"
          >
            {liveState.loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Globe className="h-4 w-4" />
            )}
            Sorgula
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {[
            { label: 'Temiz (google.com)', val: 'https://google.com' },
            {
              label: 'Şüpheli Örnek',
              val: 'http://login.garanti-guvenli-giris.xyz/dogrula?redirect=https://evil-site.tk',
            },
            { label: 'Punycode / @ Tuzağı', val: 'https://google.com@xn--gogle-1qa.com/account' },
          ].map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => {
                setUrlInput(ex.val);
                setLiveState({ loading: false, error: '', data: null });
              }}
              className="cursor-pointer rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      {liveState.error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {liveState.error}
        </div>
      )}

      {staticReport?.invalid ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          Geçerli bir URL formatı algılanamadı.
        </div>
      ) : staticReport ? (
        <div className="grid min-w-0 gap-6 lg:grid-cols-12">
          {/* Left: Score + External Intel Links */}
          <div className="min-w-0 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                BİLEŞİK RİSK SKORU
              </span>
              <span
                className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${verdict.badge} ${verdict.color}`}
              >
                {verdict.label}
              </span>
            </div>

            <div className="text-4xl font-semibold tracking-tight">
              {finalScore}
              <span className="text-lg text-[var(--ink-muted)]"> / 100</span>
            </div>

            <div className="min-w-0 space-y-2 border-t border-[var(--border-subtle)] pt-4 font-mono text-xs">
              <div className="flex min-w-0 justify-between gap-2">
                <span className="shrink-0 text-[var(--ink-muted)]">Alan Adı</span>
                <span className="min-w-0 truncate">{hostForLinks}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ink-muted)]">Canlı DNS / RDAP</span>
                <span>{liveState.data ? 'Sorgulandı' : 'Bekliyor'}</span>
              </div>
            </div>

            {/* External Deep-Scan Links */}
            <div className="border-t border-[var(--border-subtle)] pt-4">
              <span className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                DIŞ İSTİHBARAT TARAMALARI
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {[
                  {
                    label: 'VirusTotal',
                    href: `https://www.virustotal.com/gui/domain/${encodeURIComponent(hostForLinks)}`,
                  },
                  {
                    label: 'crt.sh (SSL)',
                    href: `https://crt.sh/?q=${encodeURIComponent(hostForLinks)}`,
                  },
                  {
                    label: 'URLScan',
                    href: `https://urlscan.io/search/#${encodeURIComponent(hostForLinks)}`,
                  },
                ].map((ext) => (
                  <a
                    key={ext.label}
                    href={ext.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-[11px] text-[var(--ink-primary)] hover:bg-[var(--bg-secondary)]"
                  >
                    {ext.label}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live + Static Findings */}
          <div className="min-w-0 space-y-2.5 lg:col-span-7">
            {allChecks.map((chk, idx) => (
              <div
                key={idx}
                className="flex min-w-0 items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-3.5"
              >
                {chk.level === 'danger' ? (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                ) : chk.level === 'warn' ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                ) : (
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="break-words [overflow-wrap:anywhere] text-xs font-semibold text-[var(--ink-primary)]">
                    {chk.title}
                  </div>
                  <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-xs leading-relaxed text-[var(--ink-muted)]">
                    {chk.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

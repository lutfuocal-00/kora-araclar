import { useEffect, useRef, useState } from 'react';
import {
  Gauge,
  Play,
  Square,
  ArrowDown,
  ArrowUp,
  Activity,
  Wifi,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';

const HISTORY_KEY = 'kora-speedtest-history-v1';
const CF_DOWN = 'https://speed.cloudflare.com/__down';
const CF_UP = 'https://speed.cloudflare.com/__up';

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

function getConnectionVerdict(downMbps, pingMs) {
  if (downMbps == null) return null;
  if (downMbps >= 50 && (pingMs ?? 999) <= 45) {
    return {
      title: 'Çok Hızlı & Akıcı Bağlantı',
      detail: '4K yayın, düşük gecikmeli online oyun ve yüksek hızlı dosya transferi için ideal.',
      tone: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
    };
  }
  if (downMbps >= 20) {
    return {
      title: 'Dengeli & Yeterli Bağlantı',
      detail: 'Full HD/4K video, görüntülü toplantılar ve günlük kullanım için gayet yeterli.',
      tone: 'text-sky-400 border-sky-500/30 bg-sky-500/10',
    };
  }
  if (downMbps >= 5) {
    return {
      title: 'Orta Düzey Bağlantı',
      detail: 'HD video ve web gezintisi için uygun; büyük indirmeler biraz zaman alabilir.',
      tone: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
    };
  }
  return {
    title: 'Düşük Hızlı Bağlantı',
    detail: 'Temel gezinti ve mesajlaşma için uygun; video kalitesini düşürmek gerekebilir.',
    tone: 'text-rose-400 border-rose-500/30 bg-rose-500/10',
  };
}

export default function SpeedTestTool() {
  const abortRef = useRef(null);
  const xhrRef = useRef(null);

  const [phase, setPhase] = useState('idle'); // 'idle' | 'ping' | 'download' | 'upload' | 'done' | 'error'
  const [progress, setProgress] = useState(0);
  const [liveMbps, setLiveMbps] = useState(0);
  const [samples, setSamples] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [results, setResults] = useState({
    ping: null,
    jitter: null,
    download: null,
    upload: null,
  });
  const [history, setHistory] = useState(loadHistory);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      xhrRef.current?.abort();
    };
  }, []);

  const stopTest = () => {
    abortRef.current?.abort();
    xhrRef.current?.abort();
    setPhase('idle');
    setProgress(0);
    setLiveMbps(0);
  };

  const measurePingAndJitter = async (signal) => {
    const pings = [];
    // Warm-up request (excluded from latency calculation)
    await fetch(`${CF_DOWN}?bytes=0&t=${Date.now()}`, { cache: 'no-store', signal });

    for (let i = 0; i < 6; i++) {
      const start = performance.now();
      await fetch(`${CF_DOWN}?bytes=0&i=${i}&t=${Date.now()}`, {
        cache: 'no-store',
        signal,
      });
      const elapsed = performance.now() - start;
      pings.push(elapsed);
      setProgress(Math.round(((i + 1) / 6) * 20));
    }

    const sorted = [...pings].sort((a, b) => a - b);
    const medianPing = sorted[Math.floor(sorted.length / 2)];
    let jitterSum = 0;
    for (let i = 1; i < pings.length; i++) {
      jitterSum += Math.abs(pings[i] - pings[i - 1]);
    }
    const jitter = pings.length > 1 ? jitterSum / (pings.length - 1) : 0;
    return {
      ping: Math.round(medianPing),
      jitter: Number(jitter.toFixed(1)),
    };
  };

  const measureDownload = async (signal) => {
    const chunkSizes = [2_000_000, 8_000_000, 16_000_000];
    let totalBytes = 0;
    const startAll = performance.now();
    const maxDurationMs = 7000;
    let lastMbps = 0;

    for (const bytesTarget of chunkSizes) {
      if (performance.now() - startAll > maxDurationMs) break;
      const res = await fetch(`${CF_DOWN}?bytes=${bytesTarget}&t=${Date.now()}`, {
        cache: 'no-store',
        signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      if (res.body && res.body.getReader) {
        const reader = res.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          totalBytes += value.byteLength;
          const elapsedSec = Math.max(0.05, (performance.now() - startAll) / 1000);
          lastMbps = (totalBytes * 8) / (elapsedSec * 1_000_000);
          setLiveMbps(lastMbps);
          setSamples((prev) => [...prev.slice(-23), { kind: 'down', val: lastMbps }]);
          const timePct = Math.min(1, (performance.now() - startAll) / maxDurationMs);
          setProgress(20 + Math.round(timePct * 40));
          if (performance.now() - startAll > maxDurationMs) {
            await reader.cancel().catch(() => {});
            break;
          }
        }
      } else {
        const buf = await res.arrayBuffer();
        totalBytes += buf.byteLength;
        const elapsedSec = Math.max(0.05, (performance.now() - startAll) / 1000);
        lastMbps = (totalBytes * 8) / (elapsedSec * 1_000_000);
        setLiveMbps(lastMbps);
      }
    }

    const totalSec = Math.max(0.05, (performance.now() - startAll) / 1000);
    return Number(((totalBytes * 8) / (totalSec * 1_000_000)).toFixed(1));
  };

  const uploadSingleChunk = (byteCount, signal) =>
    new Promise((resolve, reject) => {
      const payload = new Uint8Array(byteCount);
      for (let i = 0; i < byteCount; i += 4096) {
        payload[i] = (i * 31) & 255;
      }
      const xhr = new XMLHttpRequest();
      xhrRef.current = xhr;
      const start = performance.now();

      const onAbort = () => xhr.abort();
      signal.addEventListener('abort', onAbort, { once: true });

      xhr.open('POST', `${CF_UP}?t=${Date.now()}`, true);
      xhr.upload.onprogress = (ev) => {
        if (!ev.lengthComputable) return;
        const sec = Math.max(0.05, (performance.now() - start) / 1000);
        const mbps = (ev.loaded * 8) / (sec * 1_000_000);
        setLiveMbps(mbps);
        setSamples((prev) => [...prev.slice(-23), { kind: 'up', val: mbps }]);
      };
      xhr.onload = () => {
        signal.removeEventListener('abort', onAbort);
        const sec = Math.max(0.05, (performance.now() - start) / 1000);
        resolve({ bytes: byteCount, sec });
      };
      xhr.onerror = () => {
        signal.removeEventListener('abort', onAbort);
        reject(new Error('Yükleme isteği başarısız oldu'));
      };
      xhr.onabort = () => {
        signal.removeEventListener('abort', onAbort);
        reject(new DOMException('Aborted', 'AbortError'));
      };
      xhr.send(payload);
    });

  const measureUpload = async (signal) => {
    const chunks = [1_000_000, 3_000_000, 5_000_000];
    let totalBytes = 0;
    let totalSec = 0;

    for (let i = 0; i < chunks.length; i++) {
      if (totalSec > 6) break;
      const res = await uploadSingleChunk(chunks[i], signal);
      totalBytes += res.bytes;
      totalSec += res.sec;
      setProgress(60 + Math.round(((i + 1) / chunks.length) * 40));
    }
    return Number(((totalBytes * 8) / (Math.max(0.05, totalSec) * 1_000_000)).toFixed(1));
  };

  const startTest = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setErrorMsg('');
    setSamples([]);
    setLiveMbps(0);
    setProgress(2);
    setResults({ ping: null, jitter: null, download: null, upload: null });

    try {
      setPhase('ping');
      const { ping, jitter } = await measurePingAndJitter(controller.signal);
      setResults((r) => ({ ...r, ping, jitter }));

      setPhase('download');
      const download = await measureDownload(controller.signal);
      setResults((r) => ({ ...r, download }));

      setPhase('upload');
      const upload = await measureUpload(controller.signal);
      const finalResult = { ping, jitter, download, upload };
      setResults(finalResult);
      setLiveMbps(download);
      setProgress(100);
      setPhase('done');

      const entry = {
        ...finalResult,
        at: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
      };
      setHistory((prev) => {
        const next = [entry, ...prev].slice(0, 6);
        try {
          localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setPhase('error');
      setErrorMsg(
        'Hız testi sunucusuna erişilemedi. Reklam engelleyici veya kurumsal ağ bağlantıyı kısıtlıyor olabilir.'
      );
    }
  };

  const isRunning = phase === 'ping' || phase === 'download' || phase === 'upload';
  const verdict = phase === 'done' ? getConnectionVerdict(results.download, results.ping) : null;
  const maxSample = Math.max(10, ...samples.map((s) => s.val));

  const phaseLabel =
    phase === 'ping'
      ? 'Ping & Jitter ölçülüyor...'
      : phase === 'download'
      ? 'İndirme hızı ölçülüyor...'
      : phase === 'upload'
      ? 'Yükleme hızı ölçülüyor...'
      : phase === 'done'
      ? 'Test tamamlandı'
      : phase === 'error'
      ? 'Ölçüm tamamlanamadı'
      : 'Tek tıkla Ping, İndirme ve Yükleme hızını ölçün';

  return (
    <div className="space-y-6">
      {/* Top Action & Live Speedometer Banner */}
      <div className="flex flex-col justify-between gap-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 shrink-0 text-[var(--horizon-color,#5B7CFA)]" />
            <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
              CANLI BAĞLANTI ÖLÇÜMÜ · CLOUDFLARE EDGE
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
              {isRunning
                ? liveMbps.toFixed(1)
                : results.download !== null
                ? results.download.toFixed(1)
                : '0.0'}
            </span>
            <span className="font-mono text-sm text-[var(--ink-muted)]">Mbps</span>
          </div>
          <p className="text-xs text-[var(--ink-muted)]">{phaseLabel}</p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {isRunning ? (
            <button
              type="button"
              onClick={stopTest}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-rose-500/40 bg-rose-500/15 px-6 py-3 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/25 sm:w-auto"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Testi Durdur
            </button>
          ) : (
            <button
              type="button"
              onClick={startTest}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--ink-primary)] px-6 py-3 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90 sm:w-auto"
            >
              {phase === 'done' ? (
                <RotateCcw className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              {phase === 'done' ? 'Tekrar Ölç' : 'Hız Testini Başlat'}
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      {(isRunning || phase === 'done') && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-primary)]/70">
          <div
            style={{
              width: `${progress}%`,
              backgroundColor: 'var(--horizon-color, #1153FA)',
            }}
            className="h-full rounded-full transition-all duration-200"
          />
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 4 Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--ink-muted)] uppercase">
            <Wifi className="h-3.5 w-3.5 shrink-0" />
            <span>Ping</span>
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums">
            {results.ping !== null ? results.ping : '—'}
            <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">ms</span>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--ink-muted)] uppercase">
            <Activity className="h-3.5 w-3.5 shrink-0" />
            <span>Jitter</span>
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums">
            {results.jitter !== null ? results.jitter : '—'}
            <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">ms</span>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--ink-muted)] uppercase">
            <ArrowDown className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>İndirme</span>
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums">
            {results.download !== null ? results.download : '—'}
            <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">Mbps</span>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4">
          <div className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--ink-muted)] uppercase">
            <ArrowUp className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span>Yükleme</span>
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums">
            {results.upload !== null ? results.upload : '—'}
            <span className="ml-1 text-xs font-normal text-[var(--ink-muted)]">Mbps</span>
          </div>
        </div>
      </div>

      {/* Live Sample Chart + Verdict + History */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4 sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
              ANLIK HIZ GRAFİĞİ (İNDİRME / YÜKLEME)
            </span>
            <div className="flex items-center gap-3 font-mono text-[10px] text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> İndirme
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-sky-400" /> Yükleme
              </span>
            </div>
          </div>

          <div className="mt-4 flex h-28 items-end gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/30 p-3">
            {samples.length === 0 ? (
              <div className="m-auto text-xs text-[var(--ink-muted)]">
                Test başlatıldığında hız dalgalanmaları burada görünür.
              </div>
            ) : (
              samples.map((s, idx) => (
                <div
                  key={idx}
                  style={{ height: `${Math.max(8, Math.round((s.val / maxSample) * 100))}%` }}
                  className={`flex-1 rounded-t-sm transition-all ${
                    s.kind === 'down' ? 'bg-emerald-400/80' : 'bg-sky-400/80'
                  }`}
                />
              ))
            )}
          </div>

          {verdict && (
            <div className={`mt-4 rounded-xl border p-3.5 text-xs ${verdict.tone}`}>
              <div className="font-semibold">{verdict.title}</div>
              <p className="mt-0.5 opacity-90">{verdict.detail}</p>
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4 sm:p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
            <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
              SON TEST GEÇMİŞİ
            </span>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setHistory([]);
                  try {
                    localStorage.removeItem(HISTORY_KEY);
                  } catch {
                    // ignore
                  }
                }}
                className="cursor-pointer text-[11px] text-[var(--ink-muted)] hover:text-rose-400"
              >
                Temizle
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--ink-muted)]">
              Henüz kayıtlı hız testi yok.
            </div>
          ) : (
            <div className="mt-2 divide-y divide-[var(--border-subtle)] font-mono text-xs">
              {history.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="text-[11px] text-[var(--ink-muted)]">{item.at}</span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-emerald-400">↓ {item.download}</span>
                    <span className="text-sky-400">↑ {item.upload}</span>
                    <span className="text-[var(--ink-muted)]">{item.ping}ms</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

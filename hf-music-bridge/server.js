import express from 'express';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Readable } from 'node:stream';
import fs from 'node:fs';

const execFileAsync = promisify(execFile);
const app = express();
const PORT = process.env.PORT || 7860;

// Bellek önbelleği: çözülen ses URL'lerini 90 dakika saklar (aynı şarkı 0 ms'de başlar)
const streamCache = new Map();
const CACHE_TTL_MS = 90 * 60 * 1000;

// İsteğe bağlı: Hugging Face Secrets içine YT_COOKIES eklersen bot koruması hiç çıkmaz
const COOKIES_PATH = '/tmp/yt_cookies.txt';
if (process.env.YT_COOKIES) {
  fs.writeFileSync(COOKIES_PATH, process.env.YT_COOKIES, 'utf8');
}

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

app.get('/', (_req, res) => {
  res.json({ ok: true, service: 'Kora Müzik Ses Köprüsü', status: 'active' });
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, uptime: process.uptime() });
});

function buildCookieArgs() {
  return fs.existsSync(COOKIES_PATH) ? ['--cookies', COOKIES_PATH] : [];
}

async function resolveAudioUrl(videoId) {
  const cached = streamCache.get(videoId);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached;
  }

  const url = `https://www.youtube.com/watch?v=${videoId}`;
  const profiles = [
    ['--extractor-args', 'youtube:player_client=android_vr'],
    ['--extractor-args', 'youtube:player_client=ios'],
    ['--extractor-args', 'youtube:player_client=tv_embedded'],
    [],
  ];

  let lastErr = null;
  for (const extra of profiles) {
    try {
      const args = [
        '--no-playlist',
        '--no-warnings',
        '-f',
        'bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio',
        '-g',
        ...buildCookieArgs(),
        ...extra,
        url,
      ];
      const { stdout } = await execFileAsync('yt-dlp', args, { timeout: 14000 });
      const directUrl = stdout.trim().split('\n')[0]?.trim();
      if (directUrl && directUrl.startsWith('http')) {
        const entry = { url: directUrl, ts: Date.now() };
        streamCache.set(videoId, entry);
        return entry;
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Ses akışı çözülemedi');
}

// Hızlı arama
app.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ ok: false, error: 'Arama sorgusu boş' });

  try {
    const args = [
      '--flat-playlist',
      '--dump-single-json',
      '--no-warnings',
      ...buildCookieArgs(),
      `ytsearch12:${q}`,
    ];
    const { stdout } = await execFileAsync('yt-dlp', args, { timeout: 12000, maxBuffer: 4 * 1024 * 1024 });
    const parsed = JSON.parse(stdout);
    const entries = Array.isArray(parsed?.entries) ? parsed.entries : [];
    const results = entries
      .filter((e) => e?.id)
      .map((e) => ({
        id: `yt:${e.id}`,
        videoId: e.id,
        source: 'bridge',
        title: e.title || 'Bilinmeyen Parça',
        artist: e.uploader || e.channel || 'Müzik',
        durationSec: Number(e.duration) || 0,
        thumbnail: e.thumbnails?.slice(-1)[0]?.url || `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg`,
      }));
    res.json({ ok: true, results });
  } catch (err) {
    res.status(502).json({ ok: false, error: err?.message || 'Arama başarısız' });
  }
});

// Doğrudan HTTP Range destekli ses akışı (<audio> için %100 reklamsız & kilit ekranı uyumlu)
app.get('/stream', async (req, res) => {
  const videoId = String(req.query.id || '').trim();
  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return res.status(400).json({ ok: false, error: 'Geçersiz video ID' });
  }

  try {
    const { url } = await resolveAudioUrl(videoId);
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    };
    if (req.headers.range) {
      headers.Range = req.headers.range;
    }

    const upstream = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
    if (!upstream.ok && upstream.status !== 206) {
      streamCache.delete(videoId);
      return res.status(upstream.status).json({ ok: false, error: 'Akış alınamadı' });
    }

    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/mp4');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    const acceptRanges = upstream.headers.get('accept-ranges') || 'bytes';
    res.setHeader('Accept-Ranges', acceptRanges);
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);

    res.status(upstream.status);
    if (upstream.body) {
      Readable.fromWeb(upstream.body).pipe(res);
    } else {
      res.end();
    }
  } catch (err) {
    if (!res.headersSent) {
      res.status(502).json({ ok: false, error: err?.message || 'Ses akışı hatası' });
    } else {
      res.end();
    }
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Kora Müzik Ses Köprüsü çalışıyor: http://0.0.0.0:${PORT}`);
});

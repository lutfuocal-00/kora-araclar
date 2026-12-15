import express from 'express';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Readable } from 'node:stream';
import fs from 'node:fs';
import { WebSocketServer } from 'ws';

const execFileAsync = promisify(execFile);
const app = express();
const PORT = process.env.PORT || 7860;

const streamCache = new Map();
const CACHE_TTL_MS = 90 * 60 * 1000;

let cachedScClientId = '';
let scClientIdTs = 0;

const COOKIES_PATH = '/tmp/yt_cookies.txt';
if (process.env.YT_COOKIES) {
  fs.writeFileSync(COOKIES_PATH, process.env.YT_COOKIES, 'utf8');
}

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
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

// SoundCloud public client_id otomatik alıcı (12 saat önbellekli)
async function getSoundCloudClientId() {
  if (cachedScClientId && Date.now() - scClientIdTs < 12 * 3600 * 1000) {
    return cachedScClientId;
  }
  try {
    const homeRes = await fetch('https://soundcloud.com', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(5000),
    });
    const html = await homeRes.text();
    const scripts = [...html.matchAll(/https:\/\/a-v2\.sndcdn\.com\/assets\/[^"']+\.js/g)].map((m) => m[0]);
    for (const sUrl of scripts.slice(-5).reverse()) {
      try {
        const jsRes = await fetch(sUrl, { signal: AbortSignal.timeout(4000) });
        const js = await jsRes.text();
        const m = js.match(/client_id\s*:\s*["']([a-zA-Z0-9]{20,40})["']/);
        if (m) {
          cachedScClientId = m[1];
          scClientIdTs = Date.now();
          return cachedScClientId;
        }
      } catch {
        // try next script
      }
    }
  } catch {
    // ignore
  }
  return '';
}

async function searchSoundCloud(query) {
  const clientId = await getSoundCloudClientId();
  if (!clientId) return [];
  const url = `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(query)}&client_id=${clientId}&limit=12`;
  const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) return [];
  const json = await res.json();
  const list = Array.isArray(json?.collection) ? json.collection : [];
  return list
    .filter((t) => t?.id && Array.isArray(t?.media?.transcodings))
    .map((t) => {
      const prog = t.media.transcodings.find((tr) => tr.format?.protocol === 'progressive');
      const hlsMp4 = t.media.transcodings.find(
        (tr) => tr.format?.protocol === 'hls' && tr.format?.mime_type?.includes('mp4')
      );
      const hlsMp3 = t.media.transcodings.find(
        (tr) => tr.format?.protocol === 'hls' && tr.format?.mime_type?.includes('mpeg')
      );
      const chosen = prog || hlsMp4 || hlsMp3;
      return {
        id: `sc:${t.id}`,
        source: 'soundcloud',
        title: t.title || 'Müzik',
        artist: t.user?.username || 'SoundCloud',
        durationSec: Math.round((t.duration || 0) / 1000),
        thumbnail: (t.artwork_url || t.user?.avatar_url || '').replace('-large', '-t500x500'),
        transcodingUrl: chosen?.url || '',
        trackAuth: t.track_authorization || '',
        contentType: prog || !hlsMp4 ? 'audio/mpeg' : 'audio/mp4',
        isHls: !prog && Boolean(hlsMp4 || hlsMp3),
      };
    })
    .filter((t) => t.transcodingUrl);
}

function cleanSearchQuery(q) {
  return String(q || '')
    .replace(/\(official.*?\)/gi, '')
    .replace(/\[official.*?\]/gi, '')
    .replace(/\(audio.*?\)/gi, '')
    .replace(/\(lyrics.*?\)/gi, '')
    .replace(/official\s*(music\s*)?video/gi, '')
    .replace(/\s*-\s*Topic$/gi, '')
    .replace(/[|•]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function resolveSoundCloudStreamByQuery(query) {
  const cleaned = cleanSearchQuery(query);
  if (!cleaned) return null;
  const cacheKey = `scq:${cleaned.toLowerCase()}`;
  const cached = streamCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached;

  const clientId = await getSoundCloudClientId();
  if (!clientId) return null;

  // Tam sorgu bulamazsa ilk 3 kelimeyle (örn. "Müslüm Gürses Affet") tekrar dene
  const queriesToTry = [cleaned];
  const words = cleaned.split(' ').filter((w) => w !== '-');
  if (words.length > 3) {
    queriesToTry.push(words.slice(0, 3).join(' '));
  }

  for (const qTry of queriesToTry) {
    const tracks = await searchSoundCloud(qTry);
    const sorted = [...tracks].sort((a, b) => (b.durationSec >= 45 ? 1 : 0) - (a.durationSec >= 45 ? 1 : 0));
    for (const t of sorted.slice(0, 4)) {
      try {
        const sep = t.transcodingUrl.includes('?') ? '&' : '?';
        const authParam = t.trackAuth ? `&track_authorization=${encodeURIComponent(t.trackAuth)}` : '';
        const r = await fetch(`${t.transcodingUrl}${sep}client_id=${clientId}${authParam}`, {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
          signal: AbortSignal.timeout(4000),
        });
        if (!r.ok) continue;
        const j = await r.json();
        if (j?.url && !j.url.includes('/preview/')) {
          const entry = {
            url: j.url,
            contentType: t.contentType || 'audio/mpeg',
            isHls: Boolean(t.isHls),
            ts: Date.now(),
          };
          streamCache.set(cacheKey, entry);
          return entry;
        }
      } catch {
        // try next
      }
    }
  }
  return null;
}

// Hızlı YouTube InnerTube Player API (Node fetch, Python yok -> ~400ms)
async function resolveYouTubeInnerTube(videoId) {
  const clients = [
    {
      name: 'ANDROID_VR',
      context: {
        client: {
          clientName: 'ANDROID_VR',
          clientVersion: '1.60.19',
          androidSdkVersion: 32,
          userAgent: 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
        },
      },
    },
    {
      name: 'IOS',
      context: {
        client: {
          clientName: 'IOS',
          clientVersion: '19.45.4',
          deviceModel: 'iPhone16,2',
          osVersion: '18.1.0.22B83',
          userAgent: 'com.google.ios.youtube/19.45.4 (iPhone16,2; U; CPU iOS 18_1_0 like Mac OS X;)',
        },
      },
    },
  ];

  for (const c of clients) {
    try {
      const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': c.context.client.userAgent,
        },
        body: JSON.stringify({
          videoId,
          context: c.context,
          contentCheckOk: true,
          racyCheckOk: true,
        }),
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const formats = data?.streamingData?.adaptiveFormats || [];
      const audioFormats = formats
        .filter((f) => f?.mimeType?.startsWith('audio/') && f?.url)
        .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
      const best = audioFormats.find((f) => f.mimeType.includes('mp4')) || audioFormats[0];
      if (best?.url) {
        return { url: best.url, contentType: best.mimeType.split(';')[0] || 'audio/mp4', ts: Date.now() };
      }
    } catch {
      // try next client
    }
  }
  return null;
}

async function resolveAudio(videoId, fallbackQuery = '') {
  const cached = streamCache.get(videoId);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached;
  }

  // Paralel çözümleme: SoundCloud (~0.7s) + InnerTube (~0.5s) aynı anda çalışır
  const [scRes, ytRes] = await Promise.allSettled([
    fallbackQuery ? resolveSoundCloudStreamByQuery(fallbackQuery) : Promise.resolve(null),
    resolveYouTubeInnerTube(videoId),
  ]);

  const sc = scRes.status === 'fulfilled' ? scRes.value : null;
  const ytDirect = ytRes.status === 'fulfilled' ? ytRes.value : null;

  // Render sunucularında YouTube googlevideo genelde 403 döndürdüğü için SoundCloud varsa önceliklendir
  if (sc) {
    streamCache.set(videoId, sc);
    return sc;
  }
  if (ytDirect) {
    streamCache.set(videoId, ytDirect);
    return ytDirect;
  }

  // Yedek: yt-dlp (yalnızca ilk ikisi de boş dönerse)
  try {
    const cookieArgs = fs.existsSync(COOKIES_PATH) ? ['--cookies', COOKIES_PATH] : [];
    const { stdout } = await execFileAsync(
      'yt-dlp',
      ['--no-playlist', '--no-warnings', '--socket-timeout', '5', '-f', 'bestaudio[ext=m4a]/bestaudio', '-g', ...cookieArgs, `https://www.youtube.com/watch?v=${videoId}`],
      { timeout: 6500 }
    );
    const directUrl = stdout.trim().split('\n')[0]?.trim();
    if (directUrl && directUrl.startsWith('http')) {
      const entry = { url: directUrl, contentType: 'audio/mp4', ts: Date.now() };
      streamCache.set(videoId, entry);
      return entry;
    }
  } catch {
    // ignore
  }

  throw new Error('Ses akışı çözülemedi');
}

app.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ ok: false, error: 'Arama sorgusu boş' });
  try {
    const results = await searchSoundCloud(q);
    res.json({ ok: true, results });
  } catch (err) {
    res.status(502).json({ ok: false, error: err?.message || 'Arama başarısız' });
  }
});

async function pipeHlsPlaylist(m3u8Url, req, res) {
  const plRes = await fetch(m3u8Url, { signal: AbortSignal.timeout(8000) });
  if (!plRes.ok) {
    return res.status(plRes.status).json({ ok: false, error: 'HLS listesi alınamadı' });
  }
  const text = await plRes.text();
  const mapMatch = text.match(/#EXT-X-MAP:URI="([^"]+)"/);
  const initUrl = mapMatch ? (mapMatch[1].startsWith('http') ? mapMatch[1] : new URL(mapMatch[1], m3u8Url).toString()) : '';

  const segments = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => (l.startsWith('http') ? l : new URL(l, m3u8Url).toString()));

  if (!segments.length) {
    return res.status(502).json({ ok: false, error: 'HLS parçaları boş' });
  }

  res.setHeader('Content-Type', initUrl ? 'audio/mp4' : 'audio/mpeg');
  res.setHeader('Cache-Control', 'public, max-age=1800');
  res.status(200);
  if (req.method === 'HEAD') return res.end();

  let aborted = false;
  req.on('close', () => {
    aborted = true;
  });

  const orderedUrls = initUrl ? [initUrl, ...segments] : segments;
  for (const segUrl of orderedUrls) {
    if (aborted || res.writableEnded) break;
    try {
      const segRes = await fetch(segUrl, { signal: AbortSignal.timeout(10000) });
      if (!segRes.ok || !segRes.body) continue;
      const buf = Buffer.from(await segRes.arrayBuffer());
      if (aborted || res.writableEnded) break;
      res.write(buf);
    } catch {
      break;
    }
  }
  if (!res.writableEnded) res.end();
}

app.get('/stream', async (req, res) => {
  const videoId = String(req.query.id || '').trim();
  const fallbackQuery = String(req.query.q || '').trim();
  if (!/^[a-zA-Z0-9_-]{4,32}$/.test(videoId)) {
    return res.status(400).json({ ok: false, error: 'Geçersiz parça ID' });
  }

  try {
    let resolved = await resolveAudio(videoId, fallbackQuery);
    if (resolved.isHls) {
      return await pipeHlsPlaylist(resolved.url, req, res);
    }

    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    };
    if (req.headers.range) {
      headers.Range = req.headers.range;
    }

    let upstream = await fetch(resolved.url, {
      method: req.method === 'HEAD' ? 'HEAD' : 'GET',
      headers,
      signal: AbortSignal.timeout(18000),
    });

    // YouTube googlevideo 403 döndürürse otomatik SoundCloud yedeğine düş ve önbelleğe al
    if (!upstream.ok && upstream.status !== 206 && fallbackQuery) {
      streamCache.delete(videoId);
      const scFallback = await resolveSoundCloudStreamByQuery(fallbackQuery);
      if (scFallback) {
        resolved = scFallback;
        streamCache.set(videoId, scFallback);
        if (resolved.isHls) {
          return await pipeHlsPlaylist(resolved.url, req, res);
        }
        upstream = await fetch(resolved.url, {
          method: req.method === 'HEAD' ? 'HEAD' : 'GET',
          headers,
          signal: AbortSignal.timeout(18000),
        });
      }
    }

    if (!upstream.ok && upstream.status !== 206) {
      streamCache.delete(videoId);
      return res.status(upstream.status).json({ ok: false, error: 'Akış alınamadı' });
    }

    res.setHeader('Content-Type', upstream.headers.get('content-type') || resolved.contentType || 'audio/mp4');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);

    res.status(upstream.status);
    if (req.method === 'HEAD' || !upstream.body) {
      return res.end();
    }
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (err) {
    if (!res.headersSent) {
      res.status(502).json({ ok: false, error: err?.message || 'Ses akışı hatası' });
    } else {
      res.end();
    }
  }
});

const server = http.createServer(app);
const dropWss = new WebSocketServer({ server, path: '/drop-ws', maxPayload: 1024 * 1024 });
const dropSockets = new Map();

dropWss.on('connection', (ws, req) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const peerId = String(url.searchParams.get('peerId') || '').trim().slice(0, 40);
  if (!peerId || !/^[a-zA-Z0-9_-]{6,40}$/.test(peerId)) {
    ws.close(1008, 'Invalid peerId');
    return;
  }
  dropSockets.set(peerId, ws);
  ws.isAlive = true;
  ws.activeTarget = '';

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (data, isBinary) => {
    if (!isBinary) {
      let msg;
      try {
        msg = JSON.parse(data.toString('utf8'));
      } catch {
        return;
      }
      if (msg?.type === 'ping') return;
      const to = typeof msg?.toPeerId === 'string' ? msg.toPeerId.trim() : ws.activeTarget;
      if (to) ws.activeTarget = to;
      const targetWs = dropSockets.get(to);
      if (targetWs && targetWs.readyState === 1) {
        targetWs.activeTarget = peerId;
        targetWs.send(JSON.stringify({ ...msg, fromPeerId: peerId }), { binary: false });
      }
    } else if (ws.activeTarget) {
      const targetWs = dropSockets.get(ws.activeTarget);
      if (targetWs && targetWs.readyState === 1) {
        targetWs.send(data, { binary: true });
      }
    }
  });

  ws.on('close', () => {
    if (dropSockets.get(peerId) === ws) {
      dropSockets.delete(peerId);
    }
  });
});

setInterval(() => {
  for (const [pid, ws] of dropSockets.entries()) {
    if (!ws.isAlive) {
      ws.terminate();
      dropSockets.delete(pid);
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 20000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Kora Köprüsü çalışıyor (HTTP + Drop WS): http://0.0.0.0:${PORT}`);
});

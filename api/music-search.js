import { checkRateLimit, getClientIp, hashIp } from './_lib/store.js';

function parseDurationText(text) {
  if (!text || typeof text !== 'string') return 0;
  const parts = text
    .trim()
    .split(':')
    .map((n) => parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 1) return parts[0];
  return 0;
}

async function searchAudius(query) {
  let host = 'https://discoveryprovider.audius.co';
  try {
    const hostsRes = await fetch('https://api.audius.co', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3500),
    });
    if (hostsRes.ok) {
      const hostsJson = await hostsRes.json();
      if (Array.isArray(hostsJson?.data) && hostsJson.data.length > 0) {
        host = hostsJson.data[0].replace(/\/+$/, '');
      }
    }
  } catch {
    // fallback to default discoveryprovider
  }

  const url = `${host}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=KoraSes`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return [];
  const json = await res.json();
  const list = Array.isArray(json?.data) ? json.data : [];
  return list.slice(0, 8).map((item) => ({
    id: `audius:${item.id}`,
    source: 'audius',
    title: item.title || 'Bilinmeyen Parça',
    artist: item.user?.name || item.user?.handle || 'Audius',
    durationSec: Number(item.duration) || 0,
    thumbnail:
      item.artwork?.['480x480'] ||
      item.artwork?.['150x150'] ||
      item.user?.profile_picture?.['150x150'] ||
      '',
    streamUrl: `${host}/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=KoraSes`,
  }));
}

function extractVideoRenderers(obj, out = []) {
  if (!obj || typeof obj !== 'object' || out.length >= 10) return out;
  if (Array.isArray(obj)) {
    for (const item of obj) {
      extractVideoRenderers(item, out);
      if (out.length >= 10) break;
    }
    return out;
  }
  if (obj.videoRenderer && obj.videoRenderer.videoId) {
    out.push(obj.videoRenderer);
    return out;
  }
  for (const key of Object.keys(obj)) {
    extractVideoRenderers(obj[key], out);
    if (out.length >= 10) break;
  }
  return out;
}

async function searchYouTube(query) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAQ%253D%253D`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8',
    },
    signal: AbortSignal.timeout(5500),
  });
  if (!res.ok) return [];
  const html = await res.text();
  const match = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
  if (!match) return [];
  let data;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return [];
  }
  const renderers = extractVideoRenderers(data);
  const results = [];
  const seen = new Set();
  for (const vr of renderers) {
    const vid = vr.videoId;
    if (!vid || seen.has(vid)) continue;
    seen.add(vid);
    const title =
      vr.title?.runs?.map((r) => r.text).join('') ||
      vr.title?.simpleText ||
      'YouTube Video';
    const artist =
      vr.ownerText?.runs?.map((r) => r.text).join('') ||
      vr.longBylineText?.runs?.map((r) => r.text).join('') ||
      'YouTube';
    const durationText = vr.lengthText?.simpleText || '';
    const thumbs = vr.thumbnail?.thumbnails;
    const thumb =
      (Array.isArray(thumbs) && thumbs.length > 0 ? thumbs[thumbs.length - 1].url : '') ||
      `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
    results.push({
      id: `yt:${vid}`,
      source: 'youtube',
      videoId: vid,
      title,
      artist,
      durationSec: parseDurationText(durationText),
      thumbnail: thumb,
      watchUrl: `https://www.youtube.com/watch?v=${vid}`,
    });
    if (results.length >= 8) break;
  }
  return results;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const ipHash = hashIp(getClientIp(req));
  const rl = await checkRateLimit(`music-search:${ipHash}`, 30, 60);
  if (!rl.allowed) {
    return res.status(429).json({ ok: false, error: 'Çok fazla arama isteği. Kısa süre sonra tekrar deneyin.' });
  }

  const q = String(req.query?.q || '').trim();
  const source = String(req.query?.source || 'all').toLowerCase();
  if (q.length < 2 || q.length > 120) {
    return res.status(400).json({ ok: false, error: 'Arama sorgusu 2-120 karakter olmalıdır.' });
  }

  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');

  try {
    const [audiusRes, ytRes] = await Promise.allSettled([
      source === 'youtube' ? Promise.resolve([]) : searchAudius(q),
      source === 'audius' ? Promise.resolve([]) : searchYouTube(q),
    ]);

    const audius = audiusRes.status === 'fulfilled' ? audiusRes.value : [];
    const youtube = ytRes.status === 'fulfilled' ? ytRes.value : [];

    return res.status(200).json({
      ok: true,
      audius,
      youtube,
    });
  } catch {
    return res.status(500).json({ ok: false, error: 'Müzik araması başarısız oldu.' });
  }
}

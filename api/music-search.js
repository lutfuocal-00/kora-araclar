import { checkRateLimit, getClientIp, getSiteConfig, hashIp, trackMusicSearchQuery } from './_lib/store.js';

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

async function searchAudius(query, seedAudiusId = '', isMix = false) {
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

  const mapTracks = (list) =>
    list.slice(0, 14).map((item) => ({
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
      streamUrl: `/api/music-stream?id=${encodeURIComponent(item.id)}`,
    }));

  if (isMix) {
    const endpoints = [];
    if (seedAudiusId) {
      endpoints.push(`${host}/v1/tracks/${encodeURIComponent(seedAudiusId)}/related?limit=12&app_name=KoraSes`);
    }
    if (query) {
      endpoints.push(`${host}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=KoraSes`);
    }
    endpoints.push(`${host}/v1/tracks/trending?limit=12&app_name=KoraSes`);
    const settled = await Promise.allSettled(
      endpoints.map((ep) =>
        fetch(ep, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(5000) }).then((r) =>
          r.ok ? r.json() : null
        )
      )
    );
    const merged = [];
    const seen = new Set();
    for (const r of settled) {
      if (r.status !== 'fulfilled' || !Array.isArray(r.value?.data)) continue;
      for (const item of r.value.data) {
        if (!item?.id || seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
      }
    }
    return mapTracks(merged);
  }

  const url = `${host}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=KoraSes`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return [];
  const json = await res.json();
  const list = Array.isArray(json?.data) ? json.data : [];
  return mapTracks(list.slice(0, 8));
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

function mapVideoRenderers(renderers, limit = 8) {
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
      vr.shortBylineText?.runs?.map((r) => r.text).join('') ||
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
    if (results.length >= limit) break;
  }
  return results;
}

async function searchYouTube(query) {
  // 1. Primary: YouTube InnerTube search API (returns structured JSON without HTML consent walls)
  try {
    const itRes = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8',
        Origin: 'https://www.youtube.com',
        Referer: 'https://www.youtube.com/',
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: '2.20240726.00.00',
            hl: 'tr',
            gl: 'TR',
          },
        },
        query,
        params: 'EgIQAQ%3D%3D',
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (itRes.ok) {
      const data = await itRes.json();
      const mapped = mapVideoRenderers(extractVideoRenderers(data), 8);
      if (mapped.length > 0) return mapped;
    }
  } catch {
    // fall back to HTML search
  }

  // 2. Fallback: YouTube HTML search with consent cookie
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAQ%3D%3D`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8',
      Cookie: 'SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg; CONSENT=YES+',
    },
    signal: AbortSignal.timeout(5500),
  });
  if (!res.ok) return [];
  const html = await res.text();
  const match = html.match(/ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
  if (!match) return [];
  let data;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return [];
  }
  return mapVideoRenderers(extractVideoRenderers(data), 8);
}

function extractMixRenderers(obj, out = []) {
  if (!obj || typeof obj !== 'object' || out.length >= 20) return out;
  if (Array.isArray(obj)) {
    for (const item of obj) {
      extractMixRenderers(item, out);
      if (out.length >= 20) break;
    }
    return out;
  }
  const cand = obj.playlistPanelVideoRenderer || obj.compactVideoRenderer;
  if (cand && cand.videoId) {
    out.push(cand);
    return out;
  }
  for (const key of Object.keys(obj)) {
    extractMixRenderers(obj[key], out);
    if (out.length >= 20) break;
  }
  return out;
}

async function getYouTubeMix(seedVideoId, fallbackQuery = '') {
  if (/^[a-zA-Z0-9_-]{11}$/.test(seedVideoId)) {
    try {
      const url = `https://www.youtube.com/watch?v=${seedVideoId}&list=RD${seedVideoId}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8',
          Cookie: 'SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg; CONSENT=YES+',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const html = await res.text();
        const match = html.match(/ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
        if (match) {
          const data = JSON.parse(match[1]);
          const renderers = extractMixRenderers(data);
          const results = [];
          const seen = new Set([seedVideoId]);
          for (const vr of renderers) {
            const vid = vr.videoId;
            if (!vid || seen.has(vid)) continue;
            seen.add(vid);
            const title =
              vr.title?.runs?.map((r) => r.text).join('') ||
              vr.title?.simpleText ||
              'YouTube Video';
            const artist =
              vr.shortBylineText?.runs?.map((r) => r.text).join('') ||
              vr.longBylineText?.runs?.map((r) => r.text).join('') ||
              'YouTube Mix';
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
            if (results.length >= 16) break;
          }
          if (results.length > 0) return results;
        }
      }
    } catch {
      // fall through to search fallback
    }
  }
  return fallbackQuery ? searchYouTube(`${fallbackQuery} mix`) : [];
}

function parseLrc(lrcText) {
  if (!lrcText || typeof lrcText !== 'string') return [];
  const lines = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)/;
  for (const raw of lrcText.split('\n')) {
    const m = raw.match(regex);
    if (!m) continue;
    const min = parseInt(m[1], 10);
    const sec = parseInt(m[2], 10);
    const msStr = (m[3] || '0').padEnd(3, '0').slice(0, 3);
    const ms = parseInt(msStr, 10);
    const time = min * 60 + sec + ms / 1000;
    const text = m[4].trim();
    if (text) lines.push({ time, text });
  }
  return lines.sort((a, b) => a.time - b.time);
}

function cleanTrackTitle(title) {
  return String(title || '')
    .replace(/\(official.*?\)/gi, '')
    .replace(/\[official.*?\]/gi, '')
    .replace(/\(lyrics.*?\)/gi, '')
    .replace(/\(audio.*?\)/gi, '')
    .replace(/\(hd\)/gi, '')
    .replace(/official\s*(music\s*)?video/gi, '')
    .replace(/\|.*$/g, '')
    .trim();
}

async function handleLyrics(req, res) {
  const rawTitle = cleanTrackTitle(req.query?.title || '');
  const rawArtist = String(req.query?.artist || '').replace(/\s*-\s*Topic$/i, '').trim();
  const duration = Number(req.query?.duration || 0);
  if (!rawTitle) {
    return res.status(400).json({ ok: false, error: 'Şarkı adı gerekli.' });
  }
  try {
    const params = new URLSearchParams({ track_name: rawTitle });
    if (rawArtist) params.set('artist_name', rawArtist);
    if (duration > 10) params.set('duration', String(Math.round(duration)));

    let match = null;
    const exactRes = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      headers: { 'User-Agent': 'KoraAraclar/1.0' },
      signal: AbortSignal.timeout(5000),
    });
    if (exactRes.ok) match = await exactRes.json();

    if (!match || (!match.syncedLyrics && !match.plainLyrics)) {
      const q = `${rawArtist} ${rawTitle}`.trim();
      const searchRes = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, {
        headers: { 'User-Agent': 'KoraAraclar/1.0' },
        signal: AbortSignal.timeout(5000),
      });
      if (searchRes.ok) {
        const list = await searchRes.json();
        if (Array.isArray(list) && list.length > 0) {
          match = list.find((item) => item.syncedLyrics) || list[0];
        }
      }
    }

    if (!match) {
      return res.status(200).json({ ok: true, synced: [], plain: [] });
    }
    const synced = parseLrc(match.syncedLyrics);
    const plain = match.plainLyrics
      ? match.plainLyrics.split('\n').map((l) => l.trim()).filter(Boolean)
      : [];
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).json({ ok: true, synced, plain });
  } catch {
    return res.status(200).json({ ok: true, synced: [], plain: [] });
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  if (String(req.query?.mode || '') === 'lyrics') {
    return handleLyrics(req, res);
  }

  const ipHash = hashIp(getClientIp(req));
  const rl = await checkRateLimit(`music-search:${ipHash}`, 30, 60);
  if (!rl.allowed) {
    return res.status(429).json({ ok: false, error: 'Çok fazla arama isteği. Kısa süre sonra tekrar deneyin.' });
  }

  const q = String(req.query?.q || '').trim();
  const seed = String(req.query?.seed || '').trim();
  const isMix = String(req.query?.mix || '') === '1';
  const source = String(req.query?.source || 'all').toLowerCase();
  if (!seed && (q.length < 2 || q.length > 120)) {
    return res.status(400).json({ ok: false, error: 'Arama sorgusu 2-120 karakter olmalıdır.' });
  }

  try {
    const cfg = await getSiteConfig();
    const vc = cfg?.voiceControls || {};
    if (vc.musicEnabled === false) {
      return res.status(403).json({ ok: false, error: 'Müzik çalar şu anda yönetici tarafından kapatıldı.' });
    }
    const allowAudius = vc.audiusEnabled !== false && source !== 'youtube';
    const allowYoutube = vc.youtubeEnabled !== false && source !== 'audius';
    if (!isMix && q.length >= 2) {
      trackMusicSearchQuery(q).catch(() => {});
    }

    const seedAudiusId = seed.startsWith('audius:') ? seed.slice(7) : '';
    const [audiusRes, ytRes] = await Promise.allSettled([
      !allowAudius ? Promise.resolve([]) : searchAudius(q, seedAudiusId, isMix),
      !allowYoutube
        ? Promise.resolve([])
        : seed && isMix
          ? getYouTubeMix(seed, q)
          : searchYouTube(q),
    ]);

    const audius = audiusRes.status === 'fulfilled' ? audiusRes.value : [];
    const youtube = ytRes.status === 'fulfilled' ? ytRes.value : [];

    // Only CDN-cache responses that actually returned tracks so transient failures aren't cached
    if ((source === 'youtube' && youtube.length > 0) || (source !== 'youtube' && (audius.length > 0 || youtube.length > 0))) {
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
    } else {
      res.setHeader('Cache-Control', 'no-store');
    }

    return res.status(200).json({
      ok: true,
      audius,
      youtube,
    });
  } catch {
    return res.status(500).json({ ok: false, error: 'Müzik araması başarısız oldu.' });
  }
}

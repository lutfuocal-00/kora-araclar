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
    if (text) {
      lines.push({ time, text });
    }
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

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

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
    if (exactRes.ok) {
      match = await exactRes.json();
    }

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
    return res.status(200).json({
      ok: true,
      synced,
      plain,
      trackName: match.trackName || rawTitle,
      artistName: match.artistName || rawArtist,
    });
  } catch {
    return res.status(200).json({ ok: true, synced: [], plain: [] });
  }
}

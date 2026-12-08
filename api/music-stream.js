import { Readable } from 'node:stream';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const audiusId = String(req.query?.id || '').trim();
  if (!/^[a-zA-Z0-9_-]{2,32}$/.test(audiusId)) {
    return res.status(400).json({ ok: false, error: 'Geçersiz parça ID.' });
  }

  let host = 'https://discoveryprovider.audius.co';
  try {
    const hostsRes = await fetch('https://api.audius.co', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3000),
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

  const targetUrl = `${host}/v1/tracks/${encodeURIComponent(audiusId)}/stream?app_name=KoraSes`;
  const headers = {};
  if (req.headers.range) {
    headers.Range = req.headers.range;
  }

  try {
    const upstream = await fetch(targetUrl, {
      headers,
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
    });

    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).json({ ok: false, error: 'Ses akışı alınamadı.' });
    }

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Range');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const ct = upstream.headers.get('content-type') || 'audio/mpeg';
    res.setHeader('Content-Type', ct);
    const acceptRanges = upstream.headers.get('accept-ranges');
    if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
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
  } catch {
    if (!res.headersSent) {
      res.status(502).json({ ok: false, error: 'Ses akışı bağlantısı başarısız.' });
    } else {
      res.end();
    }
  }
}

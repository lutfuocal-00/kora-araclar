import crypto from 'node:crypto';
import { checkRateLimit, getClientIp, getRedisClient, hashIp, readJsonBody, resolveBanForRequest } from './_lib/store.js';

const NOTE_PREFIX = 'kora:secret-note:v1:';
const TTL_SECONDS = 60 * 60; // 1 saat

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const redis = getRedisClient();
  if (!redis) {
    return res.status(503).json({ ok: false, error: 'Depolama servisi hazır değil.' });
  }

  if (req.method === 'POST') {
    try {
      const ipHash = hashIp(getClientIp(req));
      const ban = await resolveBanForRequest(req, res, ipHash);
      if (ban) {
        return res.status(403).json({
          ok: false,
          banned: true,
          error: 'Güvenlik ihlali nedeniyle erişiminiz engellendi. (TCK m.243/244)',
        });
      }
      const rl = await checkRateLimit(`note-create:${ipHash}`, 30, 300);
      if (!rl.allowed) {
        return res.status(429).json({ ok: false, error: 'Çok fazla istek, biraz bekleyin.' });
      }

      const body = await readJsonBody(req, 2 * 1024 * 1024);
      const token = typeof body.token === 'string' ? body.token.trim() : '';
      if (!token || token.length < 20 || token.length > 1_800_000) {
        return res.status(400).json({ ok: false, error: 'Geçersiz veya çok büyük şifreli veri.' });
      }

      const id = crypto.randomBytes(6).toString('base64url');
      await redis.set(`${NOTE_PREFIX}${id}`, token, { ex: TTL_SECONDS });

      return res.status(200).json({ ok: true, id, expiresInHours: 1 });
    } catch {
      return res.status(400).json({ ok: false, error: 'Not kaydedilemedi.' });
    }
  }

  if (req.method === 'GET') {
    try {
      const ipHash = hashIp(getClientIp(req));
      const ban = await resolveBanForRequest(req, res, ipHash);
      if (ban) {
        return res.status(403).json({
          ok: false,
          banned: true,
          error: 'Güvenlik ihlali nedeniyle erişiminiz engellendi. (TCK m.243/244)',
        });
      }
      const rl = await checkRateLimit(`note-read:${ipHash}`, 60, 300);
      if (!rl.allowed) {
        return res.status(429).json({ ok: false, error: 'Çok fazla istek, biraz bekleyin.' });
      }

      const id = typeof req.query?.id === 'string' ? req.query.id.trim() : '';
      if (!id || !/^[A-Za-z0-9_-]{6,20}$/.test(id)) {
        return res.status(400).json({ ok: false, error: 'Geçersiz not kimliği.' });
      }

      const token = await redis.get(`${NOTE_PREFIX}${id}`);
      if (!token || typeof token !== 'string') {
        return res.status(404).json({ ok: false, error: 'Not bulunamadı veya 1 saatlik süresi doldu.' });
      }

      return res.status(200).json({ ok: true, token });
    } catch {
      return res.status(500).json({ ok: false, error: 'Not okunamadı.' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}

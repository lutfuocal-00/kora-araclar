import crypto from 'node:crypto';
import {
  checkRateLimit,
  getClientIp,
  getRedisClient,
  hashIp,
  readJsonBody,
} from './_lib/store.js';

const VAULT_PREFIX = 'kora:vault-share:v1:';
const TTL_SECONDS = 24 * 60 * 60; // 24 saat

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const redis = getRedisClient();
  if (!redis) {
    return res.status(503).json({ ok: false, error: 'Depolama servisi hazır değil.' });
  }

  if (req.method === 'POST') {
    try {
      const ipHash = hashIp(getClientIp(req));
      const rl = await checkRateLimit(`vault-create:${ipHash}`, 20, 300);
      if (!rl.allowed) {
        return res.status(429).json({ ok: false, error: 'Çok fazla istek, biraz bekleyin.' });
      }

      const body = await readJsonBody(req, 3 * 1024 * 1024);
      const payload = typeof body.payload === 'string' ? body.payload.trim() : '';
      if (!payload || payload.length < 40 || payload.length > 2_400_000) {
        return res.status(400).json({
          ok: false,
          error: 'Paket kısa link için çok büyük (maks. ~1.8 MB). Büyük dosyalar için .kora.html indirin.',
        });
      }

      const id = crypto.randomBytes(6).toString('base64url');
      await redis.set(`${VAULT_PREFIX}${id}`, payload, { ex: TTL_SECONDS });

      return res.status(200).json({ ok: true, id, expiresInHours: 24 });
    } catch {
      return res.status(400).json({ ok: false, error: 'Kasa linki oluşturulamadı.' });
    }
  }

  if (req.method === 'GET') {
    try {
      const id = typeof req.query?.id === 'string' ? req.query.id.trim() : '';
      if (!id || !/^[A-Za-z0-9_-]{6,20}$/.test(id)) {
        return res.status(400).json({ ok: false, error: 'Geçersiz kasa kimliği.' });
      }

      const payload = await redis.get(`${VAULT_PREFIX}${id}`);
      if (!payload || typeof payload !== 'string') {
        return res.status(404).json({
          ok: false,
          error: 'Şifreli kasa bulunamadı veya 24 saatlik süresi doldu.',
        });
      }

      return res.status(200).json({ ok: true, payload });
    } catch {
      return res.status(500).json({ ok: false, error: 'Kasa verisi okunamadı.' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}

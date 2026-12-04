import crypto from 'node:crypto';
import {
  analyzeSuspiciousInput,
  autoBanIfEnabled,
  checkRateLimit,
  getActiveBan,
  getAllSuggestions,
  getClientIp,
  hashIp,
  readJsonBody,
  recordSecurityEvent,
  resolveBanForRequest,
  saveAllSuggestions,
  sendAdminPush,
} from './_lib/store.js';

const ALLOWED_CATEGORIES = new Set([
  'Siber Güvenlik',
  'Günlük Araç',
  'Geliştirici',
  'Tasarım',
  'Ağ & Performans',
  'Diğer',
]);

function hasSpamContent(text) {
  const lower = text.toLowerCase();
  return (
    lower.includes('http://') ||
    lower.includes('https://') ||
    lower.includes('<script') ||
    lower.includes('javascript:')
  );
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    try {
      const { items, storageMode } = await getAllSuggestions();
      const approved = items
        .filter((item) => item.approved === true)
        .sort((a, b) => (b.votes - a.votes) || (b.createdAt - a.createdAt));

      return res.status(200).json({ ok: true, items: approved, storageMode });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err?.message || 'Sunucu hatası' });
    }
  }

  if (req.method === 'POST') {
    try {
      const ip = getClientIp(req);
      const ipHash = hashIp(ip);
      const ban = await resolveBanForRequest(req, res, ipHash);
      if (ban) {
        return res.status(403).json({
          ok: false,
          banned: true,
          error: 'Güvenlik ihlali nedeniyle bu işlem engellendi. (5237 sayılı TCK m.243/244)',
        });
      }
      const rl = await checkRateLimit(`suggest:${ipHash}`, 3, 900);
      if (!rl.allowed) {
        return res.status(429).json({
          ok: false,
          error: 'Çok sık öneri gönderdiniz. Lütfen 15 dakika sonra tekrar deneyin.',
        });
      }

      const body = await readJsonBody(req);
      const title = typeof body.title === 'string' ? body.title.trim().replace(/\s+/g, ' ') : '';
      const description = typeof body.description === 'string' ? body.description.trim().replace(/\s+/g, ' ') : '';
      const category = ALLOWED_CATEGORIES.has(body.category) ? body.category : 'Diğer';

      const analysis = analyzeSuspiciousInput(`${title} ${description}`);
      if (analysis.suspicious) {
        await recordSecurityEvent({
          type: 'injection',
          ipHash,
          country: req.headers['x-vercel-ip-country'] || '',
          city: req.headers['x-vercel-ip-city'] || '',
          device: String(req.headers['user-agent'] || '').slice(0, 36),
          category: analysis.category,
          preview: analysis.preview,
          target: 'Öneri Panosu',
        });
        await autoBanIfEnabled({
          ipHash,
          reason: `${analysis.category} (Öneri Panosu)`,
          category: analysis.category,
          target: 'Öneri Panosu',
          device: String(req.headers['user-agent'] || ''),
          country: req.headers['x-vercel-ip-country'] || '',
          city: req.headers['x-vercel-ip-city'] || '',
        });
        return res.status(400).json({ ok: false, error: 'Geçersiz veya zararlı içerik tespit edildi.' });
      }

      if (title.length < 3 || title.length > 80) {
        return res.status(400).json({
          ok: false,
          error: 'Araç başlığı 3 ile 80 karakter arasında olmalıdır.',
        });
      }

      if (description.length > 260) {
        return res.status(400).json({
          ok: false,
          error: 'Açıklama en fazla 260 karakter olabilir.',
        });
      }

      if (hasSpamContent(`${title} ${description}`)) {
        return res.status(400).json({
          ok: false,
          error: 'Öneri metninde bağlantı veya geçersiz ifade kullanılamaz.',
        });
      }

      const { items, storageMode } = await getAllSuggestions();
      const newItem = {
        id: `sug-${crypto.randomUUID().slice(0, 8)}`,
        title,
        description,
        category,
        votes: 0,
        approved: false,
        status: 'pending',
        createdAt: Date.now(),
      };

      await saveAllSuggestions([newItem, ...items].slice(0, 200));

      await sendAdminPush('onNewSuggestion', {
        title: 'Yeni Araç Önerisi (Onay Bekliyor)',
        body: `${title} (${category})`,
        url: '/#admin',
      });

      return res.status(201).json({
        ok: true,
        storageMode,
        message: 'Öneriniz alındı! Yönetici onayından sonra oylama listesinde yayınlanacaktır.',
      });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err?.message || 'Geçersiz istek' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}

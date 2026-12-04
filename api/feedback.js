import crypto from 'node:crypto';
import {
  analyzeSuspiciousInput,
  autoBanIfEnabled,
  checkRateLimit,
  getActiveBan,
  getClientIp,
  getFeedbackItems,
  hashIp,
  readJsonBody,
  recordSecurityEvent,
  resolveBanForRequest,
  saveFeedbackItems,
  sendAdminPush,
} from './_lib/store.js';

const TYPE_LABELS = {
  bug: 'Hata Bildirimi',
  feature: 'Geliştirme İsteği',
  contact: 'İletişim Mesajı',
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const ipHash = hashIp(getClientIp(req));
    const ban = await resolveBanForRequest(req, res, ipHash);
    if (ban) {
      return res.status(403).json({
        ok: false,
        banned: true,
        error: 'Güvenlik ihlali nedeniyle bildirim gönderiminiz engellendi. (TCK m.243/244)',
      });
    }
    const rl = await checkRateLimit(`feedback:${ipHash}`, 4, 900);
    if (!rl.allowed) {
      return res.status(429).json({
        ok: false,
        error: 'Çok sık bildirim gönderdiniz. Lütfen biraz bekleyin.',
      });
    }

    const body = await readJsonBody(req);
    const type = TYPE_LABELS[body.type] ? body.type : 'bug';
    const toolId = typeof body.toolId === 'string' ? body.toolId.trim().slice(0, 40) : 'genel';
    const toolName = typeof body.toolName === 'string' ? body.toolName.trim().slice(0, 80) : 'Genel Site';
    const message = typeof body.message === 'string' ? body.message.trim().replace(/\s+/g, ' ') : '';
    const contact = typeof body.contact === 'string' ? body.contact.trim().slice(0, 100) : '';

    if (message.length < 5 || message.length > 500) {
      return res.status(400).json({
        ok: false,
        error: 'Mesajınız 5 ile 500 karakter arasında olmalıdır.',
      });
    }

    const analysis = analyzeSuspiciousInput(`${message} ${contact}`);
    if (analysis.suspicious) {
      await recordSecurityEvent({
        type: 'injection',
        ipHash,
        country: req.headers['x-vercel-ip-country'] || '',
        city: req.headers['x-vercel-ip-city'] || '',
        device: String(req.headers['user-agent'] || '').slice(0, 36),
        category: analysis.category,
        preview: analysis.preview,
        target: 'Geri Bildirim',
      });
      await autoBanIfEnabled({
        ipHash,
        reason: `${analysis.category} (Geri Bildirim)`,
        category: analysis.category,
        target: 'Geri Bildirim',
        device: String(req.headers['user-agent'] || ''),
        country: req.headers['x-vercel-ip-country'] || '',
        city: req.headers['x-vercel-ip-city'] || '',
      });
      return res.status(400).json({ ok: false, error: 'Geçersiz veya zararlı içerik tespit edildi.' });
    }

    const item = {
      id: `fb-${crypto.randomUUID().slice(0, 8)}`,
      type,
      toolId,
      toolName,
      message,
      contact,
      resolved: false,
      createdAt: Date.now(),
    };

    const prev = await getFeedbackItems();
    await saveFeedbackItems([item, ...prev].slice(0, 200));

    await sendAdminPush('onNewFeedback', {
      title: `Yeni ${TYPE_LABELS[type]}`,
      body: `${toolName}: ${message.slice(0, 90)}`,
      url: '/#admin',
    });

    return res.status(201).json({
      ok: true,
      message: 'Bildiriminiz doğrudan yöneticiye iletildi. Teşekkürler!',
    });
  } catch (err) {
    return res.status(400).json({ ok: false, error: err?.message || 'Geçersiz istek' });
  }
}

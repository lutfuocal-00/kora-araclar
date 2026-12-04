import {
  analyzeSuspiciousInput,
  appendAuditLog,
  autoBanIfEnabled,
  checkRateLimit,
  getAdminFcmTokens,
  getAdminPushSubs,
  getClientIp,
  hashIp,
  readJsonBody,
  recordSecurityEvent,
  resolveBanForRequest,
  saveAdminFcmTokens,
  saveAdminPushSubs,
  sendAdminPush,
  verifyAdminPassword,
} from './_lib/store.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const ipHash = hashIp(getClientIp(req));
  const activeBan = await resolveBanForRequest(req, res, ipHash);
  if (activeBan) {
    return res.status(403).json({
      ok: false,
      banned: true,
      error: 'Güvenlik ihlali nedeniyle erişiminiz engellendi. (5237 sayılı TCK m.243/244)',
    });
  }

  const auth = verifyAdminPassword(req);
  if (auth.notConfigured) {
    return res.status(503).json({ ok: false, error: 'ADMIN_PASSWORD tanımlı değil.' });
  }
  if (!auth.ok) {
    const rl = await checkRateLimit(`admin-fail:${ipHash}`, 5, 900);
    const attemptNum = 5 - rl.remaining;
    const providedPass = typeof req.headers['x-admin-password'] === 'string' ? req.headers['x-admin-password'] : '';
    const analysis = analyzeSuspiciousInput(providedPass, { maskPlain: true });
    await Promise.all([
      appendAuditLog({
        type: 'failed_login',
        detail: rl.allowed
          ? `Hatalı push API şifresi (${attemptNum}/5) — ${analysis.category}`
          : '5 hatalı deneme aşıldı — IP 15 dk kilitlendi',
        ipHash,
      }),
      recordSecurityEvent({
        type: analysis.suspicious ? 'injection' : rl.allowed ? 'auth_fail' : 'lockout',
        ipHash,
        country: req.headers['x-vercel-ip-country'] || '',
        city: req.headers['x-vercel-ip-city'] || '',
        device: String(req.headers['user-agent'] || '').slice(0, 36),
        category: rl.allowed ? analysis.category : 'Kilit Aşımı (5/5)',
        preview: analysis.preview,
        target: '/api/admin-push',
      }),
    ]);
    if (analysis.suspicious) {
      await autoBanIfEnabled({
        ipHash,
        reason: `${analysis.category} (/api/admin-push)`,
        category: analysis.category,
        target: '/api/admin-push',
        device: String(req.headers['user-agent'] || ''),
        country: req.headers['x-vercel-ip-country'] || '',
        city: req.headers['x-vercel-ip-city'] || '',
      });
    } else if (!rl.allowed) {
      await autoBanIfEnabled({
        ipHash,
        reason: 'Çoklu hatalı yönetici şifresi denemesi (5/5)',
        category: 'Kaba Kuvvet (Brute-Force)',
        target: '/api/admin-push',
        device: String(req.headers['user-agent'] || ''),
        country: req.headers['x-vercel-ip-country'] || '',
        city: req.headers['x-vercel-ip-city'] || '',
      });
    }
    if (!rl.allowed) {
      return res.status(429).json({
        ok: false,
        error: 'Çok fazla hatalı deneme. Güvenlik için 15 dakika kilitlendi.',
      });
    }
    return res.status(401).json({ ok: false, error: 'Yetkisiz erişim.' });
  }

  if (req.method === 'GET') {
    const [subs, fcmTokens] = await Promise.all([getAdminPushSubs(), getAdminFcmTokens()]);
    return res.status(200).json({
      ok: true,
      vapidPublicKey: process.env.VAPID_PUBLIC_KEY || '',
      subCount: subs.length,
      fcmCount: fcmTokens.length,
    });
  }

  if (req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const { action, subscription, fcmToken } = body;

      if (action === 'fcm_subscribe') {
        if (typeof fcmToken !== 'string' || fcmToken.trim().length < 20) {
          return res.status(400).json({ ok: false, error: 'Geçersiz FCM token.' });
        }
        const clean = fcmToken.trim();
        const tokens = await getAdminFcmTokens();
        const updated = [clean, ...tokens.filter((t) => t !== clean)].slice(0, 10);
        await saveAdminFcmTokens(updated);
        return res.status(200).json({ ok: true, fcmCount: updated.length });
      }

      if (action === 'fcm_unsubscribe') {
        const tokens = await getAdminFcmTokens();
        const updated =
          typeof fcmToken === 'string' && fcmToken
            ? tokens.filter((t) => t !== fcmToken)
            : [];
        await saveAdminFcmTokens(updated);
        return res.status(200).json({ ok: true, fcmCount: updated.length });
      }

      if (action === 'subscribe') {
        if (!subscription?.endpoint) {
          return res.status(400).json({ ok: false, error: 'Geçersiz abonelik.' });
        }
        const subs = await getAdminPushSubs();
        const filtered = subs.filter((s) => s.endpoint !== subscription.endpoint);
        const updated = [subscription, ...filtered].slice(0, 10);
        await saveAdminPushSubs(updated);
        return res.status(200).json({ ok: true, subCount: updated.length });
      }

      if (action === 'unsubscribe') {
        const subs = await getAdminPushSubs();
        const updated = subscription?.endpoint
          ? subs.filter((s) => s.endpoint !== subscription.endpoint)
          : [];
        await saveAdminPushSubs(updated);
        return res.status(200).json({ ok: true, subCount: updated.length });
      }

      if (action === 'test') {
        const result = await sendAdminPush(null, {
          title: 'Kora Yönetici Test Bildirimi',
          body: 'Telefon bildirimlerin sorunsuz çalışıyor!',
          url: '/#admin',
          force: true,
        });
        return res.status(200).json({ ok: true, ...result });
      }

      return res.status(400).json({ ok: false, error: 'Geçersiz işlem.' });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err?.message || 'Hata' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}

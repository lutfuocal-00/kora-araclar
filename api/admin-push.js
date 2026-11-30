import {
  getAdminFcmTokens,
  getAdminPushSubs,
  readJsonBody,
  saveAdminFcmTokens,
  saveAdminPushSubs,
  sendAdminPush,
  verifyAdminPassword,
} from './_lib/store.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const auth = verifyAdminPassword(req);
  if (auth.notConfigured) {
    return res.status(503).json({ ok: false, error: 'ADMIN_PASSWORD tanımlı değil.' });
  }
  if (!auth.ok) {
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

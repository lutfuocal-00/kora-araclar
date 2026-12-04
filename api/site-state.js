import {
  VALID_TOOL_IDS,
  analyzeSuspiciousInput,
  checkRateLimit,
  getActiveBan,
  getClientIp,
  getSiteConfig,
  hashIp,
  incrementToolStat,
  readJsonBody,
  recordActiveVisitor,
  recordDailyVisit,
  recordSearchQuery,
  recordSecurityEvent,
  resolveBanForRequest,
  sendAdminPush,
} from './_lib/store.js';

const TOOL_NAMES = {
  cyberchef: 'Siber Şef',
  hashjwt: 'Hash & JWT',
  phishing: 'URL İnceleyici',
  exif: 'EXIF Silici',
  stego: 'Steganografi',
  pdf: 'PDF Aracı',
  secretnote: 'Şifreli Not',
  password: 'Parola & Sızıntı',
  vault: 'Dosya Kasası',
  currency: 'Döviz & Altın',
  qr: 'QR Kod',
  image: 'Görsel Sıkıştırıcı',
  color: 'Renk & Kontrast',
  speedtest: 'Hız Testi',
  drop: 'Kora Drop (P2P)',
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    try {
      const ipHash = hashIp(getClientIp(req));
      const [config, ban] = await Promise.all([getSiteConfig(), resolveBanForRequest(req, res, ipHash)]);
      const { adminNotifications: _adminOnly, ...publicConfig } = config || {};
      return res.status(200).json({
        ok: true,
        config: publicConfig,
        banned: ban ? { scope: ban.scope, reason: ban.reason, expiresAt: ban.expiresAt } : null,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err?.message || 'Sunucu hatası' });
    }
  }

  if (req.method === 'POST') {
    try {
      const ipHash = hashIp(getClientIp(req));
      const ban = await resolveBanForRequest(req, res, ipHash);
      if (ban) {
        return res.status(403).json({
          ok: false,
          banned: true,
          scope: ban.scope,
          error: 'Güvenlik ihlali nedeniyle erişiminiz engellendi. (TCK m.243/244)',
        });
      }
      const rl = await checkRateLimit(`track:${ipHash}`, 60, 300);
      if (!rl.allowed) {
        return res.status(200).json({ ok: true, throttled: true });
      }

      const body = await readJsonBody(req);
      const toolId = typeof body.toolId === 'string' ? body.toolId.trim() : '';
      const isVisit = body.type === 'visit' || body.isVisit === true;
      const isHeartbeat = body.type === 'heartbeat';
      const isSearch = body.type === 'search';

      if (isSearch) {
        const analysis = analyzeSuspiciousInput(body.query);
        if (analysis.suspicious) {
          await recordSecurityEvent({
            type: 'injection',
            ipHash,
            country: req.headers['x-vercel-ip-country'] || '',
            city: req.headers['x-vercel-ip-city'] || '',
            device: String(req.headers['user-agent'] || '').slice(0, 36),
            category: analysis.category,
            preview: analysis.preview,
            target: 'Site İçi Arama',
          });
          return res.status(400).json({ ok: false, error: 'Geçersiz arama ifadesi.' });
        }
        await recordSearchQuery(body.query);
        await recordActiveVisitor(ipHash);
        return res.status(200).json({ ok: true });
      }

      if (isHeartbeat) {
        await recordActiveVisitor(ipHash);
        return res.status(200).json({ ok: true });
      }

      if (isVisit) {
        const city = req.headers['x-vercel-ip-city'] || '';
        const country = req.headers['x-vercel-ip-country'] || '';
        const deviceType = body.deviceType === 'mobile' ? 'mobile' : 'desktop';
        const isPwa = Boolean(body.isPwa);
        await Promise.all([
          recordDailyVisit(ipHash, { city, country, deviceType, isPwa }),
          recordActiveVisitor(ipHash),
        ]);
        if (!toolId) {
          return res.status(200).json({ ok: true });
        }
      }

      if (!VALID_TOOL_IDS.has(toolId)) {
        return res.status(400).json({ ok: false, error: 'Geçersiz araç kimliği.' });
      }

      await recordActiveVisitor(ipHash);

      const nextCount = await incrementToolStat(toolId);
      const cfg = await getSiteConfig();
      const step = Math.max(1, Number(cfg.adminNotifications?.milestoneStep) || 10);
      if (nextCount > 0 && (nextCount === 1 || nextCount % step === 0)) {
        await sendAdminPush('onVisitorMilestone', {
          title: 'Ziyaretçi / Araç Aktivitesi',
          body: `${TOOL_NAMES[toolId] || toolId} aracı ${nextCount}. kez görüntülendi!`,
          url: '/#admin',
        });
      }
      return res.status(200).json({ ok: true });
    } catch {
      return res.status(400).json({ ok: false, error: 'Geçersiz istek' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}

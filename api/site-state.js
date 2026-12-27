import {
  VALID_TOOL_IDS,
  analyzeSuspiciousInput,
  autoBanIfEnabled,
  checkRateLimit,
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
  submitBanAppeal,
} from './_lib/store.js';
import { handleAccountRequest } from './_lib/accounts.js';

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
    if (String(req.query?.scope || '') === 'account') {
      return handleAccountRequest(req, res);
    }
    if (String(req.query?.scope || '') === 'rdap') {
      const domain = String(req.query?.domain || '').trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9.-]{1,251}[a-z0-9]$/.test(domain) || domain.includes('..') || !domain.includes('.')) {
        return res.status(400).json({ ok: false, error: 'Geçersiz domain' });
      }
      try {
        const rdapRes = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
          headers: {
            Accept: 'application/rdap+json, application/json',
            'User-Agent': 'KoraAraclar/1.0 (+https://kora-araclar.vercel.app)',
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(8000),
        });
        if (!rdapRes.ok) {
          return res.status(200).json({ ok: false, status: rdapRes.status });
        }
        const data = await rdapRes.json();
        return res.status(200).json({ ok: true, data });
      } catch (err) {
        return res.status(200).json({ ok: false, error: err?.message || 'RDAP fetch failed' });
      }
    }
    try {
      const ipHash = hashIp(getClientIp(req));
      const [config, ban] = await Promise.all([getSiteConfig(), resolveBanForRequest(req, res, ipHash)]);
      const { adminNotifications: _adminOnly, security: _secOnly, ...publicConfig } = config || {};
      return res.status(200).json({
        ok: true,
        config: publicConfig,
        banned: ban
          ? {
              scope: ban.scope,
              reason: ban.reason,
              category: ban.category || '',
              target: ban.target || '',
              expiresAt: ban.expiresAt,
              adminMessage: ban.adminMessage || '',
              adminMessageAt: ban.adminMessageAt || null,
              appealMessage: ban.appealMessage || '',
              appealAt: ban.appealAt || null,
            }
          : null,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err?.message || 'Sunucu hatası' });
    }
  }

  if (req.method === 'POST') {
    try {
      const ipHash = hashIp(getClientIp(req));
      const ban = await resolveBanForRequest(req, res, ipHash);
      const body = await readJsonBody(req);

      if (body?.scope === 'account') {
        return handleAccountRequest(req, res, body);
      }

      if (body.type === 'ban_appeal') {
        if (!ban || !ban.adminMessage) {
          return res.status(403).json({
            ok: false,
            error: 'Savunma göndermek için yönetici mesajı bulunmalıdır.',
          });
        }
        const appealRl = await checkRateLimit(`appeal:${ban.ipHash}`, 2, 900);
        if (!appealRl.allowed) {
          return res.status(429).json({
            ok: false,
            error: 'Çok sık savunma gönderdiniz. Lütfen daha sonra tekrar deneyin.',
          });
        }
        const message = typeof body.message === 'string' ? body.message.trim().replace(/\s+/g, ' ') : '';
        if (message.length < 3 || message.length > 400) {
          return res.status(400).json({
            ok: false,
            error: 'Savunma metni 3 ile 400 karakter arasında olmalıdır.',
          });
        }
        const analysis = analyzeSuspiciousInput(message);
        if (analysis.suspicious) {
          return res.status(400).json({ ok: false, error: 'Geçersiz içerik tespit edildi.' });
        }
        const updatedBan = await submitBanAppeal(ban.ipHash, message);
        await sendAdminPush('onAdminLogin', {
          title: '📩 Ban Savunması Geldi',
          body: `${ban.ipHash.slice(0, 8)}: ${message.slice(0, 80)}`,
          url: '/admin.html',
        });
        return res.status(200).json({
          ok: true,
          banned: updatedBan
            ? {
                scope: updatedBan.scope,
                reason: updatedBan.reason,
                category: updatedBan.category || '',
                target: updatedBan.target || '',
                expiresAt: updatedBan.expiresAt,
                adminMessage: updatedBan.adminMessage || '',
                adminMessageAt: updatedBan.adminMessageAt || null,
                appealMessage: updatedBan.appealMessage || '',
                appealAt: updatedBan.appealAt || null,
              }
            : null,
        });
      }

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
          await autoBanIfEnabled({
            ipHash,
            reason: `${analysis.category} (Site İçi Arama)`,
            category: analysis.category,
            target: 'Site İçi Arama',
            device: String(req.headers['user-agent'] || ''),
            country: req.headers['x-vercel-ip-country'] || '',
            city: req.headers['x-vercel-ip-city'] || '',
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

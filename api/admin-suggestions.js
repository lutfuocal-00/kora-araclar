import crypto from 'node:crypto';
import {
  analyzeSuspiciousInput,
  appendAuditLog,
  autoBanIfEnabled,
  banIpHash,
  checkRateLimit,
  clearAuditLogs,
  clearSecurityEvents,
  getActiveBan,
  getAllSuggestions,
  getAuditLogs,
  getClientIp,
  getDropStats,
  getFeedbackItems,
  getMusicAndSoundboardStats,
  getRedisClient,
  getSecurityEvents,
  getSiteConfig,
  getToolStats,
  getTopSearchQueries,
  getVisitorStats,
  hashIp,
  listActiveBans,
  readJsonBody,
  recordSecurityEvent,
  resolveBanForRequest,
  saveAllSuggestions,
  saveFeedbackItems,
  saveSiteConfig,
  sendAdminPush,
  setBanAdminMessage,
  unbanIpHash,
  updateBanDuration,
  updateBanScope,
  verifyAdminPassword,
} from './_lib/store.js';
import { adminDeleteUser, adminListUsers, adminUpdateUser } from './_lib/accounts.js';

async function listActiveVoiceRooms() {
  const redis = getRedisClient();
  if (!redis) return [];
  const keys = await redis.keys('kora:voice:room:*');
  if (!Array.isArray(keys) || keys.length === 0) return [];
  const now = Date.now();
  const rooms = await Promise.all(
    keys.slice(0, 60).map(async (k) => {
      const roomCode = k.replace('kora:voice:room:', '');
      const [rawPeers, lock] = await Promise.all([
        redis.get(k),
        redis.get(`kora:voice:lock:${roomCode}`),
      ]);
      const peers = Array.isArray(rawPeers)
        ? rawPeers.filter((p) => p && now - Number(p.seenAt || 0) < 45_000)
        : [];
      if (peers.length === 0) return null;
      return {
        roomCode,
        peerCount: peers.length,
        maxPeers: 8,
        locked: Boolean(lock?.locked),
        hasPasscode: Boolean(lock?.passcodeHash),
        hasScreenShare: peers.some((p) => Boolean(p.screenSharing)),
        peers: peers.map((p) => ({
          peerId: p.peerId,
          name: p.name || 'Misafir',
          isHost: lock?.hostPeerId ? lock.hostPeerId === p.peerId : false,
          screenSharing: Boolean(p.screenSharing),
        })),
      };
    })
  );
  return rooms.filter(Boolean).sort((a, b) => b.peerCount - a.peerCount);
}

async function listActiveDropRooms() {
  const redis = getRedisClient();
  if (!redis) return { rooms: [], nearbySessions: 0 };
  const [roomKeys, netKeys] = await Promise.all([
    redis.keys('kora:drop:room:*'),
    redis.keys('kora:drop:net:*'),
  ]);
  const now = Date.now();
  const rooms = (
    await Promise.all(
      (roomKeys || []).slice(0, 50).map(async (k) => {
        const roomCode = k.replace('kora:drop:room:', '');
        const [rawPeers, lock] = await Promise.all([
          redis.get(k),
          redis.get(`kora:drop:lock:${roomCode}`),
        ]);
        const peers = Array.isArray(rawPeers)
          ? rawPeers.filter((p) => p && p.peerId && now - Number(p.seenAt || 0) < 35_000)
          : [];
        if (peers.length === 0) return null;
        return { roomCode, peerCount: peers.length, locked: Boolean(lock?.locked) };
      })
    )
  ).filter(Boolean);
  let nearbySessions = 0;
  for (const nk of (netKeys || []).slice(0, 50)) {
    const raw = await redis.get(nk);
    const active = Array.isArray(raw)
      ? raw.filter((p) => p && p.peerId && now - Number(p.seenAt || 0) < 35_000)
      : [];
    if (active.length > 0) nearbySessions += 1;
  }
  return { rooms, nearbySessions };
}

async function pushVoiceInboxAdmin(peerId, msg) {
  const redis = getRedisClient();
  if (!redis || !peerId) return;
  const inboxKey = `kora:voice:inbox:v2:${peerId}`;
  const p = redis.pipeline();
  p.rpush(inboxKey, JSON.stringify(msg));
  p.ltrim(inboxKey, -80, -1);
  p.expire(inboxKey, 45);
  await p.exec();
}

const ALLOWED_STATUSES = new Set([
  'pending',
  'incelemede',
  'planlandi',
  'yapiliyor',
  'yayinda',
]);

const ALLOWED_CATEGORIES = new Set([
  'Siber Güvenlik',
  'Günlük Araç',
  'Geliştirici',
  'Tasarım',
  'Ağ & Performans',
  'Diğer',
]);

function getDeviceHint(req) {
  const ua = String(req.headers['user-agent'] || '');
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Macintosh|Mac OS/i.test(ua)) return 'Mac';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Bilinmeyen Cihaz';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const ipHash = hashIp(getClientIp(req));
  const deviceHint = getDeviceHint(req);
  const activeBan = await resolveBanForRequest(req, res, ipHash);
  if (activeBan) {
    return res.status(403).json({
      ok: false,
      banned: true,
      scope: activeBan.scope,
      reason: activeBan.reason,
      expiresAt: activeBan.expiresAt,
      error:
        'Güvenlik ihlali nedeniyle erişiminiz engellendi. Yetkisiz erişim denemeleri 5237 sayılı TCK m.243/244 kapsamında kayıt altına alınmaktadır.',
    });
  }

  const auth = verifyAdminPassword(req);
  if (auth.notConfigured) {
    return res.status(503).json({
      ok: false,
      error: 'ADMIN_PASSWORD ortam değişkeni Vercel üzerinde henüz tanımlanmamış.',
    });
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
          ? `Hatalı yönetici şifresi denemesi (${attemptNum}/5) — ${analysis.category}`
          : '5 hatalı deneme aşıldı — IP 15 dk kilitlendi',
        ipHash,
      }),
      recordSecurityEvent({
        type: analysis.suspicious ? 'injection' : rl.allowed ? 'auth_fail' : 'lockout',
        ipHash,
        country: req.headers['x-vercel-ip-country'] || '',
        city: req.headers['x-vercel-ip-city'] || '',
        device: deviceHint,
        category: rl.allowed ? analysis.category : 'Kilit Aşımı (5/5)',
        preview: analysis.preview,
        target: '/admin',
      }),
    ]);
    if (rl.allowed) {
      await sendAdminPush('onAdminLogin', {
        title: `⚠️ Hatalı Admin Şifresi (${attemptNum}/5)`,
        body: `${deviceHint} cihazından yanlış şifre denendi (${ipHash.slice(0, 8)}).`,
        url: '/admin.html',
      });
    } else {
      const lockNotice = await checkRateLimit(`push-lock:${ipHash}`, 1, 900);
      if (lockNotice.allowed) {
        await sendAdminPush('onAdminLogin', {
          title: '🔒 Admin Girişi 15 Dk Kilitlendi',
          body: `${deviceHint} cihazı 5 hatalı deneme sınırını aştı (${ipHash.slice(0, 8)}).`,
          url: '/admin.html',
        });
      }
    }
    if (analysis.suspicious) {
      await autoBanIfEnabled({
        ipHash,
        reason: `${analysis.category} (/admin)`,
        category: analysis.category,
        target: '/admin',
        device: deviceHint,
        country: req.headers['x-vercel-ip-country'] || '',
        city: req.headers['x-vercel-ip-city'] || '',
      });
    } else if (!rl.allowed) {
      await autoBanIfEnabled({
        ipHash,
        reason: 'Çoklu hatalı yönetici şifresi denemesi (5/5)',
        category: 'Kaba Kuvvet (Brute-Force)',
        target: '/admin',
        device: deviceHint,
        country: req.headers['x-vercel-ip-country'] || '',
        city: req.headers['x-vercel-ip-city'] || '',
      });
    }
    if (!rl.allowed) {
      return res.status(429).json({
        ok: false,
        error: 'Çok fazla hatalı şifre denemesi. Güvenlik için 15 dakika kilitlendi.',
      });
    }
    return res.status(401).json({ ok: false, error: 'Yönetici şifresi hatalı.' });
  }

  if (req.method === 'GET') {
    try {
      const isManualLogin = req.headers['x-admin-login'] === '1';
      const isSavedSessionOrRefresh =
        req.headers['x-admin-session'] === '1' || req.headers['x-admin-refresh'] === '1';
      if (isManualLogin || !isSavedSessionOrRefresh) {
        await appendAuditLog({
          type: 'admin_login',
          detail: `Yönetici paneline giriş yapıldı (${deviceHint})`,
          ipHash,
        });
        await sendAdminPush('onAdminLogin', {
          title: '🔐 Admin Paneline Giriş Yapıldı',
          body: `${deviceHint} cihazından yönetim paneli açıldı (${ipHash.slice(0, 8)}).`,
          url: '/admin.html',
        });
      }
      const [
        { items, storageMode },
        config,
        stats,
        visitorStats,
        searchQueries,
        auditLogs,
        feedbackItems,
        securityEvents,
        bans,
        accounts,
        voiceRooms,
        dropOverview,
        dropStats,
        musicStats,
      ] = await Promise.all([
        getAllSuggestions(),
        getSiteConfig(),
        getToolStats(),
        getVisitorStats(7),
        getTopSearchQueries(12),
        getAuditLogs(),
        getFeedbackItems(),
        getSecurityEvents(),
        listActiveBans(),
        adminListUsers(),
        listActiveVoiceRooms(),
        listActiveDropRooms(),
        getDropStats(),
        getMusicAndSoundboardStats(),
      ]);

      const sorted = [...items].sort((a, b) => {
        if (a.approved !== b.approved) return a.approved ? 1 : -1;
        return (b.votes - a.votes) || (b.createdAt - a.createdAt);
      });

      return res.status(200).json({
        ok: true,
        items: sorted,
        storageMode,
        config,
        stats,
        visitorStats,
        searchQueries,
        auditLogs,
        feedbackItems,
        securityEvents,
        bans,
        accounts,
        voiceRooms,
        dropOverview,
        dropStats,
        musicStats,
        currentIpHash: ipHash,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err?.message || 'Sunucu hatası' });
    }
  }

  if (req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const { action } = body;

      if (action === 'update_config') {
        const saved = await saveSiteConfig({
          announcement: body.announcement,
          specialTheme: body.specialTheme,
          snowEnabled: body.snowEnabled,
          snowmanEnabled: body.snowmanEnabled,
          toolOrder: body.toolOrder,
          toolControls: body.toolControls,
          adminNotifications: body.adminNotifications,
          security: body.security || body.config?.security,
          voiceControls: body.voiceControls,
          socialLimits: body.socialLimits,
          customBadges: body.customBadges,
        });
        const auditLogs = await appendAuditLog({
          type: 'config',
          detail: 'Site, duyuru veya bildirim ayarları güncellendi',
          ipHash,
        });
        return res.status(200).json({ ok: true, config: saved, auditLogs });
      }

      if (action === 'admin_user_action') {
        const targetNorm = String(body.norm || '').trim().toLowerCase();
        const subAction = String(body.subAction || '');
        if (!targetNorm || !subAction) {
          return res.status(400).json({ ok: false, error: 'Kullanıcı ve işlem gerekli.' });
        }
        const result =
          subAction === 'delete'
            ? await adminDeleteUser(targetNorm)
            : await adminUpdateUser(targetNorm, subAction, body);
        if (!result.ok) {
          return res.status(400).json(result);
        }
        const auditLogs = await appendAuditLog({
          type: 'account_admin',
          detail: `Hesap işlemi (${subAction}): ${targetNorm}`,
          ipHash,
        });
        const accounts = await adminListUsers();
        return res.status(200).json({ ok: true, ...result, accounts, auditLogs });
      }

      if (action === 'voice_close_room') {
        const roomCode = String(body.roomCode || '').trim().toUpperCase();
        const redis = getRedisClient();
        if (!redis || !roomCode) {
          return res.status(400).json({ ok: false, error: 'Geçersiz oda kodu.' });
        }
        const rawPeers = await redis.get(`kora:voice:room:${roomCode}`);
        const peers = Array.isArray(rawPeers) ? rawPeers : [];
        await Promise.all([
          ...peers.map((p) =>
            pushVoiceInboxAdmin(p?.peerId, {
              signalType: 'admin-kick',
              reason: 'Oda yönetici tarafından kapatıldı.',
            })
          ),
          redis.del(`kora:voice:room:${roomCode}`),
          redis.del(`kora:voice:lock:${roomCode}`),
        ]);
        const auditLogs = await appendAuditLog({
          type: 'voice_admin',
          detail: `Ses odası kapatıldı: ${roomCode}`,
          ipHash,
        });
        const voiceRooms = await listActiveVoiceRooms();
        return res.status(200).json({ ok: true, voiceRooms, auditLogs });
      }

      if (action === 'voice_kick_peer') {
        const roomCode = String(body.roomCode || '').trim().toUpperCase();
        const peerId = String(body.peerId || '').trim();
        const redis = getRedisClient();
        if (!redis || !roomCode || !peerId) {
          return res.status(400).json({ ok: false, error: 'Oda ve katılımcı gerekli.' });
        }
        const key = `kora:voice:room:${roomCode}`;
        const rawPeers = await redis.get(key);
        const peers = Array.isArray(rawPeers) ? rawPeers : [];
        const nextPeers = peers.filter((p) => p && p.peerId !== peerId);
        await Promise.all([
          pushVoiceInboxAdmin(peerId, {
            signalType: 'admin-kick',
            reason: 'Yönetici tarafından odadan çıkarıldınız.',
          }),
          nextPeers.length > 0 ? redis.set(key, nextPeers, { ex: 120 }) : redis.del(key),
        ]);
        const auditLogs = await appendAuditLog({
          type: 'voice_admin',
          detail: `Odadan çıkarıldı (${roomCode}): ${peerId}`,
          ipHash,
        });
        const voiceRooms = await listActiveVoiceRooms();
        return res.status(200).json({ ok: true, voiceRooms, auditLogs });
      }

      if (action === 'voice_broadcast') {
        const text = String(body.text || '').trim().slice(0, 240);
        if (!text) {
          return res.status(400).json({ ok: false, error: 'Duyuru metni boş olamaz.' });
        }
        const rooms = await listActiveVoiceRooms();
        let delivered = 0;
        for (const r of rooms) {
          for (const p of r.peers) {
            await pushVoiceInboxAdmin(p.peerId, {
              signalType: 'admin-announcement',
              text,
              ts: Date.now(),
            });
            delivered += 1;
          }
        }
        const auditLogs = await appendAuditLog({
          type: 'voice_admin',
          detail: `Tüm ses odalarına duyuru gönderildi (${rooms.length} oda, ${delivered} kişi)`,
          ipHash,
        });
        return res.status(200).json({ ok: true, delivered, roomCount: rooms.length, auditLogs });
      }

      if (action === 'send_daily_summary') {
        const [vStats, tStats] = await Promise.all([getVisitorStats(7), getToolStats()]);
        const TOOL_LABELS = {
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
        };
        let topId = '';
        let topCount = 0;
        for (const [id, count] of Object.entries(tStats || {})) {
          if ((Number(count) || 0) > topCount) {
            topId = id;
            topCount = Number(count) || 0;
          }
        }
        const topPart =
          topId && topCount > 0
            ? ` En popüler araç: ${TOOL_LABELS[topId] || topId} (${topCount} açılma).`
            : '';
        const pushRes = await sendAdminPush(null, {
          title: 'Günlük Kora Özeti',
          body: `Bugün ${vStats.todayUnique} tekil ziyaretçi (${vStats.todayVisits} giriş).${topPart}`,
          url: '/admin.html',
          force: true,
        });
        return res.status(200).json({ ok: true, sent: pushRes?.sent || 0 });
      }

      if (action === 'toggle_feedback') {
        const prev = await getFeedbackItems();
        const updated = prev.map((f) =>
          f.id === body.id ? { ...f, resolved: !f.resolved } : f
        );
        await saveFeedbackItems(updated);
        return res.status(200).json({ ok: true, feedbackItems: updated });
      }

      if (action === 'delete_feedback') {
        const prev = await getFeedbackItems();
        const updated = prev.filter((f) => f.id !== body.id);
        await saveFeedbackItems(updated);
        return res.status(200).json({ ok: true, feedbackItems: updated });
      }

      if (action === 'clear_audit') {
        const auditLogs = await clearAuditLogs();
        return res.status(200).json({ ok: true, auditLogs });
      }

      if (action === 'bulk_delete_pending') {
        const { items } = await getAllSuggestions();
        const removedCount = items.filter((i) => !i.approved).length;
        const updated = items.filter((i) => i.approved);
        await saveAllSuggestions(updated);
        const auditLogs = await appendAuditLog({
          type: 'moderation',
          detail: `Onay bekleyen ${removedCount} öneri toplu silindi`,
          ipHash,
        });
        return res.status(200).json({ ok: true, items: updated, auditLogs });
      }

      if (action === 'create') {
        const title = typeof body.title === 'string' ? body.title.trim().slice(0, 80) : '';
        const description = typeof body.description === 'string' ? body.description.trim().slice(0, 260) : '';
        const category = ALLOWED_CATEGORIES.has(body.category) ? body.category : 'Diğer';
        const status = ALLOWED_STATUSES.has(body.status) && body.status !== 'pending' ? body.status : 'incelemede';
        const adminNote = typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 180) : '';

        if (title.length < 3) {
          return res.status(400).json({ ok: false, error: 'Başlık en az 3 karakter olmalı.' });
        }

        const { items } = await getAllSuggestions();
        const newItem = {
          id: `sug-${crypto.randomUUID().slice(0, 8)}`,
          title,
          description,
          category,
          adminNote,
          votes: 0,
          approved: true,
          status,
          createdAt: Date.now(),
        };
        const updated = [newItem, ...items].slice(0, 200);
        await saveAllSuggestions(updated);
        const auditLogs = await appendAuditLog({
          type: 'moderation',
          detail: `Yeni öneri doğrudan eklendi: ${title}`,
          ipHash,
        });
        return res.status(200).json({ ok: true, items: updated, auditLogs });
      }

      if (action === 'ban_ip') {
        const targetHash = typeof body.ipHash === 'string' ? body.ipHash.trim() : '';
        if (!targetHash) {
          return res.status(400).json({ ok: false, error: 'Geçersiz IP özeti.' });
        }
        if (targetHash === ipHash) {
          return res.status(400).json({ ok: false, error: 'Kendi mevcut oturumunu banlayamazsın.' });
        }
        const scope = body.scope === 'full' ? 'full' : 'api';
        const durationMinutes = Number(body.durationMinutes);
        const bans = await banIpHash({
          ipHash: targetHash,
          scope,
          durationMinutes: Number.isFinite(durationMinutes) ? durationMinutes : 1440,
          reason: body.reason || 'Şüpheli / yetkisiz erişim denemesi',
          device: typeof body.device === 'string' ? body.device : '',
          country: typeof body.country === 'string' ? body.country : '',
          city: typeof body.city === 'string' ? body.city : '',
        });
        const auditLogs = await appendAuditLog({
          type: 'security',
          detail: `${targetHash.slice(0, 8)} banlandı (${scope === 'full' ? 'Tam Engel' : 'Admin/API'})`,
          ipHash,
        });
        return res.status(200).json({ ok: true, bans, auditLogs });
      }

      if (action === 'unban_ip') {
        const targetHash = typeof body.ipHash === 'string' ? body.ipHash.trim() : '';
        const bans = await unbanIpHash(targetHash);
        const auditLogs = await appendAuditLog({
          type: 'security',
          detail: `${targetHash.slice(0, 8)} banı kaldırıldı`,
          ipHash,
        });
        return res.status(200).json({ ok: true, bans, auditLogs });
      }

      if (action === 'update_ban_scope') {
        const targetHash = typeof body.ipHash === 'string' ? body.ipHash.trim() : '';
        const nextScope = body.scope === 'full' ? 'full' : 'api';
        const bans = await updateBanScope(targetHash, nextScope);
        const auditLogs = await appendAuditLog({
          type: 'security',
          detail: `${targetHash.slice(0, 8)} kısıtlama yetkisi değişti (${nextScope === 'full' ? 'Tam Engel' : 'Yarım Yetki'})`,
          ipHash,
        });
        return res.status(200).json({ ok: true, bans, auditLogs });
      }

      if (action === 'update_ban_duration') {
        const targetHash = typeof body.ipHash === 'string' ? body.ipHash.trim() : '';
        const deltaMinutes =
          body.deltaMinutes !== undefined && body.deltaMinutes !== null
            ? Number(body.deltaMinutes)
            : null;
        const durationMinutes =
          body.durationMinutes !== undefined && body.durationMinutes !== null
            ? Number(body.durationMinutes)
            : null;
        const permanent = Boolean(body.permanent);
        const bans = await updateBanDuration(targetHash, {
          deltaMinutes: Number.isFinite(deltaMinutes) ? deltaMinutes : null,
          durationMinutes: Number.isFinite(durationMinutes) ? durationMinutes : null,
          permanent,
        });
        const label = permanent
          ? 'Kalıcı'
          : deltaMinutes !== null && Number.isFinite(deltaMinutes)
            ? `${deltaMinutes > 0 ? '+' : ''}${deltaMinutes} dk`
            : `${durationMinutes} dk`;
        const auditLogs = await appendAuditLog({
          type: 'security',
          detail: `${targetHash.slice(0, 8)} ban süresi güncellendi (${label})`,
          ipHash,
        });
        return res.status(200).json({ ok: true, bans, auditLogs });
      }

      if (action === 'set_ban_message') {
        const targetHash = typeof body.ipHash === 'string' ? body.ipHash.trim() : '';
        const message = typeof body.message === 'string' ? body.message : '';
        const bans = await setBanAdminMessage(targetHash, message);
        const auditLogs = await appendAuditLog({
          type: 'security',
          detail: `${targetHash.slice(0, 8)} için yönetici mesajı ${message.trim() ? 'gönderildi' : 'temizlendi'}`,
          ipHash,
        });
        return res.status(200).json({ ok: true, bans, auditLogs });
      }

      if (action === 'clear_security_events') {
        const securityEvents = await clearSecurityEvents();
        return res.status(200).json({ ok: true, securityEvents });
      }

      const { id, status } = body;
      if (typeof id !== 'string' || !id) {
        return res.status(400).json({ ok: false, error: 'Geçersiz öneri kimliği.' });
      }

      const { items } = await getAllSuggestions();
      const exists = items.some((item) => item.id === id);
      if (!exists) {
        return res.status(404).json({ ok: false, error: 'Öneri bulunamadı.' });
      }

      let updated = items;
      if (action === 'delete') {
        updated = items.filter((item) => item.id !== id);
      } else if (action === 'approve') {
        const nextStatus = ALLOWED_STATUSES.has(status) && status !== 'pending' ? status : 'incelemede';
        updated = items.map((item) =>
          item.id === id ? { ...item, approved: true, status: nextStatus } : item
        );
      } else if (action === 'unapprove') {
        updated = items.map((item) =>
          item.id === id ? { ...item, approved: false, status: 'pending' } : item
        );
      } else if (action === 'status') {
        if (!ALLOWED_STATUSES.has(status)) {
          return res.status(400).json({ ok: false, error: 'Geçersiz durum.' });
        }
        updated = items.map((item) =>
          item.id === id
            ? { ...item, status, approved: status === 'pending' ? false : item.approved }
            : item
        );
      } else if (action === 'edit') {
        const title = typeof body.title === 'string' ? body.title.trim().slice(0, 80) : '';
        const description = typeof body.description === 'string' ? body.description.trim().slice(0, 260) : '';
        const category = ALLOWED_CATEGORIES.has(body.category) ? body.category : 'Diğer';
        const adminNote = typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 180) : '';
        if (title.length < 3) {
          return res.status(400).json({ ok: false, error: 'Başlık en az 3 karakter olmalı.' });
        }
        updated = items.map((item) =>
          item.id === id ? { ...item, title, description, category, adminNote } : item
        );
      } else {
        return res.status(400).json({ ok: false, error: 'Geçersiz işlem.' });
      }

      await saveAllSuggestions(updated);
      return res.status(200).json({ ok: true, items: updated });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err?.message || 'İşlem başarısız' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}

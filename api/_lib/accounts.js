import crypto from 'node:crypto';
import { checkRateLimit, getClientIp, getRedisClient, getSiteConfig, hashIp, recordSecurityEvent } from './store.js';

const USER_PREFIX = 'kora:user:';
const ID_PREFIX = 'kora:id:';
const SESSION_PREFIX = 'kora:session:';
const PRESENCE_PREFIX = 'kora:presence:';
const INVITE_PREFIX = 'kora:invites:';
const DM_PREFIX = 'kora:dm:';
const DM_ALERTS_PREFIX = 'kora:dm-alerts:';

const SESSION_TTL_SEC = 60 * 60 * 24 * 30;
const PRESENCE_TTL_SEC = 75;
const INVITE_TTL_SEC = 120;
const DM_TTL_SEC = 60 * 60 * 24 * 14;
const DM_ALERT_TTL_SEC = 60 * 15;

function normalizeUsername(raw = '') {
  return String(raw || '')
    .trim()
    .toLowerCase();
}

function validateUsername(raw = '') {
  const clean = String(raw || '').trim();
  if (clean.length < 2 || clean.length > 20) return null;
  if (!/^[\p{L}\p{N}._ -]{2,20}$/u.test(clean)) return null;
  return clean;
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), String(salt), 64).toString('hex');
}

function safeJsonParse(raw, fallback = null) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function sanitizeUserPublic(user) {
  if (!user) return null;
  return {
    username: user.username,
    norm: user.norm,
    friendId: user.friendId || '',
    avatar: user.avatar || '',
    bgColor: user.bgColor || '#10b981',
    showStatus: user.showStatus !== false,
    badge: user.badge || '',
    badgeLogo: user.badgeLogo || '',
    badgeColor: user.badgeColor || '',
    banned: Boolean(user.banned),
    suspendedUntil: Number(user.suspendedUntil || 0),
    mustChangePassword: Boolean(user.mustChangePassword),
    createdAt: user.createdAt || 0,
  };
}

async function ensureFriendId(redis, user) {
  if (user.friendId) return user.friendId;
  for (let i = 0; i < 8; i += 1) {
    const num = Math.floor(100000 + Math.random() * 900000);
    const code = `KORA-${num}`;
    const claimed = await redis.set(`${ID_PREFIX}${code}`, user.norm, { nx: true });
    if (claimed) {
      user.friendId = code;
      await redis.set(`${USER_PREFIX}${user.norm}`, JSON.stringify(user));
      return code;
    }
  }
  return '';
}

function dmKeyFor(a, b) {
  return `${DM_PREFIX}${[a, b].sort().join(':')}`;
}

function getBearerToken(req) {
  const auth = String(req.headers?.authorization || '');
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return String(req.query?.token || '').trim();
}

async function resolveSessionUser(redis, req) {
  const token = getBearerToken(req);
  if (!token || !/^[a-f0-9]{32,128}$/i.test(token)) return null;
  const sess = safeJsonParse(await redis.get(`${SESSION_PREFIX}${token}`));
  if (!sess?.norm) return null;
  const user = safeJsonParse(await redis.get(`${USER_PREFIX}${sess.norm}`));
  if (!user) return null;
  if (user.banned || (user.suspendedUntil && Number(user.suspendedUntil) > Date.now())) {
    return null;
  }
  return { token, user };
}

async function buildSocialSnapshot(redis, user) {
  await ensureFriendId(redis, user);
  const friendNorms = Array.isArray(user.friends) ? user.friends : [];
  const friendUsers = await Promise.all(
    friendNorms.map(async (fn) => {
      const fUser = safeJsonParse(await redis.get(`${USER_PREFIX}${fn}`));
      if (!fUser) return null;
      let status = { online: false, tool: '', roomCode: '', hidden: fUser.showStatus === false };
      if (fUser.showStatus !== false) {
        const pres = safeJsonParse(await redis.get(`${PRESENCE_PREFIX}${fn}`));
        if (pres && Date.now() - (pres.updatedAt || 0) < PRESENCE_TTL_SEC * 1000) {
          status = {
            online: true,
            tool: pres.tool || '',
            roomCode: pres.roomCode || '',
            hidden: false,
          };
        }
      }
      return {
        username: fUser.username,
        norm: fUser.norm,
        avatar: fUser.avatar || '',
        bgColor: fUser.bgColor || '#10b981',
        badge: fUser.badge || '',
        badgeLogo: fUser.badgeLogo || '',
        badgeColor: fUser.badgeColor || '',
        ...status,
      };
    })
  );

  const rawInvites = safeJsonParse(await redis.get(`${INVITE_PREFIX}${user.norm}`), []);
  const now = Date.now();
  const activeInvites = Array.isArray(rawInvites)
    ? rawInvites.filter((inv) => now - (inv.ts || 0) < INVITE_TTL_SEC * 1000)
    : [];

  const rawAlerts = safeJsonParse(await redis.get(`${DM_ALERTS_PREFIX}${user.norm}`), []);
  const activeAlerts = Array.isArray(rawAlerts)
    ? rawAlerts.filter((a) => now - (a.ts || 0) < DM_ALERT_TTL_SEC * 1000)
    : [];
  const byFriend = {};
  for (const a of activeAlerts) {
    if (a?.fromNorm) byFriend[a.fromNorm] = (byFriend[a.fromNorm] || 0) + 1;
  }

  return {
    user: sanitizeUserPublic(user),
    friends: friendUsers.filter(Boolean),
    requests: Array.isArray(user.friendRequests) ? user.friendRequests : [],
    invites: activeInvites,
    dmUnread: {
      total: activeAlerts.length,
      byFriend,
      latest: activeAlerts[0] || null,
    },
  };
}

export async function handleAccountRequest(req, res, body = {}) {
  const redis = getRedisClient();
  if (!redis) {
    return res.status(503).json({ ok: false, error: 'Hesap veritabanı şu an kullanılamıyor.' });
  }

  const ipHash = hashIp(getClientIp(req));
  const action = String((req.method === 'GET' ? req.query?.action : body?.action) || '').trim();

  if (req.method === 'GET' && action === 'me') {
    const resolved = await resolveSessionUser(redis, req);
    if (!resolved) {
      return res.status(401).json({ ok: false, error: 'Oturum geçersiz veya süresi dolmuş.' });
    }
    const snap = await buildSocialSnapshot(redis, resolved.user);
    return res.status(200).json({ ok: true, ...snap });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  if (action === 'register') {
    const rl = await checkRateLimit(`acct:reg:${ipHash}`, 8, 300);
    if (!rl.allowed) {
      return res.status(429).json({ ok: false, error: 'Çok fazla kayıt denemesi. Biraz bekle.' });
    }
    const username = validateUsername(body.username);
    const password = String(body.password || '');
    if (!username) {
      return res.status(400).json({
        ok: false,
        error: 'Kullanıcı adı 2-20 karakter olmalı ve sadece harf, rakam, boşluk, ".", "_" veya "-" içermelidir.',
      });
    }
    if (password.length < 6 || password.length > 64) {
      return res.status(400).json({ ok: false, error: 'Şifre en az 6 karakter olmalıdır.' });
    }
    const norm = normalizeUsername(username);
    const salt = crypto.randomBytes(16).toString('hex');
    const passHash = hashPassword(password, salt);
    const newUser = {
      username,
      norm,
      salt,
      passHash,
      avatar: '',
      bgColor: '#10b981',
      showStatus: true,
      friends: [],
      friendRequests: [],
      createdAt: Date.now(),
    };

    const created = await redis.set(`${USER_PREFIX}${norm}`, JSON.stringify(newUser), { nx: true });
    if (!created) {
      return res.status(409).json({
        ok: false,
        error: 'Bu kullanıcı adı zaten alınmış! Lütfen başka bir isim seç.',
      });
    }

    const token = crypto.randomBytes(32).toString('hex');
    await redis.set(
      `${SESSION_PREFIX}${token}`,
      JSON.stringify({ norm, username, createdAt: Date.now() }),
      { ex: SESSION_TTL_SEC }
    );
    const snap = await buildSocialSnapshot(redis, newUser);
    return res.status(201).json({ ok: true, token, ...snap });
  }

  if (action === 'login') {
    const rl = await checkRateLimit(`acct:login:${ipHash}`, 15, 300);
    if (!rl.allowed) {
      return res.status(429).json({ ok: false, error: 'Çok fazla giriş denemesi. Biraz bekle.' });
    }
    const norm = normalizeUsername(body.username);
    const password = String(body.password || '');
    if (!norm || !password) {
      return res.status(400).json({ ok: false, error: 'Kullanıcı adı ve şifre gerekli.' });
    }
    const user = safeJsonParse(await redis.get(`${USER_PREFIX}${norm}`));
    if (!user) {
      return res.status(401).json({ ok: false, error: 'Kullanıcı adı veya şifre hatalı.' });
    }
    const attempt = hashPassword(password, user.salt);
    const okPass =
      attempt.length === String(user.passHash || '').length &&
      crypto.timingSafeEqual(Buffer.from(attempt, 'hex'), Buffer.from(user.passHash, 'hex'));
    if (!okPass) {
      return res.status(401).json({ ok: false, error: 'Kullanıcı adı veya şifre hatalı.' });
    }
    if (user.banned) {
      return res.status(403).json({
        ok: false,
        error: user.banReason ? `Bu hesap yasaklandı: ${user.banReason}` : 'Bu hesap yönetici tarafından yasaklandı.',
      });
    }
    if (user.suspendedUntil && Number(user.suspendedUntil) > Date.now()) {
      const mins = Math.max(1, Math.ceil((Number(user.suspendedUntil) - Date.now()) / 60000));
      return res.status(403).json({
        ok: false,
        error: `Hesabınız geçici olarak askıya alındı (kalan ~${mins} dk).`,
      });
    }

    user.lastSeenAt = Date.now();
    await redis.set(`${USER_PREFIX}${user.norm}`, JSON.stringify(user));

    const token = crypto.randomBytes(32).toString('hex');
    await redis.set(
      `${SESSION_PREFIX}${token}`,
      JSON.stringify({ norm, username: user.username, createdAt: Date.now() }),
      { ex: SESSION_TTL_SEC }
    );
    const snap = await buildSocialSnapshot(redis, user);
    return res.status(200).json({ ok: true, token, ...snap });
  }

  const resolved = await resolveSessionUser(redis, req);
  if (!resolved) {
    return res.status(401).json({ ok: false, error: 'Önce giriş yapmalısın.' });
  }
  const { token, user } = resolved;

  if (action === 'logout') {
    await redis.del(`${SESSION_PREFIX}${token}`);
    await redis.del(`${PRESENCE_PREFIX}${user.norm}`);
    return res.status(200).json({ ok: true });
  }

  if (action === 'update_profile') {
    if (typeof body.username === 'string') {
      const cleanName = validateUsername(body.username);
      if (!cleanName) {
        return res.status(400).json({
          ok: false,
          error: 'Kullanıcı adı 2-20 karakter olmalı ve yalnızca harf, rakam, boşluk, ., _, - içermelidir.',
        });
      }
      const nextNorm = normalizeUsername(cleanName);
      if (nextNorm !== user.norm) {
        const collision = await redis.get(`${USER_PREFIX}${nextNorm}`);
        if (collision) {
          return res.status(409).json({ ok: false, error: 'Bu kullanıcı adı başka bir hesap tarafından kullanılıyor.' });
        }
      }
      user.username = cleanName;
    }
    if (typeof body.avatar === 'string') {
      if (body.avatar === '') {
        user.avatar = '';
      } else if (body.avatar.startsWith('data:image/') && body.avatar.length <= 65000) {
        user.avatar = body.avatar;
      } else {
        return res.status(400).json({ ok: false, error: 'Profil fotoğrafı boyutu çok büyük (max ~45 KB).' });
      }
    }
    if (typeof body.bgColor === 'string' && /^#[0-9a-f]{6}$/i.test(body.bgColor)) {
      user.bgColor = body.bgColor;
    }
    if (typeof body.showStatus === 'boolean') {
      user.showStatus = body.showStatus;
      if (!user.showStatus) {
        await redis.del(`${PRESENCE_PREFIX}${user.norm}`);
      }
    }
    await redis.set(`${USER_PREFIX}${user.norm}`, JSON.stringify(user));
    const snap = await buildSocialSnapshot(redis, user);
    return res.status(200).json({ ok: true, ...snap });
  }

  if (action === 'change_password') {
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ ok: false, error: 'Mevcut şifreni ve yeni şifreni girmelisin.' });
    }
    if (newPassword.length < 6 || newPassword.length > 64) {
      return res.status(400).json({ ok: false, error: 'Yeni şifre en az 6 karakter olmalıdır.' });
    }
    const attempt = hashPassword(currentPassword, user.salt);
    const okPass =
      attempt.length === String(user.passHash || '').length &&
      crypto.timingSafeEqual(Buffer.from(attempt, 'hex'), Buffer.from(user.passHash, 'hex'));
    if (!okPass) {
      return res.status(401).json({ ok: false, error: 'Mevcut veya geçici şifre hatalı.' });
    }
    const newSalt = crypto.randomBytes(16).toString('hex');
    user.salt = newSalt;
    user.passHash = hashPassword(newPassword, newSalt);
    user.mustChangePassword = false;
    await redis.set(`${USER_PREFIX}${user.norm}`, JSON.stringify(user));
    const snap = await buildSocialSnapshot(redis, user);
    return res.status(200).json({ ok: true, ...snap });
  }

  if (action === 'presence') {
    const now = Date.now();
    if (!user.lastSeenAt || now - Number(user.lastSeenAt) > 60_000) {
      user.lastSeenAt = now;
      await redis.set(`${USER_PREFIX}${user.norm}`, JSON.stringify(user));
    }
    if (user.showStatus !== false) {
      await redis.set(
        `${PRESENCE_PREFIX}${user.norm}`,
        JSON.stringify({
          online: true,
          tool: String(body.tool || 'Kora Araçlar').slice(0, 40),
          roomCode: String(body.roomCode || '').slice(0, 12),
          updatedAt: now,
        }),
        { ex: PRESENCE_TTL_SEC }
      );
    } else {
      await redis.del(`${PRESENCE_PREFIX}${user.norm}`);
    }
    const snap = await buildSocialSnapshot(redis, user);
    return res.status(200).json({ ok: true, ...snap });
  }

  if (action === 'add_friend') {
    const cfg = await getSiteConfig();
    const maxFriends = Number(cfg?.socialLimits?.maxFriends || 50);
    const reqLimit = Number(cfg?.socialLimits?.friendReqPerMinute || 10);
    const frRl = await checkRateLimit(`acct:freq:${user.norm}`, reqLimit, 60);
    if (!frRl.allowed) {
      await recordSecurityEvent({
        type: 'social_spam',
        category: 'friend_request',
        ipHash,
        target: user.norm,
        detail: `Arkadaşlık isteği spam limiti aşıldı (${user.username})`,
      });
      return res.status(429).json({ ok: false, error: 'Çok sık arkadaşlık isteği gönderiyorsun. Biraz bekle.' });
    }
    if ((user.friends || []).length >= maxFriends) {
      return res.status(400).json({ ok: false, error: `En fazla ${maxFriends} arkadaş ekleyebilirsin.` });
    }
    const rawTarget = String(body.targetUsername || '').trim();
    let targetNorm = normalizeUsername(rawTarget);
    const idMatch = rawTarget.toUpperCase().replace(/^#/, '');
    if (/^(KORA-)?\d{6}$/.test(idMatch)) {
      const code = idMatch.startsWith('KORA-') ? idMatch : `KORA-${idMatch}`;
      const mappedNorm = await redis.get(`${ID_PREFIX}${code}`);
      if (mappedNorm) {
        targetNorm = String(mappedNorm).trim().toLowerCase();
      }
    }
    if (!targetNorm || targetNorm === user.norm) {
      return res.status(400).json({ ok: false, error: 'Geçerli bir arkadaş kullanıcı adı veya Özel ID gir.' });
    }
    const target = safeJsonParse(await redis.get(`${USER_PREFIX}${targetNorm}`));
    if (!target) {
      return res.status(404).json({ ok: false, error: 'Bu kullanıcı adına veya Özel ID’ye sahip hesap bulunamadı.' });
    }
    user.friends = Array.isArray(user.friends) ? user.friends : [];
    target.friends = Array.isArray(target.friends) ? target.friends : [];
    if (user.friends.includes(targetNorm)) {
      return res.status(400).json({ ok: false, error: 'Zaten arkadaşsınız.' });
    }

    // If target already sent us a request, accept mutually right away
    user.friendRequests = Array.isArray(user.friendRequests) ? user.friendRequests : [];
    if (user.friendRequests.some((r) => r.from === targetNorm)) {
      user.friendRequests = user.friendRequests.filter((r) => r.from !== targetNorm);
      user.friends.push(targetNorm);
      if (!target.friends.includes(user.norm)) target.friends.push(user.norm);
      await Promise.all([
        redis.set(`${USER_PREFIX}${user.norm}`, JSON.stringify(user)),
        redis.set(`${USER_PREFIX}${targetNorm}`, JSON.stringify(target)),
      ]);
      const snap = await buildSocialSnapshot(redis, user);
      return res.status(200).json({ ok: true, accepted: true, ...snap });
    }

    target.friendRequests = Array.isArray(target.friendRequests) ? target.friendRequests : [];
    if (!target.friendRequests.some((r) => r.from === user.norm)) {
      target.friendRequests.push({
        from: user.norm,
        fromName: user.username,
        avatar: user.avatar || '',
        ts: Date.now(),
      });
      await redis.set(`${USER_PREFIX}${targetNorm}`, JSON.stringify(target));
    }
    const snap = await buildSocialSnapshot(redis, user);
    return res.status(200).json({ ok: true, sent: true, ...snap });
  }

  if (action === 'respond_friend') {
    const fromNorm = normalizeUsername(body.fromNorm);
    const accept = Boolean(body.accept);
    user.friendRequests = (Array.isArray(user.friendRequests) ? user.friendRequests : []).filter(
      (r) => r.from !== fromNorm
    );
    if (accept && fromNorm) {
      const sender = safeJsonParse(await redis.get(`${USER_PREFIX}${fromNorm}`));
      if (sender) {
        user.friends = Array.isArray(user.friends) ? user.friends : [];
        sender.friends = Array.isArray(sender.friends) ? sender.friends : [];
        if (!user.friends.includes(fromNorm)) user.friends.push(fromNorm);
        if (!sender.friends.includes(user.norm)) sender.friends.push(user.norm);
        await redis.set(`${USER_PREFIX}${fromNorm}`, JSON.stringify(sender));
      }
    }
    await redis.set(`${USER_PREFIX}${user.norm}`, JSON.stringify(user));
    const snap = await buildSocialSnapshot(redis, user);
    return res.status(200).json({ ok: true, ...snap });
  }

  if (action === 'change_password') {
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ ok: false, error: 'Mevcut şifreni ve yeni şifreni girmelisin.' });
    }
    if (newPassword.length < 6 || newPassword.length > 64) {
      return res.status(400).json({ ok: false, error: 'Yeni şifre en az 6 karakter olmalıdır.' });
    }
    const attempt = hashPassword(currentPassword, user.salt);
    const okPass =
      attempt.length === String(user.passHash || '').length &&
      crypto.timingSafeEqual(Buffer.from(attempt, 'hex'), Buffer.from(user.passHash, 'hex'));
    if (!okPass) {
      return res.status(401).json({ ok: false, error: 'Mevcut veya geçici şifre hatalı.' });
    }
    const newSalt = crypto.randomBytes(16).toString('hex');
    user.salt = newSalt;
    user.passHash = hashPassword(newPassword, newSalt);
    user.mustChangePassword = false;
    await redis.set(`${USER_PREFIX}${user.norm}`, JSON.stringify(user));
    const snap = await buildSocialSnapshot(redis, user);
    return res.status(200).json({ ok: true, ...snap });
  }

  if (action === 'remove_friend') {
    const targetNorm = normalizeUsername(body.targetNorm);
    user.friends = (Array.isArray(user.friends) ? user.friends : []).filter((f) => f !== targetNorm);
    await redis.set(`${USER_PREFIX}${user.norm}`, JSON.stringify(user));
    const target = safeJsonParse(await redis.get(`${USER_PREFIX}${targetNorm}`));
    if (target) {
      target.friends = (Array.isArray(target.friends) ? target.friends : []).filter((f) => f !== user.norm);
      await redis.set(`${USER_PREFIX}${targetNorm}`, JSON.stringify(target));
    }
    const snap = await buildSocialSnapshot(redis, user);
    return res.status(200).json({ ok: true, ...snap });
  }

  if (action === 'invite_friend') {
    const cfg = await getSiteConfig();
    const invLimit = Number(cfg?.socialLimits?.invitePerMinute || 12);
    const invRl = await checkRateLimit(`acct:inv:${user.norm}`, invLimit, 60);
    if (!invRl.allowed) {
      await recordSecurityEvent({
        type: 'social_spam',
        category: 'room_invite',
        ipHash,
        target: user.norm,
        detail: `Oda davet/katılma isteği spam limiti aşıldı (${user.username})`,
      });
      return res.status(429).json({ ok: false, error: 'Çok sık davet gönderiyorsun. Biraz bekle.' });
    }
    const targetNorm = normalizeUsername(body.targetNorm);
    const roomCode = String(body.roomCode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 12);
    if (!targetNorm || !roomCode) {
      return res.status(400).json({ ok: false, error: 'Arkadaş ve oda kodu gerekli.' });
    }
    const friends = Array.isArray(user.friends) ? user.friends : [];
    if (!friends.includes(targetNorm)) {
      return res.status(403).json({ ok: false, error: 'Sadece arkadaşlarını davet edebilirsin.' });
    }
    const existing = safeJsonParse(await redis.get(`${INVITE_PREFIX}${targetNorm}`), []);
    const now = Date.now();
    const filtered = (Array.isArray(existing) ? existing : []).filter(
      (i) => now - (i.ts || 0) < INVITE_TTL_SEC * 1000 && i.fromNorm !== user.norm
    );
    const kind = ['voice', 'drop', 'join_request'].includes(body.kind) ? body.kind : 'voice';
    filtered.unshift({
      id: `inv-${now}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      fromNorm: user.norm,
      fromName: user.username,
      fromAvatar: user.avatar || '',
      roomCode,
      ts: now,
    });
    await redis.set(`${INVITE_PREFIX}${targetNorm}`, JSON.stringify(filtered.slice(0, 5)), {
      ex: INVITE_TTL_SEC,
    });
    return res.status(200).json({ ok: true });
  }

  if (action === 'dismiss_invite') {
    const inviteId = String(body.inviteId || '');
    const existing = safeJsonParse(await redis.get(`${INVITE_PREFIX}${user.norm}`), []);
    const filtered = (Array.isArray(existing) ? existing : []).filter((i) => i.id !== inviteId);
    if (filtered.length > 0) {
      await redis.set(`${INVITE_PREFIX}${user.norm}`, JSON.stringify(filtered), { ex: INVITE_TTL_SEC });
    } else {
      await redis.del(`${INVITE_PREFIX}${user.norm}`);
    }
    const snap = await buildSocialSnapshot(redis, user);
    return res.status(200).json({ ok: true, ...snap });
  }

  if (action === 'accept_join_request') {
    const inviteId = String(body.inviteId || '');
    const fromNorm = normalizeUsername(body.fromNorm);
    const roomCode = String(body.roomCode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 12);
    const existing = safeJsonParse(await redis.get(`${INVITE_PREFIX}${user.norm}`), []);
    const filtered = (Array.isArray(existing) ? existing : []).filter((i) => i.id !== inviteId);
    if (filtered.length > 0) {
      await redis.set(`${INVITE_PREFIX}${user.norm}`, JSON.stringify(filtered), { ex: INVITE_TTL_SEC });
    } else {
      await redis.del(`${INVITE_PREFIX}${user.norm}`);
    }
    if (fromNorm && roomCode) {
      const targetInvs = safeJsonParse(await redis.get(`${INVITE_PREFIX}${fromNorm}`), []);
      const now = Date.now();
      const nextTargetInvs = (Array.isArray(targetInvs) ? targetInvs : []).filter(
        (i) => now - (i.ts || 0) < INVITE_TTL_SEC * 1000 && i.fromNorm !== user.norm
      );
      nextTargetInvs.unshift({
        id: `inv-${now}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'join_approved',
        fromNorm: user.norm,
        fromName: user.username,
        fromAvatar: user.avatar || '',
        roomCode,
        ts: now,
      });
      await redis.set(`${INVITE_PREFIX}${fromNorm}`, JSON.stringify(nextTargetInvs.slice(0, 5)), {
        ex: INVITE_TTL_SEC,
      });
    }
    const snap = await buildSocialSnapshot(redis, user);
    return res.status(200).json({ ok: true, ...snap });
  }

  if (action === 'dismiss_dm_alert') {
    const alertId = String(body.alertId || '');
    const fromNorm = normalizeUsername(body.fromNorm || '');
    const existing = safeJsonParse(await redis.get(`${DM_ALERTS_PREFIX}${user.norm}`), []);
    const filtered = (Array.isArray(existing) ? existing : []).filter((a) =>
      alertId ? a.id !== alertId : fromNorm ? a.fromNorm !== fromNorm : false
    );
    if (filtered.length > 0) {
      await redis.set(`${DM_ALERTS_PREFIX}${user.norm}`, JSON.stringify(filtered), { ex: DM_ALERT_TTL_SEC });
    } else {
      await redis.del(`${DM_ALERTS_PREFIX}${user.norm}`);
    }
    const snap = await buildSocialSnapshot(redis, user);
    return res.status(200).json({ ok: true, ...snap });
  }

  if (action === 'get_dm') {
    const targetNorm = normalizeUsername(body.targetNorm);
    const friends = Array.isArray(user.friends) ? user.friends : [];
    if (!targetNorm || !friends.includes(targetNorm)) {
      return res.status(403).json({ ok: false, error: 'Sadece ekli arkadaşlarınla mesajlaşabilirsin.' });
    }
    const msgs = safeJsonParse(await redis.get(dmKeyFor(user.norm, targetNorm)), []);
    const alerts = safeJsonParse(await redis.get(`${DM_ALERTS_PREFIX}${user.norm}`), []);
    const remaining = (Array.isArray(alerts) ? alerts : []).filter((a) => a.fromNorm !== targetNorm);
    if (remaining.length > 0) {
      await redis.set(`${DM_ALERTS_PREFIX}${user.norm}`, JSON.stringify(remaining), { ex: DM_ALERT_TTL_SEC });
    } else {
      await redis.del(`${DM_ALERTS_PREFIX}${user.norm}`);
    }
    return res.status(200).json({ ok: true, messages: Array.isArray(msgs) ? msgs : [] });
  }

  if (action === 'send_dm') {
    const cfg = await getSiteConfig();
    const dmLimit = Number(cfg?.socialLimits?.dmPerMinute || 25);
    const dmRl = await checkRateLimit(`acct:dm:${user.norm}`, dmLimit, 60);
    if (!dmRl.allowed) {
      await recordSecurityEvent({
        type: 'social_spam',
        category: 'dm_spam',
        ipHash,
        target: user.norm,
        detail: `Özel mesaj (DM) spam limiti aşıldı (${user.username})`,
      });
      return res.status(429).json({ ok: false, error: 'Çok hızlı mesaj gönderiyorsun. Biraz bekle.' });
    }
    const targetNorm = normalizeUsername(body.targetNorm);
    const text = String(body.text || '').trim().slice(0, 500);
    const friends = Array.isArray(user.friends) ? user.friends : [];
    if (!targetNorm || !friends.includes(targetNorm)) {
      return res.status(403).json({ ok: false, error: 'Sadece ekli arkadaşlarınla mesajlaşabilirsin.' });
    }
    if (!text) {
      return res.status(400).json({ ok: false, error: 'Boş mesaj gönderilemez.' });
    }
    const key = dmKeyFor(user.norm, targetNorm);
    const existing = safeJsonParse(await redis.get(key), []);
    const dmEntry = {
      id: `dm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromNorm: user.norm,
      fromName: user.username,
      text,
      ts: Date.now(),
    };
    const next = [...(Array.isArray(existing) ? existing : []).slice(-59), dmEntry];
    await redis.set(key, JSON.stringify(next), { ex: DM_TTL_SEC });

    const targetAlerts = safeJsonParse(await redis.get(`${DM_ALERTS_PREFIX}${targetNorm}`), []);
    const now = Date.now();
    const nextAlerts = [
      {
        id: dmEntry.id,
        fromNorm: user.norm,
        fromName: user.username,
        fromAvatar: user.avatar || '',
        text: text.slice(0, 100),
        ts: now,
      },
      ...(Array.isArray(targetAlerts) ? targetAlerts : []).filter((a) => now - (a.ts || 0) < DM_ALERT_TTL_SEC * 1000),
    ].slice(0, 20);
    await redis.set(`${DM_ALERTS_PREFIX}${targetNorm}`, JSON.stringify(nextAlerts), { ex: DM_ALERT_TTL_SEC });

    return res.status(200).json({ ok: true, messages: next });
  }

  return res.status(400).json({ ok: false, error: 'Geçersiz hesap işlemi.' });
}

export async function adminListUsers() {
  const redis = getRedisClient();
  if (!redis) return [];
  const keys = await redis.keys(`${USER_PREFIX}*`);
  if (!Array.isArray(keys) || keys.length === 0) return [];
  const now = Date.now();
  const users = await Promise.all(
    keys.slice(0, 200).map(async (k) => {
      const user = safeJsonParse(await redis.get(k));
      if (!user || !user.norm) return null;
      const pres = safeJsonParse(await redis.get(`${PRESENCE_PREFIX}${user.norm}`));
      const isOnline = Boolean(pres && now - (pres.updatedAt || 0) < PRESENCE_TTL_SEC * 1000);
      return {
        username: user.username,
        norm: user.norm,
        friendId: user.friendId || '',
        avatar: user.avatar || '',
        bgColor: user.bgColor || '#10b981',
        showStatus: user.showStatus !== false,
        badge: user.badge || '',
        badgeLogo: user.badgeLogo || '',
        badgeColor: user.badgeColor || '',
        banned: Boolean(user.banned),
        banReason: user.banReason || '',
        suspendedUntil: Number(user.suspendedUntil || 0),
        friendsCount: Array.isArray(user.friends) ? user.friends.length : 0,
        createdAt: Number(user.createdAt || 0),
        lastSeenAt: Number(user.lastSeenAt || user.createdAt || 0),
        online: isOnline,
        tool: isOnline ? pres.tool || '' : '',
        roomCode: isOnline ? pres.roomCode || '' : '',
      };
    })
  );
  return users
    .filter(Boolean)
    .sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0) || b.lastSeenAt - a.lastSeenAt);
}

export async function adminUpdateUser(normInput, action, payload = {}) {
  const redis = getRedisClient();
  if (!redis) return { ok: false, error: 'Redis bağlı değil.' };
  const norm = normalizeUsername(normInput);
  if (!norm) return { ok: false, error: 'Geçersiz kullanıcı.' };
  const user = safeJsonParse(await redis.get(`${USER_PREFIX}${norm}`));
  if (!user) return { ok: false, error: 'Kullanıcı bulunamadı.' };

  if (action === 'reset_avatar') {
    user.avatar = '';
    await redis.set(`${USER_PREFIX}${norm}`, JSON.stringify(user));
    return { ok: true };
  }
  if (action === 'reset_username') {
    const requested = typeof payload.username === 'string' ? payload.username.trim() : '';
    if (requested) {
      const cleanName = validateUsername(requested);
      if (!cleanName) {
        return { ok: false, error: 'Geçersiz ad (2-20 karakter, yalnızca harf, rakam, boşluk, ., _, -).' };
      }
      user.username = cleanName;
    } else {
      const suffix = (user.friendId || '').replace(/[^0-9]/g, '').slice(-4) || Math.floor(1000 + Math.random() * 9000);
      user.username = `Kullanıcı-${suffix}`;
    }
    await redis.set(`${USER_PREFIX}${norm}`, JSON.stringify(user));
    return { ok: true, username: user.username };
  }
  if (action === 'set_badge') {
    const label = String(payload.badge || '').trim().slice(0, 20);
    user.badge = label;
    if (!label) {
      user.badgeLogo = '';
      user.badgeColor = '';
    } else {
      const rawLogo = typeof payload.badgeLogo === 'string' ? payload.badgeLogo.trim() : '';
      user.badgeLogo =
        rawLogo.startsWith('data:image/') && rawLogo.length <= 35000
          ? rawLogo
          : !rawLogo.startsWith('data:')
            ? rawLogo.slice(0, 10)
            : '';
      user.badgeColor = /^#[0-9a-fA-F]{6}$/.test(String(payload.badgeColor || ''))
        ? payload.badgeColor
        : '#f59e0b';
    }
    await redis.set(`${USER_PREFIX}${norm}`, JSON.stringify(user));
    return { ok: true };
  }
  if (action === 'suspend') {
    const minutes = Math.max(0, Math.min(525600, Number(payload.minutes) || 0));
    user.suspendedUntil = minutes > 0 ? Date.now() + minutes * 60_000 : 0;
    await redis.set(`${USER_PREFIX}${norm}`, JSON.stringify(user));
    if (minutes > 0) await redis.del(`${PRESENCE_PREFIX}${norm}`);
    return { ok: true, suspendedUntil: user.suspendedUntil };
  }
  if (action === 'ban') {
    user.banned = Boolean(payload.banned);
    user.banReason = user.banned ? String(payload.reason || '').trim().slice(0, 120) : '';
    await redis.set(`${USER_PREFIX}${norm}`, JSON.stringify(user));
    if (user.banned) await redis.del(`${PRESENCE_PREFIX}${norm}`);
    return { ok: true, banned: user.banned };
  }
  if (action === 'reset_password') {
    const tempPassword = `Kora-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const salt = crypto.randomBytes(16).toString('hex');
    user.salt = salt;
    user.passHash = hashPassword(tempPassword, salt);
    user.mustChangePassword = true;
    await redis.set(`${USER_PREFIX}${norm}`, JSON.stringify(user));
    return { ok: true, tempPassword };
  }
  return { ok: false, error: 'Bilinmeyen işlem.' };
}

export async function adminDeleteUser(normInput) {
  const redis = getRedisClient();
  if (!redis) return { ok: false, error: 'Redis bağlı değil.' };
  const norm = normalizeUsername(normInput);
  if (!norm) return { ok: false, error: 'Geçersiz kullanıcı.' };
  const user = safeJsonParse(await redis.get(`${USER_PREFIX}${norm}`));
  if (!user) return { ok: false, error: 'Kullanıcı bulunamadı.' };

  const friends = Array.isArray(user.friends) ? user.friends : [];
  await Promise.all(
    friends.map(async (fn) => {
      const fUser = safeJsonParse(await redis.get(`${USER_PREFIX}${fn}`));
      if (!fUser) return;
      fUser.friends = (Array.isArray(fUser.friends) ? fUser.friends : []).filter((x) => x !== norm);
      fUser.friendRequests = (Array.isArray(fUser.friendRequests) ? fUser.friendRequests : []).filter((r) => r.from !== norm);
      await redis.set(`${USER_PREFIX}${fn}`, JSON.stringify(fUser));
    })
  );

  const delKeys = [
    `${USER_PREFIX}${norm}`,
    `${PRESENCE_PREFIX}${norm}`,
    `${INVITE_PREFIX}${norm}`,
    `${DM_ALERTS_PREFIX}${norm}`,
  ];
  if (user.friendId) delKeys.push(`${ID_PREFIX}${user.friendId}`);
  await redis.del(...delKeys);
  return { ok: true };
}

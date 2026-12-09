import crypto from 'node:crypto';
import {
  checkRateLimit,
  getClientIp,
  getRedisClient,
  hashIp,
  readJsonBody,
  resolveBanForRequest,
} from './_lib/store.js';

const ROOM_PREFIX = 'kora:voice:room:';
const LOCK_PREFIX = 'kora:voice:lock:';
const INBOX_PREFIX = 'kora:voice:inbox:v2:';
const PEER_TTL_MS = 45_000;
const ROOM_MAX_PEERS = 8;

function getMemVoice() {
  if (!globalThis.__koraVoiceMem) {
    globalThis.__koraVoiceMem = {
      rooms: new Map(),
      locks: new Map(),
      inboxes: new Map(),
    };
  }
  return globalThis.__koraVoiceMem;
}

function hashPasscode(raw) {
  const clean = typeof raw === 'string' ? raw.trim() : '';
  if (!clean) return '';
  return crypto.createHash('sha256').update(`kora-voice:${clean}`).digest('hex');
}

async function readRoom(redis, roomCode, mem) {
  const key = `${ROOM_PREFIX}${roomCode}`;
  const raw = redis ? await redis.get(key) : mem.rooms.get(key);
  const now = Date.now();
  return Array.isArray(raw) ? raw.filter((p) => p && now - Number(p.seenAt || 0) < PEER_TTL_MS) : [];
}

async function writeRoom(redis, roomCode, mem, list) {
  const key = `${ROOM_PREFIX}${roomCode}`;
  if (redis) {
    if (list.length === 0) await redis.del(key);
    else await redis.set(key, list, { ex: 120 });
  } else if (list.length === 0) {
    mem.rooms.delete(key);
  } else {
    mem.rooms.set(key, list);
  }
}

async function readLock(redis, roomCode, mem) {
  const key = `${LOCK_PREFIX}${roomCode}`;
  const raw = redis ? await redis.get(key) : mem.locks.get(key);
  return raw && typeof raw === 'object' ? raw : null;
}

async function writeLock(redis, roomCode, mem, lockObj) {
  const key = `${LOCK_PREFIX}${roomCode}`;
  if (redis) {
    if (!lockObj) await redis.del(key);
    else await redis.set(key, lockObj, { ex: 3600 });
  } else if (!lockObj) {
    mem.locks.delete(key);
  } else {
    mem.locks.set(key, lockObj);
  }
}

async function pushInbox(redis, targetPeerId, mem, msg) {
  const inboxKey = `${INBOX_PREFIX}${targetPeerId}`;
  if (redis) {
    const p = redis.pipeline();
    p.rpush(inboxKey, JSON.stringify(msg));
    p.ltrim(inboxKey, -80, -1);
    p.expire(inboxKey, 45);
    await p.exec();
  } else {
    const list = mem.inboxes.get(inboxKey) || [];
    mem.inboxes.set(inboxKey, [...list, msg].slice(-80));
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const ipHash = hashIp(getClientIp(req));
  const activeBan = await resolveBanForRequest(req, res, ipHash);
  if (activeBan) {
    return res.status(403).json({ ok: false, banned: true, error: 'Erişim kısıtlandı.' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const rl = await checkRateLimit(`voice-sig:${ipHash}`, 240, 60);
  if (!rl.allowed) {
    return res.status(429).json({ ok: false, error: 'Çok fazla sinyal isteği.' });
  }

  try {
    const body = await readJsonBody(req, 768 * 1024);
    const action = typeof body.action === 'string' ? body.action : '';
    const peerId = typeof body.peerId === 'string' ? body.peerId.trim().slice(0, 40) : '';
    if (!peerId || !/^[a-zA-Z0-9_-]{6,40}$/.test(peerId)) {
      return res.status(400).json({ ok: false, error: 'Geçersiz oturum kimliği.' });
    }

    const rawRoom = typeof body.roomCode === 'string' ? body.roomCode.trim().toUpperCase() : '';
    const roomCode = /^[A-Z0-9]{4,12}$/.test(rawRoom) ? rawRoom : '';

    const redis = getRedisClient();
    const mem = getMemVoice();

    if (action === 'join' || action === 'poll') {
      if (!roomCode) {
        return res.status(400).json({ ok: false, error: 'Geçerli bir oda kodu girin.' });
      }

      if (action === 'join') {
        const probeKey = `voice-probe:${ipHash}:${roomCode}`;
        const probeSeen = await checkRateLimit(probeKey, 1, 120);
        if (probeSeen.allowed) {
          const budget = await checkRateLimit(`voice-budget:${ipHash}`, 10, 120);
          if (!budget.allowed) {
            return res.status(429).json({
              ok: false,
              error: 'Çok fazla farklı oda denendi. Lütfen biraz bekleyin.',
            });
          }
        }
      }

      const now = Date.now();
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 24) || 'Misafir' : 'Misafir';
      const avatarEmoji =
        typeof body.avatarEmoji === 'string' ? body.avatarEmoji.trim().slice(0, 8) : '';
      const avatarTone =
        Number.isInteger(body.avatarTone) && body.avatarTone >= 0 && body.avatarTone <= 4
          ? body.avatarTone
          : null;
      const avatarPhoto =
        typeof body.avatarPhoto === 'string' && body.avatarPhoto.startsWith('data:image/') && body.avatarPhoto.length <= 65000
          ? body.avatarPhoto
          : '';
      const badge = typeof body.badge === 'string' ? body.badge.trim().slice(0, 20) : '';
      const rawBadgeLogo = typeof body.badgeLogo === 'string' ? body.badgeLogo.trim() : '';
      const badgeLogo =
        rawBadgeLogo.startsWith('data:image/') && rawBadgeLogo.length <= 35000
          ? rawBadgeLogo
          : !rawBadgeLogo.startsWith('data:')
            ? rawBadgeLogo.slice(0, 10)
            : '';
      const badgeColor = /^#[0-9a-fA-F]{6}$/.test(String(body.badgeColor || '')) ? body.badgeColor : '';
      const selfEntry = {
        peerId,
        name,
        avatarEmoji,
        avatarTone,
        avatarPhoto,
        badge,
        badgeLogo,
        badgeColor,
        muted: Boolean(body.muted),
        deafened: Boolean(body.deafened),
        hasMic: Boolean(body.hasMic),
        speaking: Boolean(body.speaking),
        seenAt: now,
      };

      const rList = await readRoom(redis, roomCode, mem);
      let lockState = await readLock(redis, roomCode, mem);
      const alreadyInRoom = rList.some((p) => p.peerId === peerId);

      if (Array.isArray(lockState?.banned) && lockState.banned.includes(peerId)) {
        return res.status(403).json({
          ok: false,
          banned: true,
          canRequestRejoin: false,
          error: 'Oda kurucusu tarafından bu odadan kalıcı olarak engellendin.',
        });
      }

      if (Array.isArray(lockState?.kicked) && lockState.kicked.includes(peerId)) {
        return res.status(403).json({
          ok: false,
          kicked: true,
          canRequestRejoin: true,
          error: 'Oda kurucusu tarafından odadan çıkarıldın.',
        });
      }

      if (!alreadyInRoom && rList.length >= ROOM_MAX_PEERS) {
        return res.status(429).json({
          ok: false,
          error: `Oda dolu (en fazla ${ROOM_MAX_PEERS} kişi).`,
        });
      }

      if (lockState?.locked && !alreadyInRoom && lockState.hostPeerId !== peerId) {
        return res.status(403).json({
          ok: false,
          roomLocked: true,
          error: 'Oda kurucu tarafından kilitli.',
        });
      }

      if (lockState?.passcodeHash && !alreadyInRoom && lockState.hostPeerId !== peerId) {
        const providedHash = hashPasscode(body.passcode);
        if (!providedHash || providedHash !== lockState.passcodeHash) {
          return res.status(401).json({
            ok: false,
            passcodeRequired: true,
            error: body.passcode ? 'Oda şifresi hatalı.' : 'Bu oda şifre korumalı.',
          });
        }
      }

      if (!lockState && rList.length === 0) {
        const cleanPass = typeof body.passcode === 'string' ? body.passcode.trim().slice(0, 32) : '';
        const initialPassHash = hashPasscode(cleanPass);
        lockState = {
          locked: false,
          passcodeHash: initialPassHash,
          passcodePlain: initialPassHash ? cleanPass : '',
          hostPeerId: peerId,
          kicked: [],
          banned: [],
          joinRequests: [],
          updatedAt: now,
        };
        await writeLock(redis, roomCode, mem, lockState);
      } else if (lockState && !lockState.hostPeerId && rList.length === 0) {
        lockState = { ...lockState, hostPeerId: peerId, updatedAt: now };
        await writeLock(redis, roomCode, mem, lockState);
      }

      const nextRoom = [selfEntry, ...rList.filter((p) => p.peerId !== peerId)].slice(
        0,
        ROOM_MAX_PEERS
      );
      await writeRoom(redis, roomCode, mem, nextRoom);

      // If previous host dropped/timed out, transfer host role to a random active peer
      if (lockState && nextRoom.length > 0 && !nextRoom.some((p) => p.peerId === lockState.hostPeerId)) {
        const randomPeer = nextRoom[Math.floor(Math.random() * nextRoom.length)];
        lockState = {
          ...lockState,
          hostPeerId: randomPeer.peerId,
          updatedAt: now,
        };
        await writeLock(redis, roomCode, mem, lockState);
      }

      const inboxKey = `${INBOX_PREFIX}${peerId}`;
      let signals = [];
      if (redis) {
        const p = redis.pipeline();
        p.lrange(inboxKey, 0, -1);
        p.del(inboxKey);
        const [rawItems] = await p.exec();
        if (Array.isArray(rawItems) && rawItems.length > 0) {
          signals = rawItems
            .map((item) => {
              if (item && typeof item === 'object') return item;
              if (typeof item === 'string') {
                try {
                  return JSON.parse(item);
                } catch {
                  return null;
                }
              }
              return null;
            })
            .filter(Boolean);
        }
      } else {
        signals = mem.inboxes.get(inboxKey) || [];
        mem.inboxes.delete(inboxKey);
      }

      const isHost = lockState ? lockState.hostPeerId === peerId : rList.length === 0;
      return res.status(200).json({
        ok: true,
        peers: nextRoom.filter((p) => p.peerId !== peerId),
        roomLocked: Boolean(lockState?.locked),
        hasPasscode: Boolean(lockState?.passcodeHash),
        hostPasscode: isHost ? lockState?.passcodePlain || '' : '',
        isHost,
        hostPeerId: lockState?.hostPeerId || peerId,
        joinRequests: isHost && Array.isArray(lockState?.joinRequests) ? lockState.joinRequests : [],
        signals,
      });
    }

    if (action === 'request_rejoin') {
      if (!roomCode) return res.status(400).json({ ok: false, error: 'Geçersiz oda kodu.' });
      const lockState = await readLock(redis, roomCode, mem);
      if (!lockState) {
        return res.status(404).json({ ok: false, error: 'Oda artık aktif değil.' });
      }
      if (Array.isArray(lockState.banned) && lockState.banned.includes(peerId)) {
        return res.status(403).json({
          ok: false,
          banned: true,
          error: 'Bu odadan kalıcı olarak engellendin.',
        });
      }
      const cleanName = typeof body.name === 'string' ? body.name.trim().slice(0, 24) || 'Misafir' : 'Misafir';
      const existingReqs = Array.isArray(lockState.joinRequests) ? lockState.joinRequests : [];
      const nextReqs = [
        { peerId, name: cleanName, requestedAt: Date.now() },
        ...existingReqs.filter((r) => r.peerId !== peerId),
      ].slice(0, 12);
      await writeLock(redis, roomCode, mem, {
        ...lockState,
        joinRequests: nextReqs,
        updatedAt: Date.now(),
      });
      return res.status(200).json({ ok: true, status: 'pending' });
    }

    if (action === 'check_rejoin') {
      if (!roomCode) return res.status(400).json({ ok: false, error: 'Geçersiz oda kodu.' });
      const lockState = await readLock(redis, roomCode, mem);
      if (!lockState) return res.status(200).json({ ok: true, status: 'closed' });
      if (Array.isArray(lockState.banned) && lockState.banned.includes(peerId)) {
        return res.status(200).json({ ok: true, status: 'banned' });
      }
      const inKicked = Array.isArray(lockState.kicked) && lockState.kicked.includes(peerId);
      if (!inKicked) {
        return res.status(200).json({ ok: true, status: 'approved' });
      }
      const stillPending =
        Array.isArray(lockState.joinRequests) &&
        lockState.joinRequests.some((r) => r.peerId === peerId);
      return res.status(200).json({ ok: true, status: stillPending ? 'pending' : 'rejected' });
    }

    if (action === 'resolve_rejoin') {
      if (!roomCode) return res.status(400).json({ ok: false, error: 'Geçersiz oda kodu.' });
      const targetPeerId =
        typeof body.targetPeerId === 'string' ? body.targetPeerId.trim().slice(0, 40) : '';
      const decision = typeof body.decision === 'string' ? body.decision : '';
      if (!targetPeerId || !['approve', 'reject_temp', 'reject_perm'].includes(decision)) {
        return res.status(400).json({ ok: false, error: 'Geçersiz istek.' });
      }
      const lockState = await readLock(redis, roomCode, mem);
      if (!lockState || lockState.hostPeerId !== peerId) {
        return res.status(403).json({ ok: false, error: 'Sadece oda kurucusu yönetebilir.' });
      }
      const nextReqs = (lockState.joinRequests || []).filter((r) => r.peerId !== targetPeerId);
      let nextKicked = Array.isArray(lockState.kicked) ? [...lockState.kicked] : [];
      let nextBanned = Array.isArray(lockState.banned) ? [...lockState.banned] : [];

      if (decision === 'approve') {
        nextKicked = nextKicked.filter((id) => id !== targetPeerId);
        nextBanned = nextBanned.filter((id) => id !== targetPeerId);
      } else if (decision === 'reject_perm') {
        nextKicked = nextKicked.filter((id) => id !== targetPeerId);
        nextBanned = Array.from(new Set([...nextBanned, targetPeerId])).slice(-32);
      } else {
        nextKicked = Array.from(new Set([...nextKicked, targetPeerId])).slice(-32);
      }

      await writeLock(redis, roomCode, mem, {
        ...lockState,
        joinRequests: nextReqs,
        kicked: nextKicked,
        banned: nextBanned,
        updatedAt: Date.now(),
      });
      return res.status(200).json({ ok: true, joinRequests: nextReqs });
    }

    if (action === 'lock_room') {
      if (!roomCode) return res.status(400).json({ ok: false, error: 'Geçersiz oda kodu.' });
      const lockState = await readLock(redis, roomCode, mem);
      if (lockState?.hostPeerId && lockState.hostPeerId !== peerId) {
        return res.status(403).json({ ok: false, error: 'Sadece oda kurucusu değiştirebilir.' });
      }
      const nextLocked =
        body.locked !== undefined ? Boolean(body.locked) : Boolean(lockState?.locked);
      const hasPassArg = body.passcode !== undefined;
      const cleanPass = hasPassArg && typeof body.passcode === 'string' ? body.passcode.trim().slice(0, 32) : '';
      const nextPassHash = hasPassArg ? hashPasscode(cleanPass) : lockState?.passcodeHash || '';
      const nextPassPlain = hasPassArg
        ? nextPassHash
          ? cleanPass
          : ''
        : lockState?.passcodePlain || '';
      const updated = {
        ...lockState,
        locked: nextLocked,
        passcodeHash: nextPassHash,
        passcodePlain: nextPassPlain,
        hostPeerId: lockState?.hostPeerId || peerId,
        kicked: Array.isArray(lockState?.kicked) ? lockState.kicked : [],
        banned: Array.isArray(lockState?.banned) ? lockState.banned : [],
        joinRequests: Array.isArray(lockState?.joinRequests) ? lockState.joinRequests : [],
        updatedAt: Date.now(),
      };
      await writeLock(redis, roomCode, mem, updated);
      return res.status(200).json({
        ok: true,
        roomLocked: updated.locked,
        hasPasscode: Boolean(updated.passcodeHash),
        hostPasscode: updated.passcodePlain || '',
      });
    }

    if (action === 'kick') {
      if (!roomCode) return res.status(400).json({ ok: false, error: 'Geçersiz oda kodu.' });
      const targetPeerId =
        typeof body.targetPeerId === 'string' ? body.targetPeerId.trim().slice(0, 40) : '';
      if (!targetPeerId || targetPeerId === peerId) {
        return res.status(400).json({ ok: false, error: 'Geçersiz hedef.' });
      }
      const lockState = await readLock(redis, roomCode, mem);
      if (!lockState || lockState.hostPeerId !== peerId) {
        return res.status(403).json({ ok: false, error: 'Sadece oda kurucusu çıkarabilir.' });
      }
      const kicked = Array.from(new Set([...(lockState.kicked || []), targetPeerId])).slice(-32);
      await writeLock(redis, roomCode, mem, { ...lockState, kicked, updatedAt: Date.now() });
      const rList = await readRoom(redis, roomCode, mem);
      await writeRoom(
        redis,
        roomCode,
        mem,
        rList.filter((p) => p.peerId !== targetPeerId)
      );
      await pushInbox(redis, targetPeerId, mem, {
        fromPeerId: peerId,
        signalType: 'kicked',
        payload: null,
        at: Date.now(),
      });
      return res.status(200).json({ ok: true });
    }

    if (action === 'chat') {
      if (!roomCode) return res.status(400).json({ ok: false, error: 'Geçersiz oda kodu.' });
      const text = typeof body.text === 'string' ? body.text.trim().slice(0, 500) : '';
      const rawFile = body.file && typeof body.file === 'object' ? body.file : null;
      const safeFile =
        rawFile &&
        typeof rawFile.dataUrl === 'string' &&
        rawFile.dataUrl.startsWith('data:') &&
        rawFile.dataUrl.length <= 650_000
          ? {
              name: String(rawFile.name || 'dosya').slice(0, 80),
              mime: String(rawFile.mime || 'application/octet-stream').slice(0, 80),
              size: Number(rawFile.size) || 0,
              dataUrl: rawFile.dataUrl,
            }
          : null;
      if (!text && !safeFile) return res.status(400).json({ ok: false, error: 'Boş mesaj.' });
      const msgId = typeof body.msgId === 'string' ? body.msgId.slice(0, 48) : `${Date.now()}-${peerId}`;
      const fromName = typeof body.fromName === 'string' ? body.fromName.trim().slice(0, 24) : 'Misafir';
      const isReaction = Boolean(body.isReaction);
      const rList = await readRoom(redis, roomCode, mem);
      const targets = rList.filter((p) => p.peerId !== peerId);
      await Promise.all(
        targets.map((p) =>
          pushInbox(redis, p.peerId, mem, {
            fromPeerId: peerId,
            fromName,
            signalType: 'chat_msg',
            payload: { id: msgId, text, file: safeFile, isReaction, ts: Date.now() },
            at: Date.now(),
          })
        )
      );
      return res.status(200).json({ ok: true });
    }

    if (action === 'leave') {
      if (roomCode) {
        const rList = await readRoom(redis, roomCode, mem);
        const nextRoom = rList.filter((p) => p.peerId !== peerId);
        await writeRoom(redis, roomCode, mem, nextRoom);
        if (nextRoom.length === 0) {
          await writeLock(redis, roomCode, mem, null);
        } else {
          const lockState = await readLock(redis, roomCode, mem);
          if (lockState?.hostPeerId === peerId) {
            const randomPeer = nextRoom[Math.floor(Math.random() * nextRoom.length)];
            await writeLock(redis, roomCode, mem, {
              ...lockState,
              hostPeerId: randomPeer.peerId,
              updatedAt: Date.now(),
            });
          }
        }
      }
      return res.status(200).json({ ok: true });
    }

    if (action === 'signal') {
      const toPeerId = typeof body.toPeerId === 'string' ? body.toPeerId.trim().slice(0, 40) : '';
      if (!toPeerId || !/^[a-zA-Z0-9_-]{6,40}$/.test(toPeerId)) {
        return res.status(400).json({ ok: false, error: 'Geçersiz hedef cihaz.' });
      }
      await pushInbox(redis, toPeerId, mem, {
        fromPeerId: peerId,
        fromName: typeof body.fromName === 'string' ? body.fromName.trim().slice(0, 24) : 'Misafir',
        signalType: typeof body.signalType === 'string' ? body.signalType.slice(0, 20) : '',
        payload: body.payload ?? null,
        at: Date.now(),
      });
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ ok: false, error: 'Geçersiz işlem.' });
  } catch {
    return res.status(400).json({ ok: false, error: 'Sinyal işlenemedi.' });
  }
}

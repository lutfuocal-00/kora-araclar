import { checkRateLimit, getClientIp, getRedisClient, hashIp, readJsonBody, resolveBanForRequest, trackDropActivity } from './_lib/store.js';

const NET_PREFIX = 'kora:drop:net:';
const ROOM_PREFIX = 'kora:drop:room:';
const ROOM_LOCK_PREFIX = 'kora:drop:lock:';
const INBOX_PREFIX = 'kora:drop:inbox:';
const PEER_TTL_MS = 35_000;

function getMemDrop() {
  if (!globalThis.__koraDropMem) {
    globalThis.__koraDropMem = {
      nets: new Map(),
      rooms: new Map(),
      locks: new Map(),
      inboxes: new Map(),
    };
  }
  return globalThis.__koraDropMem;
}

async function readRoomLock(redis, roomCode, mem) {
  const key = `${ROOM_LOCK_PREFIX}${roomCode}`;
  if (redis) {
    const raw = await redis.get(key);
    return raw && typeof raw === 'object' ? raw : null;
  }
  return mem.locks.get(key) || null;
}

async function writeRoomLock(redis, roomCode, mem, lockObj) {
  const key = `${ROOM_LOCK_PREFIX}${roomCode}`;
  if (redis) {
    if (!lockObj) {
      await redis.del(key);
    } else {
      await redis.set(key, lockObj, { ex: 3600 });
    }
  } else if (!lockObj) {
    mem.locks.delete(key);
  } else {
    mem.locks.set(key, lockObj);
  }
}

async function readBucket(redis, key, memMap) {
  const now = Date.now();
  let list = [];
  if (redis) {
    const raw = await redis.get(key);
    list = Array.isArray(raw) ? raw : [];
  } else {
    list = memMap.get(key) || [];
  }
  return list.filter((p) => p && p.peerId && now - (p.seenAt || 0) < PEER_TTL_MS);
}

async function writeBucket(redis, key, memMap, list) {
  if (redis) {
    if (list.length === 0) {
      await redis.del(key);
    } else {
      await redis.set(key, list, { ex: 60 });
    }
  } else {
    memMap.set(key, list);
  }
}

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
        error: 'Güvenlik ihlali nedeniyle erişiminiz engellendi. (TCK m.243/244)',
      });
    }

    const rl = await checkRateLimit(`drop:${ipHash}`, 800, 120);
    if (!rl.allowed) {
      return res.status(429).json({ ok: false, error: 'Çok fazla sinyal isteği.' });
    }

    const body = await readJsonBody(req);
    const action = typeof body.action === 'string' ? body.action : '';
    const peerId = typeof body.peerId === 'string' ? body.peerId.trim().slice(0, 40) : '';
    if (!peerId || !/^[a-zA-Z0-9_-]{6,40}$/.test(peerId)) {
      return res.status(400).json({ ok: false, error: 'Geçersiz cihaz kimliği.' });
    }

    const redis = getRedisClient();
    const mem = getMemDrop();
    const rawRoom = typeof body.roomCode === 'string' ? body.roomCode.trim().toUpperCase() : '';
    const roomCode = /^[A-Z0-9]{6,10}$/.test(rawRoom) ? rawRoom : '';

    if (action === 'announce' || action === 'poll') {
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 32) : 'Cihaz';
      const device = typeof body.device === 'string' ? body.device.trim().slice(0, 32) : 'Tarayıcı';
      const discoverNearby = Boolean(body.discoverNearby) && !roomCode;
      const now = Date.now();
      const selfEntry = { peerId, name, device, seenAt: now };

      const netKey = `${NET_PREFIX}${ipHash}`;
      const netList = await readBucket(redis, netKey, mem.nets);
      let nearbyPeers = [];
      if (discoverNearby) {
        const nextNet = [selfEntry, ...netList.filter((p) => p.peerId !== peerId)].slice(0, 20);
        await writeBucket(redis, netKey, mem.nets, nextNet);
        nearbyPeers = nextNet.filter((p) => p.peerId !== peerId);
      } else if (netList.some((p) => p.peerId === peerId)) {
        const cleanedNet = netList.filter((p) => p.peerId !== peerId);
        await writeBucket(redis, netKey, mem.nets, cleanedNet);
      }

      let roomPeers = [];
      let roomLocked = false;
      let isRoomHost = false;
      if (roomCode) {
        // Anti-enumeration: track distinct rooms queried per IP in a 120s window
        const joinBucketKey = `drop-room-probe:${ipHash}:${roomCode}`;
        const probeSeen = await checkRateLimit(joinBucketKey, 1, 120);
        if (probeSeen.allowed) {
          // First time this IP queries this room in 2 min -> count against distinct room budget (max 8 distinct rooms / 2 min)
          const roomBudget = await checkRateLimit(`drop-room-budget:${ipHash}`, 8, 120);
          if (!roomBudget.allowed) {
            return res.status(429).json({
              ok: false,
              error: 'Çok fazla farklı oda kodu denendi. Güvenlik için 2 dakika bekleyin.',
            });
          }
        }
        const roomKey = `${ROOM_PREFIX}${roomCode}`;
        const rList = await readBucket(redis, roomKey, mem.rooms);
        let lockState = await readRoomLock(redis, roomCode, mem);

        const alreadyInRoom = rList.some((p) => p.peerId === peerId);
        if (lockState?.locked && !alreadyInRoom && lockState.hostPeerId !== peerId) {
          return res.status(200).json({
            ok: false,
            roomLocked: true,
            error: 'Bu oda kurucu tarafından kilitlendi. Yeni katılım kapalı.',
          });
        }

        if (!lockState && rList.length === 0) {
          lockState = { locked: false, hostPeerId: peerId, updatedAt: now };
          await writeRoomLock(redis, roomCode, mem, lockState);
          trackDropActivity('sessions').catch(() => {});
        } else if (lockState && !lockState.hostPeerId && rList.length === 0) {
          lockState = { ...lockState, hostPeerId: peerId, updatedAt: now };
          await writeRoomLock(redis, roomCode, mem, lockState);
        }

        roomLocked = Boolean(lockState?.locked);
        isRoomHost = lockState ? lockState.hostPeerId === peerId : rList.length === 0 || rList[0]?.peerId === peerId;

        const nextRoom = [selfEntry, ...rList.filter((p) => p.peerId !== peerId)].slice(0, 12);
        await writeBucket(redis, roomKey, mem.rooms, nextRoom);
        roomPeers = nextRoom.filter((p) => p.peerId !== peerId);
      }

      // Atomik sinyal okuma: lrange + ltrim (arada gelen yeni sinyaller asla silinmez!)
      const inboxKey = `${INBOX_PREFIX}list:${peerId}`;
      let signals = [];
      if (redis) {
        const rawSig = await redis.lrange(inboxKey, 0, -1);
        if (Array.isArray(rawSig) && rawSig.length > 0) {
          signals = rawSig.map((item) => (typeof item === 'string' ? JSON.parse(item) : item));
          await redis.ltrim(inboxKey, rawSig.length, -1);
        }
      } else {
        signals = mem.inboxes.get(inboxKey) || [];
        mem.inboxes.delete(inboxKey);
      }

      return res.status(200).json({
        ok: true,
        nearbyPeers,
        roomPeers,
        roomLocked,
        isRoomHost,
        signals,
      });
    }

    if (action === 'lock_room') {
      if (!roomCode) {
        return res.status(400).json({ ok: false, error: 'Geçersiz oda kodu.' });
      }
      const lockState = await readRoomLock(redis, roomCode, mem);
      if (lockState?.hostPeerId && lockState.hostPeerId !== peerId) {
        return res.status(403).json({ ok: false, error: 'Sadece oda kurucusu odayı kilitleyebilir.' });
      }
      const locked = Boolean(body.locked);
      await writeRoomLock(redis, roomCode, mem, {
        locked,
        hostPeerId: lockState?.hostPeerId || peerId,
        updatedAt: Date.now(),
      });
      return res.status(200).json({ ok: true, roomLocked: locked });
    }

    if (action === 'leave') {
      if (roomCode) {
        const roomKey = `${ROOM_PREFIX}${roomCode}`;
        const rList = await readBucket(redis, roomKey, mem.rooms);
        const nextRoom = rList.filter((p) => p.peerId !== peerId);
        await writeBucket(redis, roomKey, mem.rooms, nextRoom);
        if (nextRoom.length === 0) {
          await writeRoomLock(redis, roomCode, mem, null);
        }
      } else {
        const netKey = `${NET_PREFIX}${ipHash}`;
        const netList = await readBucket(redis, netKey, mem.nets);
        await writeBucket(redis, netKey, mem.nets, netList.filter((p) => p.peerId !== peerId));
      }
      return res.status(200).json({ ok: true });
    }

    if (action === 'signal') {
      if (body?.signal?.type === 'offer') {
        trackDropActivity('offers').catch(() => {});
      }
      const toPeerId = typeof body.toPeerId === 'string' ? body.toPeerId.trim().slice(0, 40) : '';
      if (!toPeerId || !/^[a-zA-Z0-9_-]{6,40}$/.test(toPeerId)) {
        return res.status(400).json({ ok: false, error: 'Geçersiz hedef cihaz.' });
      }
      const msg = {
        fromPeerId: peerId,
        fromName: typeof body.fromName === 'string' ? body.fromName.trim().slice(0, 32) : 'Cihaz',
        fromDevice: typeof body.fromDevice === 'string' ? body.fromDevice.trim().slice(0, 32) : '',
        signalType: typeof body.signalType === 'string' ? body.signalType.slice(0, 20) : '',
        payload: body.payload ?? null,
        at: Date.now(),
      };
      const inboxKey = `${INBOX_PREFIX}list:${toPeerId}`;
      if (redis) {
        await redis.rpush(inboxKey, JSON.stringify(msg));
        await redis.ltrim(inboxKey, -40, -1);
        await redis.expire(inboxKey, 60);
      } else {
        const list = mem.inboxes.get(inboxKey) || [];
        mem.inboxes.set(inboxKey, [...list, msg].slice(-40));
      }
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ ok: false, error: 'Geçersiz işlem.' });
  } catch {
    return res.status(400).json({ ok: false, error: 'Sinyal işlenemedi.' });
  }
}

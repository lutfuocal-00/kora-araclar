import crypto from 'node:crypto';
import { Redis } from '@upstash/redis';
import * as webpush from 'web-push';

const SUGGESTIONS_KEY = 'kora:suggestions:v1';
const INIT_KEY = 'kora:suggestions:initialized:v1';
const ZEROED_KEY = 'kora:suggestions:zeroed:v1';
const SITE_CONFIG_KEY = 'kora:site-config:v1';
const TOOL_STATS_KEY = 'kora:tool-stats:v1';
const DAILY_VISITS_KEY = 'kora:visits:daily:v1';
const DAILY_UNIQUE_PREFIX = 'kora:visitors:unique:';
const GEO_DAILY_PREFIX = 'kora:geo:daily:';
const DEVICE_STATS_KEY = 'kora:device:stats:v1';
const ACTIVE_VISITORS_KEY = 'kora:visitors:active:v1';
const SEARCH_QUERIES_KEY = 'kora:search:queries:v1';
const AUDIT_LOG_KEY = 'kora:admin:audit:v1';
const FEEDBACK_KEY = 'kora:feedback:v1';
const PUSH_SUBS_KEY = 'kora:admin:push-subs:v1';
const FCM_TOKENS_KEY = 'kora:admin:fcm-tokens:v1';
const SECURITY_EVENTS_KEY = 'kora:security:events:v1';
const BANS_KEY = 'kora:security:bans:v1';

export const VALID_TOOL_IDS = new Set([
  'cyberchef',
  'hashjwt',
  'phishing',
  'exif',
  'stego',
  'pdf',
  'secretnote',
  'password',
  'vault',
  'currency',
  'qr',
  'image',
  'color',
  'speedtest',
  'drop',
  'ses',
]);

const DEFAULT_SITE_CONFIG = {
  announcement: {
    enabled: false,
    text: '',
    tone: 'info', // 'info' | 'amber' | 'emerald'
    autoHideSeconds: 8,
    expiresAt: null,
  },
  specialTheme: {
    enabled: false,
    label: '',
    accentColor: '#F59E0B',
  },
  snowEnabled: false,
  snowmanEnabled: false,
  toolOrder: [],
  toolControls: {},
  adminNotifications: {
    onNewVote: true,
    onNewSuggestion: true,
    onNewFeedback: true,
    onVisitorMilestone: true,
    onAdminLogin: true,
    milestoneStep: 10,
  },
  security: {
    autoBanEnabled: true,
    autoBanScope: 'full', // 'full' | 'api'
    autoBanDurationMinutes: 1440,
  },
  voiceControls: {
    musicEnabled: true,
    audiusEnabled: true,
    youtubeEnabled: true,
    disabledSoundboardIds: [],
    extraSoundboardEffects: [],
  },
  socialLimits: {
    dmPerMinute: 25,
    friendReqPerMinute: 10,
    invitePerMinute: 12,
    maxFriends: 50,
  },
  customBadges: [],
};

const SEED_SUGGESTIONS = [
  {
    id: 'seed-pdf-studio',
    title: 'PDF Birleştirme & Sıkıştırma',
    description: 'Dosyaları sunucuya yüklemeden tarayıcı içinde PDF birleştirme, sayfa ayırma ve boyut küçültme.',
    category: 'Günlük Araç',
    votes: 0,
    approved: true,
    status: 'planlandi',
    createdAt: 1795900000000,
  },
  {
    id: 'seed-json-diff',
    title: 'JSON Biçimlendirici & Diff',
    description: 'İki JSON/metin arasındaki farkları yan yana renkli gösterme ve anında doğrulama.',
    category: 'Geliştirici',
    votes: 0,
    approved: true,
    status: 'incelemede',
    createdAt: 1795910000000,
  },
  {
    id: 'seed-steganography',
    title: 'Görsel İçi Gizli Mesaj (Steganografi)',
    description: 'PNG görsellerinin piksellerine şifreli metin gizleme ve okuma aracı.',
    category: 'Siber Güvenlik',
    votes: 0,
    approved: true,
    status: 'incelemede',
    createdAt: 1795920000000,
  },
  {
    id: 'seed-ocr',
    title: 'Görselden Metin Okuma (OCR)',
    description: 'Ekran görüntüsü veya fotoğraftaki yazıları tamamen cihaz içinde metne çevirme.',
    category: 'Günlük Araç',
    votes: 0,
    approved: true,
    status: 'incelemede',
    createdAt: 1795930000000,
  },
];

function getMemoryStore() {
  if (!globalThis.__koraMemoryStore) {
    globalThis.__koraMemoryStore = {
      suggestions: [...SEED_SUGGESTIONS],
      rateLimits: new Map(),
      votedSets: new Map(),
      siteConfig: {
        ...DEFAULT_SITE_CONFIG,
        announcement: { ...DEFAULT_SITE_CONFIG.announcement },
        toolControls: {},
        adminNotifications: { ...DEFAULT_SITE_CONFIG.adminNotifications },
      },
      toolStats: {},
      dailyVisits: {},
      dailyUnique: {},
      geoDaily: {},
      deviceStats: { mobile: 0, desktop: 0, pwa: 0, browser: 0 },
      activeVisitors: {},
      searchQueries: {},
      auditLogs: [],
      feedback: [],
      pushSubs: [],
      fcmTokens: [],
      securityEvents: [],
      bans: {},
    };
  }
  return globalThis.__koraMemoryStore;
}

export function getRedisClient() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return 'unknown-ip';
}

export function hashIp(ip) {
  const salt = process.env.IP_HASH_SALT || process.env.ADMIN_PASSWORD || 'kora-araclar-ip-salt';
  return crypto.createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 24);
}

export async function checkRateLimit(bucketKey, maxRequests, windowSeconds) {
  const redis = getRedisClient();
  if (redis) {
    const key = `kora:rl:${bucketKey}`;
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, windowSeconds);
    }
    return { allowed: count <= maxRequests, remaining: Math.max(0, maxRequests - count) };
  }

  const mem = getMemoryStore();
  const now = Date.now();
  const entry = mem.rateLimits.get(bucketKey);
  if (!entry || now > entry.expiresAt) {
    mem.rateLimits.set(bucketKey, { count: 1, expiresAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: maxRequests - 1 };
  }
  entry.count += 1;
  return { allowed: entry.count <= maxRequests, remaining: Math.max(0, maxRequests - entry.count) };
}

export async function hasIpVoted(suggestionId, ipHash) {
  const redis = getRedisClient();
  if (redis) {
    const isMember = await redis.sismember(`kora:voted:${suggestionId}`, ipHash);
    return Number(isMember) === 1;
  }
  const mem = getMemoryStore();
  const set = mem.votedSets.get(suggestionId);
  return set ? set.has(ipHash) : false;
}

export async function markIpVoted(suggestionId, ipHash) {
  const redis = getRedisClient();
  if (redis) {
    await redis.sadd(`kora:voted:${suggestionId}`, ipHash);
    return;
  }
  const mem = getMemoryStore();
  if (!mem.votedSets.has(suggestionId)) {
    mem.votedSets.set(suggestionId, new Set());
  }
  mem.votedSets.get(suggestionId).add(ipHash);
}

export async function getAllSuggestions() {
  const redis = getRedisClient();
  if (redis) {
    const [raw, initialized, zeroed] = await Promise.all([
      redis.get(SUGGESTIONS_KEY),
      redis.get(INIT_KEY),
      redis.get(ZEROED_KEY),
    ]);
    if (!initialized && !raw) {
      await Promise.all([
        redis.set(SUGGESTIONS_KEY, SEED_SUGGESTIONS),
        redis.set(INIT_KEY, '1'),
        redis.set(ZEROED_KEY, '1'),
      ]);
      return { items: [...SEED_SUGGESTIONS], storageMode: 'redis' };
    }
    let items = Array.isArray(raw) ? raw : [];
    if (!zeroed) {
      items = items.map((item) =>
        item.id?.startsWith('seed-') ? { ...item, votes: 0 } : item
      );
      await Promise.all([
        redis.set(SUGGESTIONS_KEY, items),
        redis.set(ZEROED_KEY, '1'),
        redis.del(
          'kora:voted:seed-pdf-studio',
          'kora:voted:seed-json-diff',
          'kora:voted:seed-steganography',
          'kora:voted:seed-ocr'
        ),
      ]);
    }
    return { items, storageMode: 'redis' };
  }

  const mem = getMemoryStore();
  return { items: [...mem.suggestions], storageMode: 'memory' };
}

export async function saveAllSuggestions(items) {
  const redis = getRedisClient();
  if (redis) {
    await Promise.all([
      redis.set(SUGGESTIONS_KEY, items),
      redis.set(INIT_KEY, '1'),
    ]);
    return;
  }
  const mem = getMemoryStore();
  mem.suggestions = items;
}

export async function getSiteConfig() {
  const redis = getRedisClient();
  if (redis) {
    const raw = await redis.get(SITE_CONFIG_KEY);
    if (raw && typeof raw === 'object') {
      return {
        announcement: { ...DEFAULT_SITE_CONFIG.announcement, ...(raw.announcement || {}) },
        specialTheme: { ...DEFAULT_SITE_CONFIG.specialTheme, ...(raw.specialTheme || {}) },
        snowEnabled: Boolean(raw.snowEnabled),
        snowmanEnabled: Boolean(raw.snowmanEnabled),
        toolOrder: Array.isArray(raw.toolOrder) ? raw.toolOrder.filter((id) => VALID_TOOL_IDS.has(id)) : [],
        toolControls: raw.toolControls && typeof raw.toolControls === 'object' ? raw.toolControls : {},
        adminNotifications: {
          ...DEFAULT_SITE_CONFIG.adminNotifications,
          ...(raw.adminNotifications || {}),
        },
        security: {
          ...DEFAULT_SITE_CONFIG.security,
          ...(raw.security || {}),
        },
        voiceControls: {
          ...DEFAULT_SITE_CONFIG.voiceControls,
          ...(raw.voiceControls || {}),
          disabledSoundboardIds: Array.isArray(raw.voiceControls?.disabledSoundboardIds)
            ? raw.voiceControls.disabledSoundboardIds
            : [],
          extraSoundboardEffects: Array.isArray(raw.voiceControls?.extraSoundboardEffects)
            ? raw.voiceControls.extraSoundboardEffects
            : [],
        },
        socialLimits: {
          ...DEFAULT_SITE_CONFIG.socialLimits,
          ...(raw.socialLimits || {}),
        },
        customBadges: Array.isArray(raw.customBadges) ? raw.customBadges : [],
      };
    }
    return {
      announcement: { ...DEFAULT_SITE_CONFIG.announcement },
      specialTheme: { ...DEFAULT_SITE_CONFIG.specialTheme },
      snowEnabled: false,
      snowmanEnabled: false,
      toolOrder: [],
      toolControls: {},
      adminNotifications: { ...DEFAULT_SITE_CONFIG.adminNotifications },
      security: { ...DEFAULT_SITE_CONFIG.security },
      voiceControls: { ...DEFAULT_SITE_CONFIG.voiceControls },
      socialLimits: { ...DEFAULT_SITE_CONFIG.socialLimits },
      customBadges: [],
    };
  }
  const mem = getMemoryStore();
  return mem.siteConfig;
}

export async function saveSiteConfig(config) {
  const prev = await getSiteConfig();
  const normalized = {
    announcement: {
      enabled: Boolean(config?.announcement?.enabled ?? prev.announcement.enabled),
      text:
        typeof config?.announcement?.text === 'string'
          ? config.announcement.text.trim().slice(0, 220)
          : prev.announcement.text,
      tone: ['info', 'amber', 'emerald'].includes(config?.announcement?.tone)
        ? config.announcement.tone
        : prev.announcement.tone,
      autoHideSeconds:
        config?.announcement?.autoHideSeconds !== undefined
          ? Math.max(0, Math.min(60, Number(config.announcement.autoHideSeconds) || 0))
          : Number(prev.announcement.autoHideSeconds ?? 8),
      expiresAt:
        config?.announcement?.expiresAt === null
          ? null
          : Number(config?.announcement?.expiresAt) > 0
            ? Number(config.announcement.expiresAt)
            : (prev.announcement.expiresAt ?? null),
    },
    specialTheme: {
      enabled: Boolean(config?.specialTheme?.enabled ?? prev.specialTheme?.enabled),
      label:
        typeof config?.specialTheme?.label === 'string'
          ? config.specialTheme.label.trim().slice(0, 48)
          : (prev.specialTheme?.label || ''),
      accentColor: /^#[0-9a-fA-F]{6}$/.test(String(config?.specialTheme?.accentColor || ''))
        ? config.specialTheme.accentColor
        : (prev.specialTheme?.accentColor || '#F59E0B'),
    },
    snowEnabled:
      config?.snowEnabled !== undefined
        ? Boolean(config.snowEnabled)
        : Boolean(prev.snowEnabled),
    snowmanEnabled:
      config?.snowmanEnabled !== undefined
        ? Boolean(config.snowmanEnabled)
        : Boolean(prev.snowmanEnabled),
    toolOrder: Array.isArray(config?.toolOrder)
      ? config.toolOrder.filter((id) => VALID_TOOL_IDS.has(id))
      : Array.isArray(prev.toolOrder)
        ? prev.toolOrder
        : [],
    toolControls:
      config?.toolControls && typeof config.toolControls === 'object'
        ? config.toolControls
        : prev.toolControls,
    adminNotifications: {
      ...DEFAULT_SITE_CONFIG.adminNotifications,
      ...prev.adminNotifications,
      ...(config?.adminNotifications && typeof config.adminNotifications === 'object'
        ? config.adminNotifications
        : {}),
    },
    security: {
      autoBanEnabled:
        config?.security?.autoBanEnabled !== undefined
          ? Boolean(config.security.autoBanEnabled)
          : (prev.security?.autoBanEnabled ?? true),
      autoBanScope: ['full', 'api'].includes(config?.security?.autoBanScope)
        ? config.security.autoBanScope
        : (prev.security?.autoBanScope || 'full'),
      autoBanDurationMinutes:
        config?.security?.autoBanDurationMinutes !== undefined
          ? Math.max(0, Math.min(525600, Number(config.security.autoBanDurationMinutes) || 0))
          : Number(prev.security?.autoBanDurationMinutes ?? 1440),
    },
    voiceControls: {
      musicEnabled:
        config?.voiceControls?.musicEnabled !== undefined
          ? Boolean(config.voiceControls.musicEnabled)
          : (prev.voiceControls?.musicEnabled ?? true),
      audiusEnabled:
        config?.voiceControls?.audiusEnabled !== undefined
          ? Boolean(config.voiceControls.audiusEnabled)
          : (prev.voiceControls?.audiusEnabled ?? true),
      youtubeEnabled:
        config?.voiceControls?.youtubeEnabled !== undefined
          ? Boolean(config.voiceControls.youtubeEnabled)
          : (prev.voiceControls?.youtubeEnabled ?? true),
      disabledSoundboardIds: Array.isArray(config?.voiceControls?.disabledSoundboardIds)
        ? config.voiceControls.disabledSoundboardIds
            .map((id) => String(id || '').trim().slice(0, 40))
            .filter(Boolean)
            .slice(0, 24)
        : (prev.voiceControls?.disabledSoundboardIds || []),
      extraSoundboardEffects: Array.isArray(config?.voiceControls?.extraSoundboardEffects)
        ? config.voiceControls.extraSoundboardEffects
            .filter((item) => item && item.id && item.label && item.dataUrl && String(item.dataUrl).length < 400_000)
            .slice(0, 12)
            .map((item) => ({
              id: String(item.id).trim().slice(0, 40),
              label: String(item.label).trim().slice(0, 24),
              emoji: String(item.emoji || '🔊').trim().slice(0, 8),
              dataUrl: String(item.dataUrl),
            }))
        : (prev.voiceControls?.extraSoundboardEffects || []),
    },
    socialLimits: {
      dmPerMinute:
        config?.socialLimits?.dmPerMinute !== undefined
          ? Math.max(2, Math.min(120, Number(config.socialLimits.dmPerMinute) || 25))
          : Number(prev.socialLimits?.dmPerMinute ?? 25),
      friendReqPerMinute:
        config?.socialLimits?.friendReqPerMinute !== undefined
          ? Math.max(1, Math.min(60, Number(config.socialLimits.friendReqPerMinute) || 10))
          : Number(prev.socialLimits?.friendReqPerMinute ?? 10),
      invitePerMinute:
        config?.socialLimits?.invitePerMinute !== undefined
          ? Math.max(1, Math.min(60, Number(config.socialLimits.invitePerMinute) || 12))
          : Number(prev.socialLimits?.invitePerMinute ?? 12),
      maxFriends:
        config?.socialLimits?.maxFriends !== undefined
          ? Math.max(5, Math.min(200, Number(config.socialLimits.maxFriends) || 50))
          : Number(prev.socialLimits?.maxFriends ?? 50),
    },
    customBadges: Array.isArray(config?.customBadges)
      ? config.customBadges
          .filter((b) => b && b.id && b.label && String(b.logo || '').length <= 35000)
          .slice(0, 24)
          .map((b) => ({
            id: String(b.id).trim().slice(0, 40),
            label: String(b.label).trim().slice(0, 20),
            logo: String(b.logo || '✦').trim(),
            color: /^#[0-9a-fA-F]{6}$/.test(String(b.color || '')) ? b.color : '#f59e0b',
          }))
      : (prev.customBadges || []),
  };
  const redis = getRedisClient();
  if (redis) {
    await redis.set(SITE_CONFIG_KEY, normalized);
    return normalized;
  }
  const mem = getMemoryStore();
  mem.siteConfig = normalized;
  return normalized;
}

export async function incrementToolStat(toolId) {
  if (!VALID_TOOL_IDS.has(toolId)) return 0;
  const redis = getRedisClient();
  if (redis) {
    const next = await redis.hincrby(TOOL_STATS_KEY, toolId, 1);
    return Number(next) || 0;
  }
  const mem = getMemoryStore();
  mem.toolStats[toolId] = (Number(mem.toolStats[toolId]) || 0) + 1;
  return mem.toolStats[toolId];
}

export async function getToolStats() {
  const redis = getRedisClient();
  if (redis) {
    const raw = await redis.hgetall(TOOL_STATS_KEY);
    const out = {};
    for (const id of VALID_TOOL_IDS) {
      out[id] = Number(raw?.[id]) || 0;
    }
    return out;
  }
  const mem = getMemoryStore();
  const out = {};
  for (const id of VALID_TOOL_IDS) {
    out[id] = Number(mem.toolStats[id]) || 0;
  }
  return out;
}

function getTurkeyDateKey(offsetDays = 0) {
  const now = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export async function recordDailyVisit(ipHash, { city = '', country = '', deviceType = '', isPwa = false } = {}) {
  const today = getTurkeyDateKey(0);
  const cleanCountry = String(country || '').trim().toUpperCase().slice(0, 8);
  let cleanCity = '';
  try {
    cleanCity = decodeURIComponent(String(city || '').trim()).slice(0, 48);
  } catch {
    cleanCity = String(city || '').trim().slice(0, 48);
  }
  const geoLabel =
    cleanCity && cleanCountry
      ? `${cleanCity} · ${cleanCountry}`
      : cleanCity || cleanCountry || 'Bilinmeyen';
  const devField = deviceType === 'mobile' ? 'mobile' : deviceType === 'desktop' ? 'desktop' : '';
  const modeField = isPwa ? 'pwa' : 'browser';

  const redis = getRedisClient();
  if (redis) {
    const uniqueKey = `${DAILY_UNIQUE_PREFIX}${today}`;
    const geoKey = `${GEO_DAILY_PREFIX}${today}`;
    await Promise.all([
      redis.hincrby(DAILY_VISITS_KEY, today, 1),
      ipHash ? redis.sadd(uniqueKey, ipHash) : Promise.resolve(),
      ipHash ? redis.expire(uniqueKey, 14 * 86400) : Promise.resolve(),
      redis.hincrby(geoKey, geoLabel, 1),
      redis.expire(geoKey, 14 * 86400),
      devField ? redis.hincrby(DEVICE_STATS_KEY, devField, 1) : Promise.resolve(),
      redis.hincrby(DEVICE_STATS_KEY, modeField, 1),
    ]);
    return;
  }
  const mem = getMemoryStore();
  mem.dailyVisits[today] = (Number(mem.dailyVisits[today]) || 0) + 1;
  if (ipHash) {
    if (!mem.dailyUnique[today]) mem.dailyUnique[today] = new Set();
    mem.dailyUnique[today].add(ipHash);
  }
  if (!mem.geoDaily[today]) mem.geoDaily[today] = {};
  mem.geoDaily[today][geoLabel] = (Number(mem.geoDaily[today][geoLabel]) || 0) + 1;
  if (devField) mem.deviceStats[devField] = (Number(mem.deviceStats[devField]) || 0) + 1;
  mem.deviceStats[modeField] = (Number(mem.deviceStats[modeField]) || 0) + 1;
}

export async function getVisitorStats(days = 7) {
  const dateKeys = Array.from({ length: days }, (_, i) => getTurkeyDateKey(-(days - 1 - i)));
  const todayDate = dateKeys[dateKeys.length - 1];
  const yesterdayDate = dateKeys[dateKeys.length - 2] || todayDate;
  const redis = getRedisClient();

  const sortGeo = (rawGeo) =>
    Object.entries(rawGeo || {})
      .map(([label, count]) => ({ label, count: Number(count) || 0 }))
      .filter((g) => g.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

  if (redis) {
    const [visitsRaw, geoTodayRaw, deviceRaw, activeNow, ...uniqueCounts] = await Promise.all([
      redis.hgetall(DAILY_VISITS_KEY),
      redis.hgetall(`${GEO_DAILY_PREFIX}${todayDate}`),
      redis.hgetall(DEVICE_STATS_KEY),
      getActiveVisitorCount(),
      ...dateKeys.map((d) => redis.scard(`${DAILY_UNIQUE_PREFIX}${d}`)),
    ]);
    const dailyHistory = dateKeys.map((d, idx) => ({
      date: d,
      visits: Number(visitsRaw?.[d]) || 0,
      unique: Number(uniqueCounts[idx]) || 0,
    }));
    const today = dailyHistory[dailyHistory.length - 1];
    const yesterday = dailyHistory[dailyHistory.length - 2] || today;
    return {
      todayDate,
      todayUnique: today.unique,
      todayVisits: today.visits,
      yesterdayUnique: yesterday.unique,
      yesterdayVisits: yesterday.visits,
      activeNow,
      dailyHistory,
      topGeoToday: sortGeo(geoTodayRaw),
      deviceStats: {
        mobile: Number(deviceRaw?.mobile) || 0,
        desktop: Number(deviceRaw?.desktop) || 0,
        pwa: Number(deviceRaw?.pwa) || 0,
        browser: Number(deviceRaw?.browser) || 0,
      },
    };
  }

  const mem = getMemoryStore();
  const dailyHistory = dateKeys.map((d) => ({
    date: d,
    visits: Number(mem.dailyVisits[d]) || 0,
    unique: mem.dailyUnique[d] instanceof Set ? mem.dailyUnique[d].size : 0,
  }));
  const today = dailyHistory[dailyHistory.length - 1];
  const yesterday = dailyHistory[dailyHistory.length - 2] || today;
  const activeNow = await getActiveVisitorCount();
  return {
    todayDate,
    todayUnique: today.unique,
    todayVisits: today.visits,
    yesterdayUnique: yesterday.unique,
    yesterdayVisits: yesterday.visits,
    activeNow,
    dailyHistory,
    topGeoToday: sortGeo(mem.geoDaily[todayDate]),
    deviceStats: {
      mobile: Number(mem.deviceStats?.mobile) || 0,
      desktop: Number(mem.deviceStats?.desktop) || 0,
      pwa: Number(mem.deviceStats?.pwa) || 0,
      browser: Number(mem.deviceStats?.browser) || 0,
    },
  };
}

export async function recordActiveVisitor(ipHash) {
  if (!ipHash) return;
  const now = Date.now();
  const cutoff = now - 5 * 60 * 1000;
  const redis = getRedisClient();
  if (redis) {
    await Promise.all([
      redis.zadd(ACTIVE_VISITORS_KEY, { score: now, member: ipHash }),
      redis.zremrangebyscore(ACTIVE_VISITORS_KEY, 0, cutoff),
    ]);
    return;
  }
  const mem = getMemoryStore();
  mem.activeVisitors[ipHash] = now;
  for (const [k, ts] of Object.entries(mem.activeVisitors)) {
    if (ts < cutoff) delete mem.activeVisitors[k];
  }
}

export async function getActiveVisitorCount() {
  const cutoff = Date.now() - 5 * 60 * 1000;
  const redis = getRedisClient();
  if (redis) {
    await redis.zremrangebyscore(ACTIVE_VISITORS_KEY, 0, cutoff);
    return Number(await redis.zcard(ACTIVE_VISITORS_KEY)) || 0;
  }
  const mem = getMemoryStore();
  let count = 0;
  for (const [k, ts] of Object.entries(mem.activeVisitors)) {
    if (ts >= cutoff) count += 1;
    else delete mem.activeVisitors[k];
  }
  return count;
}

export async function recordSearchQuery(rawQuery) {
  const q = String(rawQuery || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, ' ')
    .slice(0, 48);
  if (q.length < 2) return;
  const redis = getRedisClient();
  if (redis) {
    await redis.hincrby(SEARCH_QUERIES_KEY, q, 1);
    return;
  }
  const mem = getMemoryStore();
  mem.searchQueries[q] = (Number(mem.searchQueries[q]) || 0) + 1;
}

export async function getTopSearchQueries(limit = 12) {
  const redis = getRedisClient();
  const raw = redis ? await redis.hgetall(SEARCH_QUERIES_KEY) : getMemoryStore().searchQueries;
  return Object.entries(raw || {})
    .map(([query, count]) => ({ query, count: Number(count) || 0 }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export async function getAuditLogs() {
  const redis = getRedisClient();
  if (redis) {
    const raw = await redis.get(AUDIT_LOG_KEY);
    return Array.isArray(raw) ? raw : [];
  }
  const mem = getMemoryStore();
  return [...mem.auditLogs];
}

export async function appendAuditLog(entry) {
  const nextEntry = {
    id: crypto.randomUUID().slice(0, 8),
    type: entry.type || 'info',
    detail: entry.detail || '',
    ipHash: entry.ipHash || '',
    ts: Date.now(),
  };
  const redis = getRedisClient();
  if (redis) {
    const prev = await getAuditLogs();
    const updated = [nextEntry, ...prev].slice(0, 25);
    await redis.set(AUDIT_LOG_KEY, updated);
    return updated;
  }
  const mem = getMemoryStore();
  mem.auditLogs = [nextEntry, ...mem.auditLogs].slice(0, 25);
  return mem.auditLogs;
}

export async function clearAuditLogs() {
  const redis = getRedisClient();
  if (redis) {
    await redis.set(AUDIT_LOG_KEY, []);
    return [];
  }
  const mem = getMemoryStore();
  mem.auditLogs = [];
  return [];
}

export async function getFeedbackItems() {
  const redis = getRedisClient();
  if (redis) {
    const raw = await redis.get(FEEDBACK_KEY);
    return Array.isArray(raw) ? raw : [];
  }
  const mem = getMemoryStore();
  return [...mem.feedback];
}

export async function saveFeedbackItems(items) {
  const redis = getRedisClient();
  if (redis) {
    await redis.set(FEEDBACK_KEY, items);
    return items;
  }
  const mem = getMemoryStore();
  mem.feedback = items;
  return items;
}

export async function getAdminPushSubs() {
  const redis = getRedisClient();
  if (redis) {
    const raw = await redis.get(PUSH_SUBS_KEY);
    return Array.isArray(raw) ? raw : [];
  }
  const mem = getMemoryStore();
  return [...mem.pushSubs];
}

export async function saveAdminPushSubs(subs) {
  const redis = getRedisClient();
  if (redis) {
    await redis.set(PUSH_SUBS_KEY, subs);
    return subs;
  }
  const mem = getMemoryStore();
  mem.pushSubs = subs;
  return subs;
}

export async function getAdminFcmTokens() {
  const redis = getRedisClient();
  if (redis) {
    const raw = await redis.get(FCM_TOKENS_KEY);
    return Array.isArray(raw) ? raw : [];
  }
  const mem = getMemoryStore();
  return [...mem.fcmTokens];
}

export async function saveAdminFcmTokens(tokens) {
  const redis = getRedisClient();
  if (redis) {
    await redis.set(FCM_TOKENS_KEY, tokens);
    return tokens;
  }
  const mem = getMemoryStore();
  mem.fcmTokens = tokens;
  return tokens;
}

async function getFcmAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  ).toString('base64url');
  const unsigned = `${header}.${claim}`;
  const signature = crypto
    .createSign('RSA-SHA256')
    .update(unsigned)
    .sign(serviceAccount.private_key, 'base64url');

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.access_token || null;
}

async function sendFcmMessages({ title, body, url }) {
  const rawSa = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!rawSa) return 0;

  const tokens = await getAdminFcmTokens();
  if (!tokens.length) return 0;

  let sa;
  try {
    sa = JSON.parse(rawSa);
  } catch {
    return 0;
  }
  if (!sa?.project_id || !sa?.client_email || !sa?.private_key) return 0;

  const accessToken = await getFcmAccessToken(sa);
  if (!accessToken) return 0;

  const endpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;
  const alive = [];
  let sent = 0;

  await Promise.all(
    tokens.map(async (token) => {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token,
              notification: { title, body },
              data: { url: url || '/admin.html' },
              android: {
                priority: 'HIGH',
                notification: {
                  channel_id: 'kora_admin_alerts',
                  sound: 'default',
                },
              },
            },
          }),
        });
        if (res.ok) {
          alive.push(token);
          sent += 1;
        } else if (res.status !== 404 && res.status !== 400) {
          alive.push(token);
        }
      } catch {
        alive.push(token);
      }
    })
  );

  if (alive.length !== tokens.length) {
    await saveAdminFcmTokens(alive);
  }
  return sent;
}

export async function sendAdminPush(eventType, { title, body, url = '/admin.html', force = false }) {
  try {
    if (!force && eventType) {
      const cfg = await getSiteConfig();
      if (!cfg.adminNotifications?.[eventType]) {
        return { sent: 0, skipped: 'disabled' };
      }
    }

    let sent = 0;

    // 1) Native Android FCM
    sent += await sendFcmMessages({ title, body, url });

    // 2) Web Push (browser / PWA)
    const pub = process.env.VAPID_PUBLIC_KEY;
    const priv = process.env.VAPID_PRIVATE_KEY;
    if (pub && priv) {
      const subs = await getAdminPushSubs();
      if (subs.length) {
        webpush.setVapidDetails('mailto:admin@kora-araclar.vercel.app', pub, priv);
        const payload = JSON.stringify({ title, body, url });
        const alive = [];
        await Promise.all(
          subs.map(async (sub) => {
            try {
              await webpush.sendNotification(sub, payload, { urgency: 'high', TTL: 86400 });
              alive.push(sub);
              sent += 1;
            } catch (err) {
              const code = err?.statusCode;
              if (code !== 404 && code !== 410) {
                alive.push(sub);
              }
            }
          })
        );
        if (alive.length !== subs.length) {
          await saveAdminPushSubs(alive);
        }
      }
    }

    return { sent };
  } catch {
    return { sent: 0, error: true };
  }
}

export function verifyAdminPassword(req) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    return { ok: false, notConfigured: true };
  }
  const provided = req.headers['x-admin-password'];
  if (typeof provided !== 'string' || !provided) {
    return { ok: false, notConfigured: false };
  }
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    return { ok: false, notConfigured: false };
  }
  return { ok: crypto.timingSafeEqual(a, b), notConfigured: false };
}

export function readJsonBody(req, maxBytes = 32 * 1024) {
  if (req.body && typeof req.body === 'object') {
    if (Buffer.byteLength(JSON.stringify(req.body), 'utf8') > maxBytes) {
      return Promise.reject(new Error('Body too large'));
    }
    return Promise.resolve(req.body);
  }
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > maxBytes) {
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

export function analyzeSuspiciousInput(rawText, { maskPlain = false } = {}) {
  const str = typeof rawText === 'string' ? rawText.trim() : '';
  if (!str) {
    return { suspicious: false, category: 'Boş Girdi', preview: '(boş)' };
  }

  const sqliPattern =
    /(\b(union|select|insert|update|delete|drop|alter|exec|execute)\b\s+.*(\bfrom\b|\binto\b|\btable\b|\bwhere\b|\bset\b))|('|\b1\s*=\s*1\b|\bor\b\s+1\s*=\s*1|--\s|\/\*|\bsleep\s*\(|\bbenchmark\s*\()/i;
  const xssPattern = /(<script|javascript:|onerror\s*=|onload\s*=|<iframe|<svg[^>]*on\w+=)/i;
  const traversalPattern = /(\.\.\/|\.\.\\|\/etc\/passwd|\bcmd\.exe\b|\bpowershell\b|\beval\s*\()/i;

  let category = 'Hatalı Deneme';
  let suspicious = false;

  if (sqliPattern.test(str)) {
    category = 'SQLi Denemesi';
    suspicious = true;
  } else if (xssPattern.test(str)) {
    category = 'XSS Denemesi';
    suspicious = true;
  } else if (traversalPattern.test(str)) {
    category = 'Enjeksiyon / Tarama';
    suspicious = true;
  }

  let preview = str.slice(0, 80);
  if (maskPlain && !suspicious) {
    const head = str.slice(0, Math.min(2, str.length));
    preview = `${head}${'*'.repeat(Math.min(6, Math.max(2, str.length - head.length)))} (${str.length} krk)`;
  }

  return { suspicious, category, preview };
}

export async function getSecurityEvents() {
  const redis = getRedisClient();
  if (redis) {
    const raw = await redis.get(SECURITY_EVENTS_KEY);
    return Array.isArray(raw) ? raw : [];
  }
  const mem = getMemoryStore();
  return [...mem.securityEvents];
}

export async function recordSecurityEvent({
  type = 'auth_fail',
  ipHash = '',
  country = '',
  city = '',
  device = '',
  category = 'Şüpheli İşlem',
  preview = '',
  target = '',
}) {
  const entry = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    type,
    ipHash: String(ipHash || ''),
    country: String(country || '').slice(0, 12),
    city: String(city || '').slice(0, 48),
    device: String(device || '').slice(0, 48),
    category: String(category || '').slice(0, 40),
    preview: String(preview || '').slice(0, 90),
    target: String(target || '').slice(0, 40),
    at: Date.now(),
  };

  const redis = getRedisClient();
  if (redis) {
    const existing = await getSecurityEvents();
    const next = [entry, ...existing].slice(0, 80);
    await redis.set(SECURITY_EVENTS_KEY, next);
    return next;
  }
  const mem = getMemoryStore();
  mem.securityEvents = [entry, ...mem.securityEvents].slice(0, 80);
  return [...mem.securityEvents];
}

export async function clearSecurityEvents() {
  const redis = getRedisClient();
  if (redis) {
    await redis.set(SECURITY_EVENTS_KEY, []);
    return [];
  }
  const mem = getMemoryStore();
  mem.securityEvents = [];
  return [];
}

async function readBansMap() {
  const redis = getRedisClient();
  if (redis) {
    const raw = await redis.get(BANS_KEY);
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }
  const mem = getMemoryStore();
  return { ...mem.bans };
}

async function writeBansMap(map) {
  const redis = getRedisClient();
  if (redis) {
    await redis.set(BANS_KEY, map);
    return;
  }
  const mem = getMemoryStore();
  mem.bans = map;
}

export async function getActiveBan(ipHash) {
  if (!ipHash) return null;
  const map = await readBansMap();
  const entry = map[ipHash];
  if (!entry) return null;
  if (entry.expiresAt && entry.expiresAt <= Date.now()) {
    delete map[ipHash];
    await writeBansMap(map);
    return null;
  }
  return entry;
}

function formatDeviceHint(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^(iOS|Android|Windows|Mac|Linux|Bilinmeyen Cihaz)$/i.test(val)) return val;
  if (/iPhone|iPad|iPod/i.test(val)) return 'iOS';
  if (/Android/i.test(val)) return 'Android';
  if (/Windows/i.test(val)) return 'Windows';
  if (/Macintosh|Mac OS/i.test(val)) return 'Mac';
  if (/Linux/i.test(val)) return 'Linux';
  return val.slice(0, 48);
}

export async function listActiveBans() {
  const map = await readBansMap();
  const now = Date.now();
  let changed = false;
  const list = [];
  for (const [key, entry] of Object.entries(map)) {
    if (!entry || (entry.expiresAt && entry.expiresAt <= now)) {
      delete map[key];
      changed = true;
      continue;
    }
    list.push(entry);
  }
  if (changed) {
    await writeBansMap(map);
  }
  if (list.some((item) => !item.device || (!item.country && !item.city))) {
    const events = await getSecurityEvents();
    const metaByHash = new Map();
    for (const ev of events) {
      if (!ev?.ipHash) continue;
      const prevMeta = metaByHash.get(ev.ipHash) || {};
      metaByHash.set(ev.ipHash, {
        device: prevMeta.device || ev.device || '',
        country: prevMeta.country || ev.country || '',
        city: prevMeta.city || ev.city || '',
      });
    }
    for (let i = 0; i < list.length; i += 1) {
      const meta = metaByHash.get(list[i].ipHash);
      if (meta) {
        list[i] = {
          ...list[i],
          device: formatDeviceHint(list[i].device || meta.device || ''),
          country: list[i].country || meta.country || '',
          city: decodeGeoCity(list[i].city || meta.city || ''),
        };
      } else {
        list[i] = {
          ...list[i],
          device: formatDeviceHint(list[i].device || ''),
          city: decodeGeoCity(list[i].city || ''),
        };
      }
    }
  } else {
    for (let i = 0; i < list.length; i += 1) {
      list[i] = {
        ...list[i],
        device: formatDeviceHint(list[i].device || ''),
        city: decodeGeoCity(list[i].city || ''),
      };
    }
  }
  return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function decodeGeoCity(city) {
  const raw = String(city || '').trim();
  if (!raw) return '';
  try {
    return decodeURIComponent(raw).slice(0, 48);
  } catch {
    return raw.slice(0, 48);
  }
}

export async function banIpHash({
  ipHash,
  scope = 'api',
  durationMinutes = 1440,
  reason = '',
  category = '',
  target = '',
  device = '',
  country = '',
  city = '',
  auto = false,
}) {
  if (!ipHash) return [];
  const map = await readBansMap();
  const prev = map[ipHash] || {};
  let resolvedDevice = String(device || prev.device || '').trim();
  let resolvedCountry = String(country || prev.country || '').trim();
  let resolvedCity = decodeGeoCity(city || prev.city || '');
  if (!resolvedDevice || (!resolvedCountry && !resolvedCity)) {
    const events = await getSecurityEvents();
    const match = events.find(
      (ev) => ev?.ipHash === ipHash && (ev?.device || ev?.country || ev?.city)
    );
    if (match) {
      if (!resolvedDevice && match.device) resolvedDevice = match.device;
      if (!resolvedCountry && match.country) resolvedCountry = match.country;
      if (!resolvedCity && match.city) resolvedCity = decodeGeoCity(match.city);
    }
  }
  const dur = Number(durationMinutes);
  map[ipHash] = {
    ipHash,
    scope: scope === 'full' ? 'full' : 'api',
    expiresAt: Number.isFinite(dur) && dur > 0 ? Date.now() + dur * 60_000 : null,
    reason: String(reason || 'Yetkisiz erişim / şüpheli işlem').slice(0, 140),
    category: String(category || prev.category || '').slice(0, 60),
    target: String(target || prev.target || '').slice(0, 60),
    device: formatDeviceHint(resolvedDevice).slice(0, 48),
    country: resolvedCountry.slice(0, 12),
    city: resolvedCity.slice(0, 48),
    auto: Boolean(auto),
    createdAt: prev.createdAt || Date.now(),
    adminMessage: prev.adminMessage || '',
    adminMessageAt: prev.adminMessageAt || null,
    appealMessage: prev.appealMessage || '',
    appealAt: prev.appealAt || null,
  };
  await writeBansMap(map);
  return listActiveBans();
}

export async function autoBanIfEnabled({
  ipHash,
  reason = '',
  category = '',
  target = '',
  device = '',
  country = '',
  city = '',
}) {
  if (!ipHash) return null;
  const cfg = await getSiteConfig();
  const sec = cfg?.security || DEFAULT_SITE_CONFIG.security;
  if (sec.autoBanEnabled === false) return null;
  const scope = sec.autoBanScope === 'api' ? 'api' : 'full';
  const durationMinutes = Number.isFinite(Number(sec.autoBanDurationMinutes))
    ? Number(sec.autoBanDurationMinutes)
    : 1440;
  await banIpHash({
    ipHash,
    scope,
    durationMinutes,
    reason,
    category,
    target,
    device,
    country,
    city,
    auto: true,
  });
  const loc = [decodeGeoCity(city), String(country || '').trim()].filter(Boolean).join(', ');
  await appendAuditLog({
    type: 'security',
    detail: `Oto-Ban: ${ipHash.slice(0, 8)}${device ? ` (${device})` : ''}${loc ? ` [${loc}]` : ''} (${scope === 'full' ? 'Tam Engel' : 'Yarım Yetki'}) — ${reason}`,
    ipHash,
  });
  await sendAdminPush('onAdminLogin', {
    title: '⛔ Otomatik Ban Uygulandı',
    body: `${ipHash.slice(0, 8)}${device ? ` · ${device}` : ''}${loc ? ` · ${loc}` : ''} (${scope === 'full' ? 'Tam Engel' : 'Yarım Yetki'}) — ${reason}`,
    url: '/admin.html',
  });
  return getActiveBan(ipHash);
}

export async function updateBanScope(ipHash, scope) {
  if (!ipHash) return listActiveBans();
  const map = await readBansMap();
  if (map[ipHash]) {
    map[ipHash] = {
      ...map[ipHash],
      scope: scope === 'full' ? 'full' : 'api',
    };
    await writeBansMap(map);
  }
  return listActiveBans();
}

export async function updateBanDuration(
  ipHash,
  { deltaMinutes = null, durationMinutes = null, permanent = false } = {}
) {
  if (!ipHash) return listActiveBans();
  const map = await readBansMap();
  const entry = map[ipHash];
  if (!entry) return listActiveBans();

  let nextExpiresAt = entry.expiresAt ?? null;
  if (permanent || durationMinutes === 0 || durationMinutes === null && deltaMinutes === null) {
    nextExpiresAt = null;
  } else if (deltaMinutes !== null && Number.isFinite(Number(deltaMinutes))) {
    const delta = Number(deltaMinutes);
    const now = Date.now();
    const base = entry.expiresAt && entry.expiresAt > now ? entry.expiresAt : now;
    nextExpiresAt = Math.max(now + 60_000, base + delta * 60_000);
  } else if (durationMinutes !== null && Number.isFinite(Number(durationMinutes))) {
    const dur = Number(durationMinutes);
    nextExpiresAt = dur > 0 ? Date.now() + dur * 60_000 : null;
  }

  map[ipHash] = {
    ...entry,
    expiresAt: nextExpiresAt,
  };
  await writeBansMap(map);
  return listActiveBans();
}

export async function setBanAdminMessage(ipHash, message) {
  if (!ipHash) return listActiveBans();
  const map = await readBansMap();
  if (map[ipHash]) {
    const clean = typeof message === 'string' ? message.trim().slice(0, 400) : '';
    map[ipHash] = {
      ...map[ipHash],
      adminMessage: clean,
      adminMessageAt: clean ? Date.now() : null,
      ...(clean ? {} : { appealMessage: '', appealAt: null }),
    };
    await writeBansMap(map);
  }
  return listActiveBans();
}

export async function submitBanAppeal(ipHash, appealText) {
  if (!ipHash) return null;
  const map = await readBansMap();
  const entry = map[ipHash];
  if (!entry || !entry.adminMessage) return null;
  const clean = typeof appealText === 'string' ? appealText.trim().slice(0, 400) : '';
  if (!clean) return null;
  map[ipHash] = {
    ...entry,
    appealMessage: clean,
    appealAt: Date.now(),
  };
  await writeBansMap(map);
  await appendAuditLog({
    type: 'security',
    detail: `Ban savunması geldi (${ipHash.slice(0, 8)}): ${clean.slice(0, 80)}`,
    ipHash,
  });
  return map[ipHash];
}

export async function unbanIpHash(ipHash) {
  if (!ipHash) return listActiveBans();
  const map = await readBansMap();
  if (map[ipHash]) {
    delete map[ipHash];
    await writeBansMap(map);
  }
  return listActiveBans();
}

function parseCookieValue(cookieHeader, name) {
  if (typeof cookieHeader !== 'string' || !cookieHeader) return '';
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return '';
}

export async function resolveBanForRequest(req, res, currentIpHash) {
  const refHash = parseCookieValue(req.headers.cookie, 'kora_ban_ref');
  let ban = await getActiveBan(currentIpHash);
  if (!ban && refHash && /^[a-f0-9]{12,32}$/i.test(refHash)) {
    ban = await getActiveBan(refHash);
  }

  if (ban) {
    if (res && typeof res.setHeader === 'function') {
      res.setHeader(
        'Set-Cookie',
        `kora_ban_ref=${encodeURIComponent(ban.ipHash)}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`
      );
    }
    return ban;
  }

  if (refHash && res && typeof res.setHeader === 'function') {
    res.setHeader(
      'Set-Cookie',
      'kora_ban_ref=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax'
    );
  }
  return null;
}

const MUSIC_QUERIES_KEY = 'kora:music:queries:v1';
const MUSIC_STATS_KEY = 'kora:music:stats:v1';
const DROP_STATS_KEY = 'kora:drop:stats:v1';

export async function trackMusicSearchQuery(query = '') {
  const clean = String(query || '').trim().toLowerCase().slice(0, 80);
  if (!clean || clean.length < 2) return;
  const redis = getRedisClient();
  if (redis) {
    try {
      const p = redis.pipeline();
      p.hincrby(MUSIC_QUERIES_KEY, clean, 1);
      p.hincrby(MUSIC_STATS_KEY, 'searches', 1);
      await p.exec();
    } catch {
      // ignore
    }
  } else {
    const mem = getMemoryStore();
    if (!mem.musicQueries) mem.musicQueries = {};
    mem.musicQueries[clean] = (mem.musicQueries[clean] || 0) + 1;
    if (!mem.musicStats) mem.musicStats = { searches: 0, soundboard: 0 };
    mem.musicStats.searches += 1;
  }
}

export async function trackSoundboardPlay() {
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.hincrby(MUSIC_STATS_KEY, 'soundboard', 1);
    } catch {
      // ignore
    }
  } else {
    const mem = getMemoryStore();
    if (!mem.musicStats) mem.musicStats = { searches: 0, soundboard: 0 };
    mem.musicStats.soundboard += 1;
  }
}

export async function getMusicAndSoundboardStats() {
  const redis = getRedisClient();
  if (redis) {
    try {
      const [queriesRaw, statsRaw] = await Promise.all([
        redis.hgetall(MUSIC_QUERIES_KEY),
        redis.hgetall(MUSIC_STATS_KEY),
      ]);
      const topQueries = Object.entries(queriesRaw || {})
        .map(([query, count]) => ({ query, count: Number(count) || 0 }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20);
      return {
        topQueries,
        totalSearches: Number(statsRaw?.searches || 0),
        totalSoundboardPlays: Number(statsRaw?.soundboard || 0),
      };
    } catch {
      return { topQueries: [], totalSearches: 0, totalSoundboardPlays: 0 };
    }
  }
  const mem = getMemoryStore();
  const topQueries = Object.entries(mem.musicQueries || {})
    .map(([query, count]) => ({ query, count: Number(count) || 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);
  return {
    topQueries,
    totalSearches: Number(mem.musicStats?.searches || 0),
    totalSoundboardPlays: Number(mem.musicStats?.soundboard || 0),
  };
}

export async function trackDropActivity(field = 'sessions') {
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.hincrby(DROP_STATS_KEY, field, 1);
    } catch {
      // ignore
    }
  } else {
    const mem = getMemoryStore();
    if (!mem.dropStats) mem.dropStats = { sessions: 0, offers: 0 };
    mem.dropStats[field] = (mem.dropStats[field] || 0) + 1;
  }
}

export async function getDropStats() {
  const redis = getRedisClient();
  if (redis) {
    try {
      const raw = await redis.hgetall(DROP_STATS_KEY);
      return {
        totalSessions: Number(raw?.sessions || 0),
        totalOffers: Number(raw?.offers || 0),
      };
    } catch {
      return { totalSessions: 0, totalOffers: 0 };
    }
  }
  const mem = getMemoryStore();
  return {
    totalSessions: Number(mem.dropStats?.sessions || 0),
    totalOffers: Number(mem.dropStats?.offers || 0),
  };
}

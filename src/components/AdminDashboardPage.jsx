import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BellOff,
  Bug,
  Check,
  Download,
  Edit3,
  EyeOff,
  Inbox,
  Lightbulb,
  Lock,
  LogOut,
  Megaphone,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Smartphone,
  Trash2,
  Users,
  Volume2,
  Share2,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { TOOLS_LIST } from './StudioHeader';

const ADMIN_PASS_SESSION_KEY = 'kora-admin-pass-session';
const ADMIN_PASS_PERSIST_KEY = 'kora-admin-pass-persist-v1';
const ADMIN_FCM_TOKEN_KEY = 'kora-admin-fcm-token-v1';

function getSavedAdminPassword() {
  try {
    const raw = localStorage.getItem(ADMIN_PASS_PERSIST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.password && Number(parsed?.expiresAt) > Date.now()) {
        return parsed.password;
      }
      localStorage.removeItem(ADMIN_PASS_PERSIST_KEY);
    }
  } catch {
    // ignore storage errors
  }
  try {
    return sessionStorage.getItem(ADMIN_PASS_SESSION_KEY) || '';
  } catch {
    return '';
  }
}

function saveAdminPassword(pwd, rememberDays) {
  try {
    if (rememberDays > 0) {
      const expiresAt = Date.now() + rememberDays * 24 * 60 * 60 * 1000;
      localStorage.setItem(
        ADMIN_PASS_PERSIST_KEY,
        JSON.stringify({ password: pwd, expiresAt, days: rememberDays })
      );
      sessionStorage.removeItem(ADMIN_PASS_SESSION_KEY);
    } else {
      localStorage.removeItem(ADMIN_PASS_PERSIST_KEY);
      sessionStorage.setItem(ADMIN_PASS_SESSION_KEY, pwd);
    }
  } catch {
    // ignore storage errors
  }
}

function clearSavedAdminPassword() {
  try {
    localStorage.removeItem(ADMIN_PASS_PERSIST_KEY);
    sessionStorage.removeItem(ADMIN_PASS_SESSION_KEY);
  } catch {
    // ignore
  }
}

const STATUS_OPTIONS = [
  { value: 'incelemede', label: 'İnceleniyor' },
  { value: 'planlandi', label: 'Planlandı' },
  { value: 'yapiliyor', label: 'Yapılıyor' },
  { value: 'yayinda', label: 'Yayında' },
];

const CATEGORIES = [
  'Günlük Araç',
  'Siber Güvenlik',
  'Geliştirici',
  'Tasarım',
  'Ağ & Performans',
  'Diğer',
];

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function AdminDashboardPage({ onExit, onConfigSaved }) {
  const [password, setPassword] = useState(() => getSavedAdminPassword());
  const [rememberDays, setRememberDays] = useState(14);
  const [unlocked, setUnlocked] = useState(false);
  const [tab, setTab] = useState('overview'); // 'overview' | 'suggestions' | 'feedback' | 'controls' | 'notifications' | 'security'

  const [items, setItems] = useState([]);
  const [feedbackItems, setFeedbackItems] = useState([]);
  const [stats, setStats] = useState({});
  const [visitorStats, setVisitorStats] = useState(null);
  const [searchQueries, setSearchQueries] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [securityEvents, setSecurityEvents] = useState([]);
  const [bans, setBans] = useState([]);
  const [currentIpHash, setCurrentIpHash] = useState('');
  const [banScopeMap, setBanScopeMap] = useState({});
  const [banDurMap, setBanDurMap] = useState({});
  const [banMsgMap, setBanMsgMap] = useState({});
  const [securityConfig, setSecurityConfig] = useState({
    autoBanEnabled: true,
    autoBanScope: 'full',
    autoBanDurationMinutes: 1440,
  });
  const [accounts, setAccounts] = useState([]);
  const [accountSearch, setAccountSearch] = useState('');
  const [tempPassInfo, setTempPassInfo] = useState(null);
  const [voiceRooms, setVoiceRooms] = useState([]);
  const [voiceBroadcastText, setVoiceBroadcastText] = useState('');
  const [voiceControls, setVoiceControls] = useState({
    musicEnabled: true,
    audiusEnabled: true,
    youtubeEnabled: true,
    disabledSoundboardIds: [],
    extraSoundboardEffects: [],
  });
  const [musicStats, setMusicStats] = useState({ topQueries: [], totalSearches: 0, totalSoundboardPlays: 0 });
  const [newEffectEmoji, setNewEffectEmoji] = useState('🔊');
  const [newEffectLabel, setNewEffectLabel] = useState('');
  const [newEffectDataUrl, setNewEffectDataUrl] = useState('');
  const [newEffectFileName, setNewEffectFileName] = useState('');
  const [dropOverview, setDropOverview] = useState({ rooms: [], nearbySessions: 0 });
  const [dropStats, setDropStats] = useState({ totalSessions: 0, totalOffers: 0 });
  const [socialLimits, setSocialLimits] = useState({
    dmPerMinute: 25,
    friendReqPerMinute: 10,
    invitePerMinute: 12,
    maxFriends: 50,
  });
  const [customBadges, setCustomBadges] = useState([]);
  const [newBadgeLabel, setNewBadgeLabel] = useState('');
  const [newBadgeEmoji, setNewBadgeEmoji] = useState('👑');
  const [newBadgeLogoUrl, setNewBadgeLogoUrl] = useState('');
  const [newBadgeColor, setNewBadgeColor] = useState('#f59e0b');
  const [storageMode, setStorageMode] = useState('');

  const [announcement, setAnnouncement] = useState({
    enabled: false,
    text: '',
    tone: 'info',
    autoHideSeconds: 8,
    expiresAt: null,
  });
  const [specialTheme, setSpecialTheme] = useState({
    enabled: false,
    label: '',
    accentColor: '#F59E0B',
  });
  const [snowEnabled, setSnowEnabled] = useState(false);
  const [snowmanEnabled, setSnowmanEnabled] = useState(false);
  const [toolOrder, setToolOrder] = useState(() => TOOLS_LIST.map((t) => t.id));
  const [toolControls, setToolControls] = useState({});
  const [adminNotifications, setAdminNotifications] = useState({
    onNewVote: true,
    onNewSuggestion: true,
    onNewFeedback: true,
    onVisitorMilestone: true,
    onAdminLogin: true,
    milestoneStep: 10,
  });
  const [pushSupported] = useState(
    () =>
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
  );
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushSubCount, setPushSubCount] = useState(0);
  const [fcmCount, setFcmCount] = useState(0);
  const isNativeApp = Capacitor.isNativePlatform();
  const [adminInstallPrompt, setAdminInstallPrompt] = useState(null);
  const [showAdminInstallHint, setShowAdminInstallHint] = useState(false);
  const [isStandalone, setIsStandalone] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
      : false
  );
  const isOnAdminPage =
    typeof window !== 'undefined' && window.location.pathname.includes('/admin');

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [liveSync, setLiveSync] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Suggestions tab filters & edit/create states
  const [filter, setFilter] = useState('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({
    title: '',
    description: '',
    category: CATEGORIES[0],
    adminNote: '',
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [createDraft, setCreateDraft] = useState({
    title: '',
    description: '',
    category: CATEGORIES[0],
    status: 'incelemede',
    adminNote: '',
  });

  const loadAll = useCallback(
    async (pwd, persistDays = 14, { isRefresh = false, isManualLogin = false, isSilent = false } = {}) => {
      if (!pwd) return;
      if (!isSilent) {
        setLoading(true);
        setError('');
      }
      try {
        const res = await fetch('/api/admin-suggestions', {
          headers: {
            'x-admin-password': pwd,
            ...(isManualLogin ? { 'x-admin-login': '1' } : { 'x-admin-session': '1' }),
            ...(isRefresh ? { 'x-admin-refresh': '1' } : {}),
          },
        });
      const data = await res.json();
      if (!res.ok) {
        if (!isSilent) {
          if (res.status === 401 || res.status === 403) {
            clearSavedAdminPassword();
          }
          setUnlocked(false);
          setError(data.error || 'Yetkisiz erişim.');
        }
        return;
      }
      if (!isRefresh) {
        saveAdminPassword(pwd, persistDays);
      }
      setUnlocked(true);
      setItems(Array.isArray(data.items) ? data.items : []);
      setFeedbackItems(Array.isArray(data.feedbackItems) ? data.feedbackItems : []);
      setStats(data.stats && typeof data.stats === 'object' ? data.stats : {});
      setVisitorStats(data.visitorStats && typeof data.visitorStats === 'object' ? data.visitorStats : null);
      setSearchQueries(Array.isArray(data.searchQueries) ? data.searchQueries : []);
      setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
      setSecurityEvents(Array.isArray(data.securityEvents) ? data.securityEvents : []);
      setBans(Array.isArray(data.bans) ? data.bans : []);
      setAccounts(Array.isArray(data.accounts) ? data.accounts : []);
      setVoiceRooms(Array.isArray(data.voiceRooms) ? data.voiceRooms : []);
      setDropOverview(data.dropOverview || { rooms: [], nearbySessions: 0 });
      setDropStats(data.dropStats || { totalSessions: 0, totalOffers: 0 });
      setMusicStats(data.musicStats || { topQueries: [], totalSearches: 0, totalSoundboardPlays: 0 });
      setCurrentIpHash(typeof data.currentIpHash === 'string' ? data.currentIpHash : '');
      setStorageMode(data.storageMode || '');
      if (data.config && !isSilent) {
        setAnnouncement({
          enabled: Boolean(data.config.announcement?.enabled),
          text: data.config.announcement?.text || '',
          tone: data.config.announcement?.tone || 'info',
          autoHideSeconds: Number(data.config.announcement?.autoHideSeconds ?? 8),
          expiresAt: data.config.announcement?.expiresAt ?? null,
        });
        setSpecialTheme({
          enabled: Boolean(data.config.specialTheme?.enabled),
          label: data.config.specialTheme?.label || '',
          accentColor: data.config.specialTheme?.accentColor || '#F59E0B',
        });
        setSnowEnabled(Boolean(data.config.snowEnabled));
        setSnowmanEnabled(Boolean(data.config.snowmanEnabled));
        if (Array.isArray(data.config.toolOrder) && data.config.toolOrder.length > 0) {
          const baseIds = TOOLS_LIST.map((t) => t.id);
          const merged = [
            ...data.config.toolOrder.filter((id) => baseIds.includes(id)),
            ...baseIds.filter((id) => !data.config.toolOrder.includes(id)),
          ];
          setToolOrder(merged);
        } else {
          setToolOrder(TOOLS_LIST.map((t) => t.id));
        }
        setToolControls(data.config.toolControls || {});
        if (data.config.adminNotifications) {
          setAdminNotifications((prev) => ({ ...prev, ...data.config.adminNotifications }));
        }
        if (data.config.security) {
          setSecurityConfig((prev) => ({ ...prev, ...data.config.security }));
        }
        if (data.config.voiceControls) {
          setVoiceControls((prev) => ({ ...prev, ...data.config.voiceControls }));
        }
        if (data.config.socialLimits) {
          setSocialLimits((prev) => ({ ...prev, ...data.config.socialLimits }));
        }
        if (Array.isArray(data.config.customBadges)) {
          setCustomBadges(data.config.customBadges);
        }
      }
      // Check push status silently
      fetch('/api/admin-push', { headers: { 'x-admin-password': pwd } })
        .then((r) => (r.ok ? r.json() : null))
        .then((p) => {
          if (p?.ok) {
            setPushSubCount(Number(p.subCount) || 0);
            setFcmCount(Number(p.fcmCount) || 0);
          }
        })
        .catch(() => {});
      if (isNativeApp) {
        try {
          setPushSubscribed(Boolean(localStorage.getItem(ADMIN_FCM_TOKEN_KEY)));
        } catch {
          // ignore
        }
      } else if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready
          .then((reg) => reg.pushManager?.getSubscription())
          .then((sub) => setPushSubscribed(Boolean(sub)))
          .catch(() => {});
      }
    } catch {
      if (!isSilent) setError('Yönetici API bağlantısı kurulamadı.');
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, []);

  // Automatic live polling (every 4s + instant refresh when returning to app/tab)
  useEffect(() => {
    if (!unlocked || !password || !liveSync) return undefined;
    const pollNow = () => {
      if (document.hidden) return;
      loadAll(password, rememberDays, { isRefresh: true, isSilent: true });
    };
    const timer = window.setInterval(pollNow, 4000);
    const onVisible = () => {
      if (!document.hidden) pollNow();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', pollNow);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', pollNow);
    };
  }, [unlocked, password, liveSync, rememberDays, loadAll]);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      if (window.location.pathname.includes('/admin')) {
        e.preventDefault();
        setAdminInstallPrompt(e);
      }
    };
    const onInstalled = () => {
      setAdminInstallPrompt(null);
      setIsStandalone(true);
      setShowAdminInstallHint(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    const saved = getSavedAdminPassword();
    if (saved) {
      setPassword(saved);
      // Preserve existing expiration if already persisted in localStorage
      let existingDays = 14;
      try {
        const raw = localStorage.getItem(ADMIN_PASS_PERSIST_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.expiresAt) {
            const remainingDays = Math.max(
              1,
              (Number(parsed.expiresAt) - Date.now()) / (24 * 60 * 60 * 1000)
            );
            existingDays = remainingDays;
          }
        } else {
          existingDays = 0;
        }
      } catch {
        existingDays = 14;
      }
      loadAll(saved, existingDays);
    }
  }, [loadAll]);

  const handleLogin = (e) => {
    e.preventDefault();
    loadAll(password, rememberDays, { isManualLogin: true });
  };

  const handleLogout = () => {
    clearSavedAdminPassword();
    setUnlocked(false);
    setPassword('');
    setNotice('');
    setError('');
  };

  const postAdmin = async (payload, successMsg) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': password,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'İşlem başarısız.');
        return null;
      }
      if (Array.isArray(data.items)) setItems(data.items);
      if (Array.isArray(data.feedbackItems)) setFeedbackItems(data.feedbackItems);
      if (Array.isArray(data.auditLogs)) setAuditLogs(data.auditLogs);
      if (Array.isArray(data.securityEvents)) setSecurityEvents(data.securityEvents);
      if (Array.isArray(data.bans)) setBans(data.bans);
      if (Array.isArray(data.accounts)) setAccounts(data.accounts);
      if (Array.isArray(data.voiceRooms)) setVoiceRooms(data.voiceRooms);
      if (data.config && !isSilent) {
        setAnnouncement(data.config.announcement);
        setToolControls(data.config.toolControls);
        if (data.config.adminNotifications) {
          setAdminNotifications((prev) => ({ ...prev, ...data.config.adminNotifications }));
        }
        if (data.config.security) {
          setSecurityConfig((prev) => ({ ...prev, ...data.config.security }));
        }
        if (data.config.voiceControls) {
          setVoiceControls((prev) => ({ ...prev, ...data.config.voiceControls }));
        }
        if (data.config.socialLimits) {
          setSocialLimits((prev) => ({ ...prev, ...data.config.socialLimits }));
        }
        if (Array.isArray(data.config.customBadges)) {
          setCustomBadges(data.config.customBadges);
        }
        onConfigSaved?.(data.config);
      }
      if (successMsg) setNotice(successMsg);
      return data;
    } catch {
      setError('Sunucu ile iletişim kurulamadı.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditDraft({
      title: item.title || '',
      description: item.description || '',
      category: item.category || CATEGORIES[0],
      adminNote: item.adminNote || '',
    });
  };

  const saveEdit = async (id) => {
    const res = await postAdmin({ id, action: 'edit', ...editDraft }, 'Öneri güncellendi.');
    if (res) setEditingId(null);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const res = await postAdmin(
      { action: 'create', ...createDraft },
      'Yeni öneri doğrudan yayına eklendi.'
    );
    if (res) {
      setCreateDraft({
        title: '',
        description: '',
        category: CATEGORIES[0],
        status: 'incelemede',
        adminNote: '',
      });
      setCreateOpen(false);
    }
  };

  const updateToolControl = (toolId, field, value) => {
    setToolControls((prev) => ({
      ...prev,
      [toolId]: {
        visibility: prev[toolId]?.visibility || 'active',
        badge: prev[toolId]?.badge || '',
        [field]: value,
      },
    }));
  };

  const handleAdminInstallClick = async () => {
    if (!isOnAdminPage) {
      window.location.href = '/admin.html';
      return;
    }
    if (adminInstallPrompt) {
      adminInstallPrompt.prompt();
      const choice = await adminInstallPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setAdminInstallPrompt(null);
      }
      return;
    }
    setShowAdminInstallHint((prev) => !prev);
  };

  const registerNativePush = useCallback(
    async (pwd) => {
      if (!isNativeApp || !pwd) return;
      try {
        if (PushNotifications.createChannel) {
          await PushNotifications.createChannel({
            id: 'kora_admin_alerts',
            name: 'Kora Yönetici Bildirimleri',
            description: 'Yeni oy, öneri, hata ve giriş bildirimleri',
            importance: 5,
            visibility: 1,
            sound: 'default',
            vibration: true,
          });
        }
        let perm = await PushNotifications.checkPermissions();
        if (perm.receive === 'prompt') {
          perm = await PushNotifications.requestPermissions();
        }
        if (perm.receive !== 'granted') {
          setError('Bildirim izni verilmedi. Telefon ayarlarından bildirim iznini aç.');
          return;
        }
        await PushNotifications.removeAllListeners();
        await PushNotifications.addListener('registration', async (token) => {
          try {
            localStorage.setItem(ADMIN_FCM_TOKEN_KEY, token.value);
            const res = await fetch('/api/admin-push', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-admin-password': pwd,
              },
              body: JSON.stringify({ action: 'fcm_subscribe', fcmToken: token.value }),
            });
            const data = await res.json();
            if (res.ok) {
              setPushSubscribed(true);
              setFcmCount(Number(data.fcmCount) || 1);
              setNotice('Android APK bildirimleri aktif! Uygulama kapalıyken bile bildirim gelecek.');
            }
          } catch {
            setError('FCM token sunucuya kaydedilemedi.');
          }
        });
        await PushNotifications.addListener('registrationError', () => {
          setError('Firebase push kaydı başarısız oldu.');
        });
        await PushNotifications.addListener('pushNotificationReceived', (notif) => {
          if (notif?.title || notif?.body) {
            setNotice(`${notif.title || 'Bildirim'}: ${notif.body || ''}`);
          }
        });
        await PushNotifications.register();
      } catch {
        setError('Native bildirim başlatılamadı.');
      }
    },
    [isNativeApp]
  );

  useEffect(() => {
    if (unlocked && isNativeApp && password) {
      registerNativePush(password);
    }
  }, [unlocked, isNativeApp, password, registerNativePush]);

  const enableAdminPush = async () => {
    if (isNativeApp) {
      setBusy(true);
      setError('');
      setNotice('');
      await registerNativePush(password);
      setBusy(false);
      return;
    }
    if (!pushSupported) {
      setError('Bu tarayıcı Push Bildirimlerini desteklemiyor. iPhone için önce Ana Ekrana Ekle yapmalısın.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setError('Bildirim izni verilmedi.');
        return;
      }
      const keyRes = await fetch('/api/admin-push', {
        headers: { 'x-admin-password': password },
      });
      const keyData = await keyRes.json();
      if (!keyData?.vapidPublicKey) {
        setError('Sunucuda VAPID anahtarı bulunamadı.');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.vapidPublicKey),
      });
      const subRes = await fetch('/api/admin-push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': password,
        },
        body: JSON.stringify({ action: 'subscribe', subscription }),
      });
      const subData = await subRes.json();
      if (!subRes.ok) {
        setError(subData.error || 'Bildirim aboneliği kaydedilemedi.');
        return;
      }
      setPushSubscribed(true);
      setPushSubCount(Number(subData.subCount) || 1);
      setNotice('Bu cihaz yönetici bildirimlerine bağlandı!');
    } catch {
      setError('Push bildirimi etkinleştirilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const disableAdminPush = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (isNativeApp) {
        const savedToken = localStorage.getItem(ADMIN_FCM_TOKEN_KEY) || '';
        const res = await fetch('/api/admin-push', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-admin-password': password,
          },
          body: JSON.stringify({ action: 'fcm_unsubscribe', fcmToken: savedToken }),
        });
        const data = await res.json();
        localStorage.removeItem(ADMIN_FCM_TOKEN_KEY);
        setPushSubscribed(false);
        setFcmCount(Number(data.fcmCount) || 0);
        setNotice('Bu Android cihazdaki bildirimler kapatıldı.');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      const endpoint = sub?.endpoint;
      if (sub) await sub.unsubscribe();
      const res = await fetch('/api/admin-push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': password,
        },
        body: JSON.stringify({ action: 'unsubscribe', subscription: endpoint ? { endpoint } : null }),
      });
      const data = await res.json();
      setPushSubscribed(false);
      setPushSubCount(Number(data.subCount) || 0);
      setNotice('Bu cihazdaki bildirimler kapatıldı.');
    } catch {
      setError('Bildirim kapatılırken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const sendTestPush = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin-push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': password,
        },
        body: JSON.stringify({ action: 'test' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Test bildirimi gönderilemedi.');
        return;
      }
      setNotice(
        data.sent > 0
          ? `Test bildirimi ${data.sent} cihaza gönderildi!`
          : 'Kayıtlı cihaz bulunamadı. Önce "Bu Cihazda Bildirimleri Aç" butonuna bas.'
      );
    } catch {
      setError('Test bildirimi gönderilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const pendingCount = items.filter((i) => !i.approved).length;
  const unresolvedFeedbackCount = feedbackItems.filter((f) => !f.resolved).length;
  const approvedCount = items.filter((i) => i.approved).length;
  const totalVotes = items.reduce((sum, i) => sum + (Number(i.votes) || 0), 0);
  const totalOpens = Object.values(stats).reduce((sum, v) => sum + (Number(v) || 0), 0);

  const rankedTools = [...TOOLS_LIST]
    .map((t) => ({ ...t, opens: Number(stats[t.id]) || 0 }))
    .sort((a, b) => b.opens - a.opens);
  const maxOpens = Math.max(1, ...rankedTools.map((t) => t.opens));
  const topTool = rankedTools[0];

  const visibleItems = items.filter((i) => {
    if (filter === 'pending' && i.approved) return false;
    if (filter === 'approved' && !i.approved) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLocaleLowerCase('tr-TR');
      return (
        (i.title || '').toLocaleLowerCase('tr-TR').includes(q) ||
        (i.description || '').toLocaleLowerCase('tr-TR').includes(q) ||
        (i.category || '').toLocaleLowerCase('tr-TR').includes(q)
      );
    }
    return true;
  });

  const dedicatedAdminApp = isNativeApp || isOnAdminPage;

  return (
    <motion.main
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative z-10 mx-auto min-h-screen max-w-6xl overflow-x-hidden px-3.5 pb-36 sm:px-6 md:pb-16 ${
        dedicatedAdminApp
          ? 'pt-[max(1rem,env(safe-area-inset-top))] sm:pt-8'
          : 'pt-24 sm:pt-28'
      }`}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/85 px-4 py-3.5 backdrop-blur-2xl sm:px-5 sm:py-4">
        <div className="flex items-center gap-3">
          {!dedicatedAdminApp && (
            <button
              type="button"
              onClick={onExit}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 px-3.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--ink-primary)] hover:text-[var(--bg-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Siteye Dön
            </button>
          )}
          {dedicatedAdminApp && (
            <img
              src="/kora-logo.png"
              alt="Kora Yönetici"
              className="h-8 w-8 shrink-0 object-contain"
            />
          )}
          <div>
            <h1 className="text-base font-semibold tracking-tight sm:text-xl">
              Kora Yönetici Merkezi
            </h1>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {dedicatedAdminApp ? 'Özel Yönetici Uygulaması' : 'Tam sayfa yönetim paneli'}{' '}
              {storageMode ? `· ${storageMode === 'redis' ? 'Upstash Redis' : 'Bellek'}` : ''}
            </p>
          </div>
        </div>

        {unlocked && (
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {!isStandalone && (
              <button
                type="button"
                onClick={handleAdminInstallClick}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 sm:px-3.5 sm:text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {isOnAdminPage ? 'Mobilime Yükle' : 'Admin Uygulamasını Yükle'}
                </span>
                <span className="sm:hidden">Yükle</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setLiveSync((v) => !v)}
              title={liveSync ? 'Canlı otomatik yenileme açık (4 sn)' : 'Canlı yenileme duraklatıldı'}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-colors sm:px-3 sm:text-xs ${
                liveSync
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 text-[var(--ink-muted)]'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${liveSync ? 'animate-pulse bg-emerald-400' : 'bg-white/35'}`} />
              <span className="hidden sm:inline">{liveSync ? 'Canlı' : 'Duraklatıldı'}</span>
            </button>
            <button
              type="button"
              onClick={() => loadAll(password, 14, { isRefresh: true })}
              disabled={loading}
              aria-label="Yenile"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 px-3 py-1.5 text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] sm:px-3.5 sm:text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Yenile</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Çıkış Yap"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/10 px-3 py-1.5 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20 sm:px-3.5 sm:text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Çıkış Yap</span>
            </button>
          </div>
        )}
      </div>

      {!unlocked ? (
        <div className="mx-auto mt-12 max-w-md rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/80 p-7 backdrop-blur-2xl sm:p-9">
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
                <Lock className="h-5 w-5" />
              </span>
              <h2 className="mt-3 text-lg font-semibold">Yönetici Girişi</h2>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                Devam etmek için <code className="rounded bg-white/10 px-1.5 py-0.5">ADMIN_PASSWORD</code> şifresini girin.
              </p>
            </div>

            <input
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Yönetici şifresi..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 px-4 py-3 text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-2.5">
              <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                Oturumu hatırla:
              </span>
              <div className="flex items-center gap-1.5">
                {[
                  { days: 7, label: '7 Gün' },
                  { days: 14, label: '14 Gün' },
                  { days: 0, label: 'Sadece Bu Oturum' },
                ].map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => setRememberDays(opt.days)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      rememberDays === opt.days
                        ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                        : 'bg-white/5 text-[var(--ink-muted)] hover:bg-white/10 hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full cursor-pointer rounded-xl bg-[var(--ink-primary)] py-3 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {loading ? 'Doğrulanıyor...' : 'Yönetim Paneline Gir'}
            </button>
          </form>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Desktop Navigation Bar (wraps cleanly, all 9 tabs always visible) */}
          <nav
            aria-label="Yönetici sekmeleri"
            className="hidden flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-2 backdrop-blur-xl md:flex"
          >
            {[
              { id: 'overview', label: 'Genel Bakış', icon: BarChart3, badge: 0 },
              { id: 'suggestions', label: 'Öneriler', icon: Lightbulb, badge: pendingCount },
              { id: 'feedback', label: 'Gelen Kutusu', icon: Inbox, badge: unresolvedFeedbackCount },
              { id: 'accounts', label: 'Hesaplar', icon: Users, badge: accounts.filter((a) => a.online).length },
              { id: 'voice', label: 'Ses & Müzik', icon: Volume2, badge: voiceRooms.length },
              { id: 'drop', label: 'Drop & Limit', icon: Share2, badge: dropOverview.rooms?.length || 0 },
              { id: 'controls', label: 'Araçlar & Duyuru', icon: Sliders, badge: 0 },
              { id: 'notifications', label: 'Bildirimler & Mobil', icon: Bell, badge: 0 },
              {
                id: 'security',
                label: 'Güvenlik',
                icon: ShieldCheck,
                badge: bans.length > 0 ? bans.length : auditLogs.length,
                danger: bans.length > 0,
              },
            ].map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    setNotice('');
                    setError('');
                  }}
                  className={`inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)] shadow-sm'
                      : 'text-[var(--ink-muted)] hover:bg-white/5 hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.label}</span>
                  {t.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        active
                          ? 'bg-[var(--bg-primary)]/20 text-[var(--bg-primary)]'
                          : t.danger
                            ? 'bg-rose-500/25 text-rose-300'
                            : 'bg-white/10 text-[var(--ink-primary)]'
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {error && (
            <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
              {notice}
            </div>
          )}

          {/* TAB 1: OVERVIEW & STATS */}
          {tab === 'overview' && (
            <div className="space-y-6">
              {visitorStats && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    </span>
                    <span className="font-semibold text-emerald-200">
                      Şu an sitede aktif: {visitorStats.activeNow ?? 0} kişi
                    </span>
                    <span className="text-[11px] text-emerald-200/75">(Son 5 dakika)</span>
                  </div>
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    Bugün tekil: {visitorStats.todayUnique ?? 0} · Toplam giriş: {visitorStats.todayVisits ?? 0}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
                {[
                  {
                    label: 'Bugünkü Ziyaretçi',
                    value: visitorStats ? visitorStats.todayUnique : 0,
                    sub: visitorStats
                      ? `Giriş: ${visitorStats.todayVisits} · Dün: ${visitorStats.yesterdayUnique}`
                      : undefined,
                    tone: 'text-sky-300',
                  },
                  { label: 'Toplam Araç Açılma', value: totalOpens, tone: 'text-emerald-300' },
                  { label: 'Toplam Topluluk Oyu', value: totalVotes, tone: 'text-amber-300' },
                  { label: 'Onay Bekleyen Öneri', value: pendingCount, tone: 'text-rose-300' },
                  {
                    label: 'En Popüler Araç',
                    value: topTool && topTool.opens > 0 ? topTool.short : '—',
                    sub: topTool && topTool.opens > 0 ? `${topTool.opens} açılma` : undefined,
                    tone: 'text-violet-300',
                    spanTwoMobile: true,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-4 backdrop-blur-xl sm:p-5 ${
                      kpi.spanTwoMobile ? 'col-span-2 sm:col-span-1' : ''
                    }`}
                  >
                    <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                      {kpi.label}
                    </p>
                    <p className={`mt-1.5 text-xl font-semibold tracking-tight tabular-nums sm:mt-2 sm:text-2xl ${kpi.tone}`}>
                      {kpi.value}
                    </p>
                    {kpi.sub && (
                      <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{kpi.sub}</p>
                    )}
                  </div>
                ))}
              </div>

              {visitorStats?.dailyHistory?.length > 0 && (
                <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-5 backdrop-blur-xl sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold">Son 7 Gün Ziyaretçi Grafiği</h2>
                      <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                        Günlük tekil ziyaretçi ve toplam giriş sayısı (TSİ)
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        postAdmin(
                          { action: 'send_daily_summary' },
                          'Günlük ziyaretçi özeti telefonuna push bildirimi olarak gönderildi.'
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/15 px-3.5 py-1.5 text-[11px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 disabled:opacity-50"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      Günlük Özeti Telefona Gönder
                    </button>
                  </div>
                  <div className="mt-5 grid grid-cols-7 gap-1.5 sm:gap-2.5">
                    {(() => {
                      const maxU = Math.max(
                        1,
                        ...visitorStats.dailyHistory.map((d) => d.unique || 0)
                      );
                      const lastIdx = visitorStats.dailyHistory.length - 1;
                      return visitorStats.dailyHistory.map((d, idx) => {
                        const hPct = Math.max(10, Math.round(((d.unique || 0) / maxU) * 100));
                        const shortDate = d.date.slice(5).replace('-', '.');
                        const isToday = idx === lastIdx;
                        return (
                          <div
                            key={d.date}
                            className={`flex flex-col items-center rounded-2xl border px-1.5 py-2.5 text-center transition-colors sm:px-2 ${
                              isToday
                                ? 'border-sky-400/45 bg-sky-500/10'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40'
                            }`}
                          >
                            <div className="flex h-20 w-full items-end justify-center border-b border-white/10 pb-1.5">
                              <div
                                style={{ height: `${hPct}%` }}
                                className={`w-3.5 rounded-t-lg transition-all sm:w-5 ${
                                  isToday
                                    ? 'bg-gradient-to-t from-sky-500 to-emerald-300 shadow-[0_0_12px_rgba(56,189,248,0.45)]'
                                    : 'bg-gradient-to-t from-sky-500/45 to-sky-300/90'
                                }`}
                              />
                            </div>
                            <span className="mt-2 text-xs font-semibold tabular-nums">
                              {d.unique}
                            </span>
                            <span className="text-[9px] text-[var(--ink-muted)] tabular-nums">
                              {d.visits ?? 0} grş
                            </span>
                            <span className="mt-0.5 text-[10px] font-medium text-[var(--ink-muted)]">
                              {isToday ? 'Bugün' : shortDate}
                            </span>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              )}

              {/* Geo & Device Breakdown */}
              {visitorStats && (
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl lg:col-span-6">
                    <h2 className="text-sm font-semibold">Bugünkü Şehir / Ülke Dağılımı</h2>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                      Vercel konum başlıklarından anonim özet (IP saklanmaz)
                    </p>
                    {visitorStats.topGeoToday?.length > 0 ? (
                      <div className="mt-4 space-y-2.5">
                        {(() => {
                          const maxG = Math.max(1, ...visitorStats.topGeoToday.map((g) => g.count));
                          return visitorStats.topGeoToday.map((g) => {
                            const pct = Math.round((g.count / maxG) * 100);
                            return (
                              <div key={g.label}>
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-medium">{g.label}</span>
                                  <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                                    {g.count}
                                  </span>
                                </div>
                                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--bg-primary)]">
                                  <div
                                    style={{ width: `${pct}%` }}
                                    className="h-full rounded-full bg-emerald-400/80"
                                  />
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    ) : (
                      <p className="mt-4 text-xs text-[var(--ink-muted)]">
                        Bugün henüz konum verisi oluşmadı.
                      </p>
                    )}
                  </div>

                  <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl lg:col-span-6">
                    <h2 className="text-sm font-semibold">Cihaz &amp; Uygulama (PWA) Oranı</h2>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                      Mobil / Masaüstü ve kurulu PWA kullanım dağılımı
                    </p>
                    {(() => {
                      const ds = visitorStats.deviceStats || {
                        mobile: 0,
                        desktop: 0,
                        pwa: 0,
                        browser: 0,
                      };
                      const devTotal = Math.max(1, ds.mobile + ds.desktop);
                      const mobPct = Math.round((ds.mobile / devTotal) * 100);
                      const deskPct = ds.mobile + ds.desktop > 0 ? 100 - mobPct : 0;
                      const modeTotal = Math.max(1, ds.pwa + ds.browser);
                      const pwaPct = Math.round((ds.pwa / modeTotal) * 100);
                      const brPct = ds.pwa + ds.browser > 0 ? 100 - pwaPct : 0;
                      return (
                        <div className="mt-4 space-y-4">
                          <div>
                            <div className="flex items-center justify-between text-xs">
                              <span>Mobil ({ds.mobile})</span>
                              <span>Masaüstü ({ds.desktop})</span>
                            </div>
                            <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-[var(--bg-primary)]">
                              <div
                                style={{ width: `${mobPct}%` }}
                                className="h-full bg-sky-400/85"
                              />
                              <div
                                style={{ width: `${deskPct}%` }}
                                className="h-full bg-indigo-400/65"
                              />
                            </div>
                            <div className="mt-1 flex justify-between text-[11px] text-[var(--ink-muted)]">
                              <span>%{ds.mobile + ds.desktop > 0 ? mobPct : 0} Mobil</span>
                              <span>%{deskPct} Masaüstü</span>
                            </div>
                          </div>

                          <div>
                            <div className="flex items-center justify-between text-xs">
                              <span>Kurulu PWA ({ds.pwa})</span>
                              <span>Tarayıcı ({ds.browser})</span>
                            </div>
                            <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-[var(--bg-primary)]">
                              <div
                                style={{ width: `${pwaPct}%` }}
                                className="h-full bg-amber-400/85"
                              />
                              <div
                                style={{ width: `${brPct}%` }}
                                className="h-full bg-white/25"
                              />
                            </div>
                            <div className="mt-1 flex justify-between text-[11px] text-[var(--ink-muted)]">
                              <span>%{ds.pwa + ds.browser > 0 ? pwaPct : 0} Kurulu Uygulama</span>
                              <span>%{brPct} Tarayıcı</span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* Site Search Queries */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl">
                <h2 className="text-sm font-semibold">En Çok Aranan Kelimeler</h2>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Ziyaretçilerin site içi arama kutusuna yazdığı kelimeler
                </p>
                {searchQueries.length > 0 ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {searchQueries.map((sq) => (
                      <div
                        key={sq.query}
                        className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)]/55 px-3.5 py-1.5 text-xs"
                      >
                        <span className="font-medium text-[var(--ink-primary)]">{sq.query}</span>
                        <span className="rounded-full bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                          {sq.count}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-[var(--ink-muted)]">
                    Henüz site içi arama kaydı yok.
                  </p>
                )}
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                {/* Tool Usage Bars */}
                <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl lg:col-span-7">
                  <h2 className="text-sm font-semibold">Araç Kullanım Sıralaması</h2>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    Her aracın canlı sitede kaç kez açıldığı
                  </p>
                  <div className="mt-5 space-y-3">
                    {rankedTools.map((t, idx) => {
                      const pct = Math.round((t.opens / maxOpens) * 100);
                      const sharePct = totalOpens > 0 ? Math.round((t.opens / totalOpens) * 100) : 0;
                      return (
                        <div key={t.id}>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="font-mono-tech w-5 shrink-0 text-[10px] text-[var(--ink-muted)]">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="truncate font-medium">{t.name}</span>
                            </div>
                            <span className="font-mono-tech shrink-0 text-[11px] tabular-nums text-[var(--ink-muted)]">
                              {t.opens} <span className="opacity-65">(%{sharePct})</span>
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--bg-primary)]/80">
                            <div
                              style={{
                                width: `${pct}%`,
                                backgroundColor: t.accent || 'var(--horizon-color, #5B7CFA)',
                              }}
                              className="h-full rounded-full transition-all"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Top Voted Suggestions */}
                <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl lg:col-span-5">
                  <h2 className="text-sm font-semibold">Öne Çıkan Öneriler</h2>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    En çok oy alan onaylı fikirler
                  </p>
                  <div className="mt-4 space-y-2.5">
                    {items.filter((i) => i.approved).length === 0 ? (
                      <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
                        Henüz onaylı öneri bulunmuyor.
                      </p>
                    ) : (
                      items
                        .filter((i) => i.approved)
                        .sort((a, b) => b.votes - a.votes)
                        .slice(0, 5)
                        .map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold">{item.title}</p>
                              <p className="text-[10px] text-[var(--ink-muted)]">{item.category}</p>
                            </div>
                            <span className="font-mono-tech shrink-0 rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-xs font-semibold tabular-nums">
                              {item.votes} oy
                            </span>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SUGGESTIONS */}
          {tab === 'suggestions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { key: 'pending', label: `Onay Bekleyen (${pendingCount})` },
                    { key: 'approved', label: `Yayında (${approvedCount})` },
                    { key: 'all', label: `Tümü (${items.length})` },
                  ].map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setFilter(f.key)}
                      className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium ${
                        filter === f.key
                          ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 text-[var(--ink-muted)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  <div className="relative w-full sm:w-auto">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Öneri ara..."
                      className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/80 py-1.5 pr-3 pl-8 text-xs focus:outline-none sm:w-48"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setCreateOpen((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--ink-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--bg-primary)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Yeni Öneri Ekle
                  </button>
                  {pendingCount > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        postAdmin(
                          { action: 'bulk_delete_pending' },
                          'Onay bekleyen tüm öneriler temizlendi.'
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/10 px-3.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Bekleyenleri Temizle
                    </button>
                  )}
                </div>
              </div>

              {createOpen && (
                <form
                  onSubmit={handleCreate}
                  className="grid gap-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/80 p-5 sm:grid-cols-2"
                >
                  <input
                    type="text"
                    required
                    minLength={3}
                    placeholder="Araç başlığı..."
                    value={createDraft.title}
                    onChange={(e) => setCreateDraft((d) => ({ ...d, title: e.target.value }))}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 px-3 py-2 text-xs focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={createDraft.category}
                      onChange={(e) => setCreateDraft((d) => ({ ...d, category: e.target.value }))}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 px-3 py-2 text-xs focus:outline-none"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <select
                      value={createDraft.status}
                      onChange={(e) => setCreateDraft((d) => ({ ...d, status: e.target.value }))}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 px-3 py-2 text-xs focus:outline-none"
                    >
                      {STATUS_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    placeholder="Kısa açıklama..."
                    value={createDraft.description}
                    onChange={(e) => setCreateDraft((d) => ({ ...d, description: e.target.value }))}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 px-3 py-2 text-xs focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Yönetici notu (isteğe bağlı)..."
                      value={createDraft.adminNote}
                      onChange={(e) => setCreateDraft((d) => ({ ...d, adminNote: e.target.value }))}
                      className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 px-3 py-2 text-xs focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="cursor-pointer rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600"
                    >
                      Ekle
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {visibleItems.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 p-8 text-center text-xs text-[var(--ink-muted)]">
                    Gösterilecek öneri bulunamadı.
                  </div>
                ) : (
                  visibleItems.map((item) => {
                    const isEditing = editingId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-4 sm:p-5"
                      >
                        {isEditing ? (
                          <div className="space-y-3">
                            <div className="grid gap-2 sm:grid-cols-2">
                              <input
                                type="text"
                                value={editDraft.title}
                                onChange={(e) => setEditDraft((d) => ({ ...d, title: e.target.value }))}
                                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 px-3 py-2 text-xs"
                              />
                              <select
                                value={editDraft.category}
                                onChange={(e) => setEditDraft((d) => ({ ...d, category: e.target.value }))}
                                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 px-3 py-2 text-xs"
                              >
                                {CATEGORIES.map((c) => (
                                  <option key={c} value={c}>{c}</option>
                                ))}
                              </select>
                            </div>
                            <textarea
                              rows={2}
                              value={editDraft.description}
                              onChange={(e) => setEditDraft((d) => ({ ...d, description: e.target.value }))}
                              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 px-3 py-2 text-xs"
                            />
                            <input
                              type="text"
                              placeholder="Yönetici notu / yanıtı..."
                              value={editDraft.adminNote}
                              onChange={(e) => setEditDraft((d) => ({ ...d, adminNote: e.target.value }))}
                              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 px-3 py-2 text-xs"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => saveEdit(item.id)}
                                className="cursor-pointer rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white"
                              >
                                Kaydet
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="cursor-pointer rounded-xl border border-[var(--border-subtle)] px-3.5 py-1.5 text-xs"
                              >
                                Vazgeç
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="w-full min-w-0 sm:flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono-tech rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] text-[var(--ink-muted)]">
                                  {item.category}
                                </span>
                                <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                                  {item.votes} oy
                                </span>
                                {!item.approved && (
                                  <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                                    Onay Bekliyor
                                  </span>
                                )}
                              </div>
                              <h4 className="mt-1.5 break-words text-sm font-semibold">{item.title}</h4>
                              {item.description && (
                                <p className="mt-1 break-words text-xs leading-relaxed text-[var(--ink-muted)]">
                                  {item.description}
                                </p>
                              )}
                              {item.adminNote && (
                                <p className="mt-2 break-words rounded-xl border border-sky-400/25 bg-sky-500/10 px-2.5 py-1.5 text-[11px] text-sky-300">
                                  Yönetici Notu: {item.adminNote}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                              <button
                                type="button"
                                onClick={() => startEdit(item)}
                                title="Düzenle"
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Düzenle
                              </button>

                              {!item.approved ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => postAdmin({ id: item.id, action: 'approve', status: 'incelemede' })}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Onayla
                                </button>
                              ) : (
                                <>
                                  <select
                                    disabled={busy}
                                    value={item.status || 'incelemede'}
                                    onChange={(e) => postAdmin({ id: item.id, action: 'status', status: e.target.value })}
                                    className="cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 px-2.5 py-1.5 text-[11px]"
                                  >
                                    {STATUS_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => postAdmin({ id: item.id, action: 'unapprove' })}
                                    title="Yayından Kaldır"
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                                  >
                                    <EyeOff className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => postAdmin({ id: item.id, action: 'delete' })}
                                title="Sil"
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300 hover:bg-rose-500/20"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB: INBOX / FEEDBACK */}
          {tab === 'feedback' && (
            <div className="space-y-3">
              {feedbackItems.length === 0 ? (
                <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-10 text-center text-xs text-[var(--ink-muted)]">
                  Henüz hata bildirimi veya geliştirme mesajı gelmedi.
                </div>
              ) : (
                feedbackItems.map((fb) => (
                  <div
                    key={fb.id}
                    className={`rounded-2xl border p-4 sm:p-5 ${
                      fb.resolved
                        ? 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/45 opacity-70'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/80'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="w-full min-w-0 sm:flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                              fb.type === 'bug'
                                ? 'border-rose-400/35 bg-rose-500/10 text-rose-300'
                                : fb.type === 'feature'
                                  ? 'border-amber-400/35 bg-amber-500/10 text-amber-300'
                                  : 'border-sky-400/35 bg-sky-500/10 text-sky-300'
                            }`}
                          >
                            {fb.type === 'bug' ? (
                              <Bug className="h-3 w-3" />
                            ) : fb.type === 'feature' ? (
                              <Lightbulb className="h-3 w-3" />
                            ) : (
                              <Inbox className="h-3 w-3" />
                            )}
                            {fb.type === 'bug' ? 'Hata Bildirimi' : fb.type === 'feature' ? 'Geliştirme İsteği' : 'İletişim'}
                          </span>
                          <span className="font-mono-tech rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                            {fb.toolName || fb.toolId}
                          </span>
                          <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                            {new Date(fb.createdAt).toLocaleString('tr-TR')}
                          </span>
                        </div>
                        <p className="mt-2 break-words text-sm leading-relaxed">{fb.message}</p>
                        {fb.contact && (
                          <p className="mt-1.5 break-words text-xs text-sky-300">
                            İletişim: {fb.contact}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => postAdmin({ id: fb.id, action: 'toggle_feedback' })}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-1.5 text-[11px] font-medium ${
                            fb.resolved
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                              : 'border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {fb.resolved ? 'Çözüldü' : 'Çözüldü İşaretle'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => postAdmin({ id: fb.id, action: 'delete_feedback' })}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB: NOTIFICATIONS & MOBILE APP */}
          {tab === 'notifications' && (
            <div className="space-y-6">
              {/* Install Admin App Card */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-sky-400/35 bg-sky-500/15 text-sky-300">
                    <Smartphone className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold">Telefonuna Admin Uygulaması Olarak Kur</h2>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                      Normal ziyaretçilerden bildirim izni istenmez. Aşağıdaki butona basarak{' '}
                      <strong>Kora Yönetici</strong> uygulamasını telefonunun ana ekranına ayrı bir uygulama olarak kurabilir,
                      içinden bildirimleri açıp özelleştirebilirsin.
                    </p>
                  </div>
                </div>

                {!isStandalone && (
                  <div className="mt-4 rounded-2xl border border-sky-400/30 bg-sky-500/10 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-sky-200">
                          {isOnAdminPage
                            ? 'Admin Uygulaması Kuruluma Hazır'
                            : 'Ayrı Kurulum Sayfasına Geç (/admin.html)'}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                          {isOnAdminPage
                            ? 'Tek tıkla yükleyebilir veya tarayıcı menüsünden Ana Ekrana Ekle diyebilirsin.'
                            : 'Önce ayrı Admin kurulum sayfasına geç, sonra tek tıkla telefonuna yükle.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleAdminInstallClick}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-600"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {isOnAdminPage ? 'Admin Panelini Mobilime Yükle' : 'Kurulum Sayfasını Aç (/admin.html)'}
                      </button>
                    </div>
                    {showAdminInstallHint && (
                      <p className="mt-3 border-t border-sky-400/20 pt-2.5 text-[11px] text-sky-200">
                        Tarayıcın otomatik kurulum penceresi açmadıysa menüden{' '}
                        <strong>Paylaş → Ana Ekrana Ekle</strong> (iPhone) veya{' '}
                        <strong>⋮ → Uygulamayı Yükle / Ana Ekrana Ekle</strong> (Android) seçeneğine dokun.
                      </p>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  {!pushSubscribed ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={enableAdminPush}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--ink-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-50"
                    >
                      <Bell className="h-3.5 w-3.5" />
                      Bu Cihazda Bildirimleri Aç
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={disableAdminPush}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      <BellOff className="h-3.5 w-3.5" />
                      Bu Cihazda Bildirimleri Kapat
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={sendTestPush}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 px-4 py-2.5 text-xs font-medium hover:border-[var(--ink-primary)]/40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Test Bildirimi Gönder
                  </button>

                  <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    Kayıtlı cihaz: {fcmCount} APK · {pushSubCount} Web
                  </span>
                </div>
              </div>

              {/* Customizable Notification Toggles */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl">
                <h2 className="text-sm font-semibold">Bildirim Tercihlerini Özelleştir</h2>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Hangi olaylarda telefonuna bildirim gelmesini istiyorsun?
                </p>

                <div className="mt-4 space-y-3">
                  {[
                    {
                      key: 'onNewVote',
                      title: 'Yeni Oy Geldiğinde',
                      desc: 'Ziyaretçilerden biri bir öneriye oy verdiğinde anında bildir.',
                    },
                    {
                      key: 'onNewSuggestion',
                      title: 'Yeni Araç Önerisi Geldiğinde',
                      desc: 'Onay bekleyen yeni bir araç fikri gönderildiğinde bildir.',
                    },
                    {
                      key: 'onNewFeedback',
                      title: 'Hata veya Geliştirme Mesajı Geldiğinde',
                      desc: 'Araç içinden hata bildirimi ya da istek geldiğinde bildir.',
                    },
                    {
                      key: 'onVisitorMilestone',
                      title: 'Ziyaretçi / Araç Görüntülenme Bildirimi',
                      desc: 'Araçlar belirlediğin görüntülenme sayısına ulaştığında bildir.',
                    },
                    {
                      key: 'onAdminLogin',
                      title: 'Admin Paneline Giriş Yapıldığında',
                      desc: 'Yönetici paneline giriş yapıldığında veya hatalı şifre denendiğinde bildir.',
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-4"
                    >
                      <div>
                        <p className="text-xs font-semibold">{item.title}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{item.desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(adminNotifications[item.key])}
                        onChange={(e) =>
                          setAdminNotifications((prev) => ({
                            ...prev,
                            [item.key]: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 shrink-0 accent-sky-500"
                      />
                    </label>
                  ))}

                  {adminNotifications.onVisitorMilestone && (
                    <div className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-4">
                      <div>
                        <p className="text-xs font-semibold">Ziyaretçi Bildirim Sıklığı</p>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                          Bir araç kaç açılmada bir bildirim göndersin?
                        </p>
                      </div>
                      <select
                        value={adminNotifications.milestoneStep || 10}
                        onChange={(e) =>
                          setAdminNotifications((prev) => ({
                            ...prev,
                            milestoneStep: Number(e.target.value),
                          }))
                        }
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs focus:outline-none"
                      >
                        <option value={1}>Her açılmada (1)</option>
                        <option value={5}>Her 5 açılmada</option>
                        <option value={10}>Her 10 açılmada</option>
                        <option value={25}>Her 25 açılmada</option>
                        <option value={50}>Her 50 açılmada</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      postAdmin(
                        {
                          action: 'update_config',
                          announcement,
                          specialTheme,
                          snowEnabled,
                          snowmanEnabled,
                          toolOrder,
                          toolControls,
                          adminNotifications,
                        },
                        'Bildirim tercihleri kaydedildi.'
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--ink-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Bildirim Tercihlerini Kaydet
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: TOOLS & ANNOUNCEMENT */}
          {tab === 'controls' && (
            <div className="space-y-6">
              {/* Announcement Banner */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Megaphone className="h-5 w-5 text-sky-400" />
                    <div>
                      <h2 className="text-sm font-semibold">Canlı Site Duyuru Bandı</h2>
                      <p className="text-xs text-[var(--ink-muted)]">
                        Aktif edildiğinde tüm ziyaretçilerin ekranının üstünde görünür.
                      </p>
                    </div>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={announcement.enabled}
                      onChange={(e) => setAnnouncement((a) => ({ ...a, enabled: e.target.checked }))}
                      className="h-4 w-4 accent-sky-500"
                    />
                    Duyuru Aktif
                  </label>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-12">
                  <input
                    type="text"
                    maxLength={220}
                    value={announcement.text}
                    onChange={(e) => setAnnouncement((a) => ({ ...a, text: e.target.value }))}
                    placeholder="Örn: v1.1 Yayında! Yeni araç önerilerini 'Öner' butonundan paylaşabilirsin."
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 px-3.5 py-2.5 text-xs sm:col-span-9 focus:outline-none"
                  />
                  <select
                    value={announcement.tone}
                    onChange={(e) => setAnnouncement((a) => ({ ...a, tone: e.target.value }))}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 px-3 py-2.5 text-xs sm:col-span-3 focus:outline-none"
                  >
                    <option value="info">Mavi (Bilgi)</option>
                    <option value="amber">Sarı (Duyuru)</option>
                    <option value="emerald">Yeşil (Yeni Sürüm)</option>
                  </select>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-3 text-xs">
                    <span className="font-medium text-[var(--ink-primary)]">
                      Ekranda Kalma Süresi (Otomatik Kapanma)
                    </span>
                    <select
                      value={announcement.autoHideSeconds ?? 8}
                      onChange={(e) =>
                        setAnnouncement((a) => ({
                          ...a,
                          autoHideSeconds: Number(e.target.value),
                        }))
                      }
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs focus:outline-none"
                    >
                      <option value={0}>Elle kapatılana kadar kalsın</option>
                      <option value={5}>5 saniye sonra kalksın</option>
                      <option value={8}>8 saniye sonra kalksın</option>
                      <option value={12}>12 saniye sonra kalksın</option>
                      <option value={20}>20 saniye sonra kalksın</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-3 text-xs">
                    <span className="font-medium text-[var(--ink-primary)]">
                      Yayın Süresi (Saat / Gün)
                    </span>
                    <select
                      value=""
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'forever') {
                          setAnnouncement((a) => ({ ...a, expiresAt: null }));
                        } else if (val) {
                          const hours = Number(val);
                          setAnnouncement((a) => ({
                            ...a,
                            expiresAt: Date.now() + hours * 3600 * 1000,
                          }));
                        }
                      }}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs focus:outline-none"
                    >
                      <option value="" disabled>
                        {announcement.expiresAt
                          ? `Bitiş: ${new Date(announcement.expiresAt).toLocaleString('tr-TR', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : 'Süresiz (Elle kapatılana kadar)'}
                      </option>
                      <option value="forever">Süresiz</option>
                      <option value="1">1 Saat</option>
                      <option value="6">6 Saat</option>
                      <option value="12">12 Saat</option>
                      <option value="24">24 Saat (1 Gün)</option>
                      <option value="72">3 Gün</option>
                      <option value="168">7 Gün</option>
                    </select>
                  </label>
                </div>
              </div>

              {/* Special Day / Global Theme Override */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold">Özel Gün / Genel Tema &amp; Rozet</h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Aktif edildiğinde tüm ziyaretçilerde site vurgu rengi değişir ve logo yanında özel rozet görünür.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={specialTheme.enabled}
                      onChange={(e) =>
                        setSpecialTheme((s) => ({ ...s, enabled: e.target.checked }))
                      }
                      className="h-4 w-4 accent-amber-500"
                    />
                    Özel Tema Aktif
                  </label>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-12">
                  <input
                    type="text"
                    maxLength={48}
                    value={specialTheme.label}
                    onChange={(e) => setSpecialTheme((s) => ({ ...s, label: e.target.value }))}
                    placeholder="Rozet metni (ör. Yeni Sürüm, 29 Ekim, Bayram)"
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 px-3.5 py-2.5 text-xs sm:col-span-8 focus:outline-none"
                  />
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 px-3.5 py-2 sm:col-span-4">
                    <span className="text-xs text-[var(--ink-muted)]">Vurgu Rengi</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                        {specialTheme.accentColor}
                      </span>
                      <input
                        type="color"
                        value={specialTheme.accentColor}
                        onChange={(e) =>
                          setSpecialTheme((s) => ({ ...s, accentColor: e.target.value }))
                        }
                        className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* New Year Snowfall Toggle */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold">Yılbaşı Kar Yağışı Efekti</h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Açıldığında tüm ziyaretçilerin ekranında hafif ve akıcı kar taneleri yağar.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                      <input
                        type="checkbox"
                        checked={snowEnabled}
                        onChange={(e) => setSnowEnabled(e.target.checked)}
                        className="h-4 w-4 accent-sky-500"
                      />
                      Kar Yağışı Aktif
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                      <input
                        type="checkbox"
                        checked={snowmanEnabled}
                        onChange={(e) => setSnowmanEnabled(e.target.checked)}
                        className="h-4 w-4 accent-sky-500"
                      />
                      Kardan Adam Aktif
                    </label>
                  </div>
                </div>
              </div>

              {/* Tool Visibility, Order & Badges */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl">
                <h2 className="text-sm font-semibold">3D Kart Sıralaması, Görünürlük &amp; Rozetler</h2>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Oklarla 3D vitrin sırasını değiştir, tek tıkla YENİ / BETA etiketi ekle veya bakım moduna al.
                </p>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {toolOrder
                    .map((id) => TOOLS_LIST.find((t) => t.id === id))
                    .filter(Boolean)
                    .map((tool, idx, arr) => {
                      const ctrl = toolControls[tool.id] || { visibility: 'active', badge: '' };
                      const moveOrder = (dir) => {
                        const target = idx + dir;
                        if (target < 0 || target >= arr.length) return;
                        setToolOrder((prev) => {
                          const next = [...prev];
                          const a = next.indexOf(tool.id);
                          const b = next.indexOf(arr[target].id);
                          if (a !== -1 && b !== -1) {
                            [next[a], next[b]] = [next[b], next[a]];
                          }
                          return next;
                        });
                      };
                      return (
                        <div
                          key={tool.id}
                          className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold">
                                <span className="font-mono-tech mr-1.5 text-[10px] text-[var(--ink-muted)]">
                                  #{idx + 1}
                                </span>
                                {tool.name}
                              </p>
                              <p className="text-[11px] text-[var(--ink-muted)]">{tool.category}</p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveOrder(-1)}
                                title="Yukarı taşı"
                                className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-2 py-1 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                disabled={idx === arr.length - 1}
                                onClick={() => moveOrder(1)}
                                title="Aşağı taşı"
                                className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-2 py-1 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                              >
                                ↓
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={ctrl.visibility || 'active'}
                              onChange={(e) => updateToolControl(tool.id, 'visibility', e.target.value)}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1.5 text-xs focus:outline-none"
                            >
                              <option value="active">Aktif</option>
                              <option value="maintenance">Bakımda</option>
                              <option value="hidden">Gizli</option>
                            </select>
                            <select
                              value={ctrl.badge || ''}
                              onChange={(e) => updateToolControl(tool.id, 'badge', e.target.value)}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1.5 text-xs focus:outline-none"
                            >
                              <option value="">Rozet Yok</option>
                              <option value="YENİ">YENİ</option>
                              <option value="BETA">BETA</option>
                            </select>
                          </div>
                        </div>
                      );
                    })}
                </div>

                <div className="mt-5 flex justify-end">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      postAdmin(
                        {
                          action: 'update_config',
                          announcement,
                          specialTheme,
                          snowEnabled,
                          snowmanEnabled,
                          toolOrder,
                          toolControls,
                          adminNotifications,
                        },
                        'Duyuru ve araç ayarları canlıya kaydedildi.'
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--ink-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Tüm Ayarları Kaydet
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: SECURITY AUDIT LOG */}
          {tab === 'security' && (
            <div className="space-y-6">
              {/* 1. Saldırı & Hatalı Giriş Tespitleri */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold">Saldırı &amp; Hatalı Giriş Tespitleri</h2>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                      Hatalı admin şifresi denemeleri, SQLi/XSS enjeksiyon girişimleri ve şüpheli taramalar
                    </p>
                  </div>
                  {securityEvents.length > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => postAdmin({ action: 'clear_security_events' }, 'Saldırı kayıtları temizlendi.')}
                      className="cursor-pointer rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      Kayıtları Temizle
                    </button>
                  )}
                </div>

                <div className="mt-4 space-y-2.5">
                  {securityEvents.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
                      Henüz şüpheli saldırı veya hatalı giriş kaydı yok.
                    </p>
                  ) : (
                    securityEvents.map((ev) => {
                      const isSelf = currentIpHash && ev.ipHash === currentIpHash;
                      const isAlreadyBanned = bans.some((b) => b.ipHash === ev.ipHash);
                      const selectedScope = banScopeMap[ev.id] || 'api';
                      const selectedDur = banDurMap[ev.id] ?? 1440;
                      const isCritical = ev.type === 'injection' || ev.type === 'lockout';

                      return (
                        <div
                          key={ev.id}
                          className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-4 text-xs sm:flex-row sm:items-center"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                  isCritical
                                    ? 'border border-rose-400/40 bg-rose-500/15 text-rose-300'
                                    : 'border border-amber-400/40 bg-amber-500/15 text-amber-300'
                                }`}
                              >
                                {ev.category}
                              </span>
                              <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                                {ev.target || '/admin'} · {ev.ipHash ? ev.ipHash.slice(0, 8) : '—'}
                              </span>
                              {isSelf && (
                                <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                                  Bu senin cihazın
                                </span>
                              )}
                              {isAlreadyBanned && (
                                <span className="rounded-full border border-rose-400/40 bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
                                  Banlı
                                </span>
                              )}
                            </div>

                            {ev.preview && (
                              <p className="font-mono-tech break-all text-[11px] text-[var(--ink-primary)]">
                                Girdi: <span className="rounded bg-white/5 px-1.5 py-0.5">{ev.preview}</span>
                              </p>
                            )}

                            <p className="text-[11px] text-[var(--ink-muted)]">
                              {[ev.device, ev.city, ev.country].filter(Boolean).join(' · ') || 'Cihaz bilgisi yok'} ·{' '}
                              {ev.at ? new Date(ev.at).toLocaleString('tr-TR') : ''}
                            </p>
                          </div>

                          {!isSelf && ev.ipHash && !isAlreadyBanned && (
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                value={selectedScope}
                                onChange={(e) =>
                                  setBanScopeMap((prev) => ({ ...prev, [ev.id]: e.target.value }))
                                }
                                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1.5 text-[11px] text-[var(--ink-primary)]"
                              >
                                <option value="api">Sadece Admin/API</option>
                                <option value="full">Tam Site Engeli</option>
                              </select>
                              <select
                                value={String(selectedDur)}
                                onChange={(e) =>
                                  setBanDurMap((prev) => ({ ...prev, [ev.id]: Number(e.target.value) }))
                                }
                                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1.5 text-[11px] text-[var(--ink-primary)]"
                              >
                                <option value="60">1 Saat</option>
                                <option value="1440">24 Saat</option>
                                <option value="0">Kalıcı</option>
                              </select>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  postAdmin(
                                    {
                                      action: 'ban_ip',
                                      ipHash: ev.ipHash,
                                      scope: selectedScope,
                                      durationMinutes: selectedDur,
                                      reason: `${ev.category} (${ev.target || '/admin'})`,
                                      device: ev.device || '',
                                      country: ev.country || '',
                                      city: ev.city || '',
                                    },
                                    `${ev.ipHash.slice(0, 8)} banlandı.`
                                  )
                                }
                                className="cursor-pointer rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/30"
                              >
                                Banla
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 1.5 Otomatik Banlama Ayarları */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold">Otomatik Banlama Ayarları</h2>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                      SQL/XSS enjeksiyonu veya 5 hatalı admin şifresi denemesi yapan cihazlar otomatik banlanır; buradan verilecek yetkiyi seçebilirsin.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSecurityConfig((prev) => ({ ...prev, autoBanEnabled: !prev.autoBanEnabled }))
                    }
                    className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      securityConfig.autoBanEnabled
                        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 text-[var(--ink-muted)]'
                    }`}
                  >
                    {securityConfig.autoBanEnabled ? 'Oto-Ban: Açık' : 'Oto-Ban: Kapalı'}
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[var(--ink-muted)]">Varsayılan Yetki:</span>
                    <button
                      type="button"
                      onClick={() => setSecurityConfig((prev) => ({ ...prev, autoBanScope: 'full' }))}
                      className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                        securityConfig.autoBanScope === 'full'
                          ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                          : 'border-[var(--border-subtle)] text-[var(--ink-muted)]'
                      }`}
                    >
                      Tam Site Engeli
                    </button>
                    <button
                      type="button"
                      onClick={() => setSecurityConfig((prev) => ({ ...prev, autoBanScope: 'api' }))}
                      className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                        securityConfig.autoBanScope === 'api'
                          ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                          : 'border-[var(--border-subtle)] text-[var(--ink-muted)]'
                      }`}
                    >
                      Yarım Yetki (Sadece Admin/API)
                    </button>
                  </div>

                  <select
                    value={String(securityConfig.autoBanDurationMinutes)}
                    onChange={(e) =>
                      setSecurityConfig((prev) => ({
                        ...prev,
                        autoBanDurationMinutes: Number(e.target.value),
                      }))
                    }
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                  >
                    <option value="60">1 Saat</option>
                    <option value="1440">24 Saat</option>
                    <option value="0">Kalıcı</option>
                  </select>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      postAdmin(
                        { action: 'update_config', security: securityConfig },
                        'Oto-ban ayarları kaydedildi.'
                      )
                    }
                    className="cursor-pointer rounded-xl bg-[var(--ink-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90"
                  >
                    Kaydet
                  </button>
                </div>
              </div>

              {/* 2. Aktif Ban Listesi */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl">
                <h2 className="text-sm font-semibold">Aktif Ban Listesi ({bans.length})</h2>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Banlanma sebebini görebilir, tam/yarım yetki arasında geçiş yapabilir, banlı cihaza mesaj yazıp savunmasını okuyabilirsin.
                </p>

                <div className="mt-4 space-y-3">
                  {bans.length === 0 ? (
                    <p className="py-5 text-center text-xs text-[var(--ink-muted)]">
                      Şu an banlı cihaz/IP yok.
                    </p>
                  ) : (
                    bans.map((b) => {
                      const draftMsg =
                        banMsgMap[b.ipHash] !== undefined ? banMsgMap[b.ipHash] : b.adminMessage || '';
                      return (
                        <div
                          key={b.ipHash}
                          className="space-y-3 rounded-2xl border border-rose-400/25 bg-rose-500/5 p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono-tech font-semibold text-[var(--ink-primary)]">
                                  {b.ipHash.slice(0, 8)}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    b.auto
                                      ? 'border border-sky-400/40 bg-sky-500/15 text-sky-200'
                                      : 'border border-white/15 bg-white/10 text-[var(--ink-muted)]'
                                  }`}
                                >
                                  {b.auto ? 'Oto-Ban' : 'Manuel'}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    b.scope === 'full'
                                      ? 'border border-rose-400/40 bg-rose-500/20 text-rose-200'
                                      : 'border border-amber-400/40 bg-amber-500/15 text-amber-200'
                                  }`}
                                >
                                  {b.scope === 'full' ? 'Tam Site Engeli' : 'Yarım Yetki (Admin/API)'}
                                </span>
                                <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                                  {b.device || 'Bilinmeyen Cihaz'}
                                </span>
                                <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                                  📍 {[b.city, b.country].filter(Boolean).join(', ') || 'Konum Bilinmiyor'}
                                </span>
                                {b.createdAt && (
                                  <span className="text-[11px] text-[var(--ink-muted)]">
                                    Banlanma: {new Date(b.createdAt).toLocaleString('tr-TR')}
                                  </span>
                                )}
                                <span className="text-[11px] text-[var(--ink-muted)]">
                                  {b.expiresAt
                                    ? `Bitiş: ${new Date(b.expiresAt).toLocaleString('tr-TR')}`
                                    : 'Kalıcı'}
                                </span>
                                <div className="inline-flex flex-wrap items-center gap-1">
                                  {b.expiresAt ? (
                                    <>
                                      {[
                                        { label: '-15dk', delta: -15 },
                                        { label: '-1s', delta: -60 },
                                        { label: '+1s', delta: 60 },
                                        { label: '+1g', delta: 1440 },
                                      ].map((adj) => (
                                        <button
                                          key={adj.label}
                                          type="button"
                                          disabled={busy}
                                          onClick={() =>
                                            postAdmin(
                                              {
                                                action: 'update_ban_duration',
                                                ipHash: b.ipHash,
                                                deltaMinutes: adj.delta,
                                              },
                                              `${b.ipHash.slice(0, 8)} ban süresi güncellendi (${adj.label}).`
                                            )
                                          }
                                          className="cursor-pointer rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)] hover:bg-white/15"
                                        >
                                          {adj.label}
                                        </button>
                                      ))}
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          postAdmin(
                                            {
                                              action: 'update_ban_duration',
                                              ipHash: b.ipHash,
                                              permanent: true,
                                            },
                                            `${b.ipHash.slice(0, 8)} banı kalıcı yapıldı.`
                                          )
                                        }
                                        className="cursor-pointer rounded-full border border-rose-400/35 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/20"
                                      >
                                        Kalıcı Yap
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      {[
                                        { label: '1s Yap', minutes: 60 },
                                        { label: '24s Yap', minutes: 1440 },
                                        { label: '7g Yap', minutes: 10080 },
                                      ].map((preset) => (
                                        <button
                                          key={preset.label}
                                          type="button"
                                          disabled={busy}
                                          onClick={() =>
                                            postAdmin(
                                              {
                                                action: 'update_ban_duration',
                                                ipHash: b.ipHash,
                                                durationMinutes: preset.minutes,
                                              },
                                              `${b.ipHash.slice(0, 8)} ban süresi ${preset.label} olarak ayarlandı.`
                                            )
                                          }
                                          className="cursor-pointer rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)] hover:bg-white/15"
                                        >
                                          {preset.label}
                                        </button>
                                      ))}
                                    </>
                                  )}
                                </div>
                                {b.appealMessage && (
                                  <span className="rounded-full border border-sky-400/50 bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                                    📩 Savunma Var
                                  </span>
                                )}
                              </div>
                              {b.reason && (
                                <p className="text-[11px] text-rose-200/90">
                                  <span className="font-semibold">Sebep:</span> {b.reason}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  const nextScope = b.scope === 'full' ? 'api' : 'full';
                                  postAdmin(
                                    { action: 'update_ban_scope', ipHash: b.ipHash, scope: nextScope },
                                    `${b.ipHash.slice(0, 8)} yetkisi güncellendi (${
                                      nextScope === 'full' ? 'Tam Engel' : 'Yarım Yetki'
                                    }).`
                                  );
                                }}
                                className="cursor-pointer rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                              >
                                {b.scope === 'full' ? 'Yarım Yetkiye Çevir' : 'Tam Engele Çevir'}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  postAdmin(
                                    { action: 'unban_ip', ipHash: b.ipHash },
                                    `${b.ipHash.slice(0, 8)} banı kaldırıldı.`
                                  )
                                }
                                className="cursor-pointer rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                              >
                                Banı Kaldır
                              </button>
                            </div>
                          </div>

                          {/* Yönetici Mesajı & Savunma Kutusu */}
                          <div className="space-y-2 border-t border-white/10 pt-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={draftMsg}
                                maxLength={400}
                                onChange={(e) =>
                                  setBanMsgMap((prev) => ({ ...prev, [b.ipHash]: e.target.value }))
                                }
                                placeholder="Banlı cihaza mesaj yaz (yazarsan kullanıcı savunma gönderebilir)..."
                                className="min-w-[220px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 px-3 py-1.5 text-[11px] text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  postAdmin(
                                    {
                                      action: 'set_ban_message',
                                      ipHash: b.ipHash,
                                      message: draftMsg,
                                    },
                                    draftMsg.trim()
                                      ? `${b.ipHash.slice(0, 8)} cihazına mesaj gönderildi.`
                                      : `${b.ipHash.slice(0, 8)} mesajı temizlendi.`
                                  )
                                }
                                className="cursor-pointer rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
                              >
                                {draftMsg.trim() ? 'Mesaj Gönder / Güncelle' : 'Mesajı Sil'}
                              </button>
                            </div>

                            {b.adminMessage && (
                              <p className="text-[11px] text-sky-200/85">
                                <span className="font-semibold">Senin Mesajın:</span> {b.adminMessage}
                              </p>
                            )}

                            {b.appealMessage && (
                              <div className="rounded-xl border border-sky-400/35 bg-sky-500/10 p-3 text-[11px] text-sky-100">
                                <p className="font-semibold text-sky-300">
                                  Savunma ({b.ipHash.slice(0, 8)})
                                  {b.appealAt
                                    ? ` · ${new Date(b.appealAt).toLocaleString('tr-TR')}`
                                    : ''}
                                  :
                                </p>
                                <p className="mt-1 leading-relaxed">{b.appealMessage}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 3. Güvenlik & İşlem Günlüğü */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-6 backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">Güvenlik & İşlem Günlüğü</h2>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    Hatalı şifre denemeleri ve yönetici işlemleri (son 25 kayıt)
                  </p>
                </div>
                {auditLogs.length > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => postAdmin({ action: 'clear_audit' }, 'Güvenlik günlüğü temizlendi.')}
                    className="cursor-pointer rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    Günlüğü Temizle
                  </button>
                )}
              </div>

              <div className="mt-4 space-y-2">
                {auditLogs.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
                    Henüz güvenlik kaydı yok.
                  </p>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 px-4 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        {log.type === 'failed_login' ? (
                          <ShieldAlert className="h-4 w-4 text-rose-400" />
                        ) : (
                          <ShieldCheck className="h-4 w-4 text-emerald-400" />
                        )}
                        <span>{log.detail}</span>
                      </div>
                      <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                        {new Date(log.ts).toLocaleString('tr-TR')} · {log.ipHash}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
            </div>
          )}

          {tab === 'accounts' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-4">
                  <p className="text-[11px] text-[var(--ink-muted)]">Toplam Hesap</p>
                  <p className="mt-1 text-2xl font-bold">{accounts.length}</p>
                </div>
                <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4">
                  <p className="text-[11px] text-emerald-200/80">Çevrimiçi</p>
                  <p className="mt-1 text-2xl font-bold text-emerald-300">{accounts.filter((a) => a.online).length}</p>
                </div>
                <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4">
                  <p className="text-[11px] text-amber-200/80">Askıda</p>
                  <p className="mt-1 text-2xl font-bold text-amber-300">
                    {accounts.filter((a) => a.suspendedUntil > Date.now()).length}
                  </p>
                </div>
                <div className="rounded-2xl border border-rose-400/25 bg-rose-500/10 p-4">
                  <p className="text-[11px] text-rose-200/80">Yasaklı Hesap</p>
                  <p className="mt-1 text-2xl font-bold text-rose-300">{accounts.filter((a) => a.banned).length}</p>
                </div>
              </div>

              {tempPassInfo && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-4 text-xs text-emerald-100">
                  <div>
                    <p className="font-semibold">🔑 Geçici Şifre Üretildi ({tempPassInfo.username})</p>
                    <p className="mt-0.5 text-[11px] text-emerald-200/85">
                      Tek seferlik gösterilir: <code className="rounded bg-black/40 px-2 py-0.5 font-mono font-bold text-white">{tempPassInfo.tempPassword}</code>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(tempPassInfo.tempPassword).catch(() => {});
                        setNotice('Geçici şifre kopyalandı.');
                      }}
                      className="cursor-pointer rounded-xl border border-emerald-300/40 bg-emerald-500/25 px-3 py-1.5 font-semibold hover:bg-emerald-500/35"
                    >
                      Kopyala
                    </button>
                    <button
                      type="button"
                      onClick={() => setTempPassInfo(null)}
                      className="cursor-pointer rounded-xl border border-white/15 px-2.5 py-1.5 text-white/75 hover:text-white"
                    >
                      Kapat
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-5">
                <h2 className="text-sm font-semibold">Rozet Tasarla & Yönet</h2>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                  Kullanıcılara verebileceğin özel rozet adı ve emoji/logo görseli oluştur.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={20}
                    value={newBadgeLabel}
                    onChange={(e) => setNewBadgeLabel(e.target.value)}
                    placeholder="Rozet adı (ör. Moderatör)"
                    className="min-w-[150px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-3 py-2 text-xs focus:border-emerald-400/50 focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={8}
                    value={newBadgeEmoji}
                    onChange={(e) => setNewBadgeEmoji(e.target.value)}
                    placeholder="👑"
                    className="w-12 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-2 py-2 text-center text-xs"
                    title="Emoji"
                  />
                  <label className="cursor-pointer rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-medium text-white hover:bg-white/15">
                    {newBadgeLogoUrl ? '✓ Logo Hazır' : 'Logo Seç'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        const img = new Image();
                        const objUrl = URL.createObjectURL(f);
                        img.onload = () => {
                          try {
                            const canvas = document.createElement('canvas');
                            canvas.width = 48;
                            canvas.height = 48;
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(img, 0, 0, 48, 48);
                            setNewBadgeLogoUrl(canvas.toDataURL('image/png'));
                          } catch {
                            setError('Logo görseli işlenemedi.');
                          } finally {
                            URL.revokeObjectURL(objUrl);
                          }
                        };
                        img.onerror = () => URL.revokeObjectURL(objUrl);
                        img.src = objUrl;
                      }}
                      className="hidden"
                    />
                  </label>
                  {newBadgeLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setNewBadgeLogoUrl('')}
                      className="cursor-pointer rounded-xl border border-white/10 px-2 py-2 text-[11px] text-white/60 hover:text-white"
                      title="Logoyu temizle"
                    >
                      ✕
                    </button>
                  )}
                  <input
                    type="color"
                    value={newBadgeColor}
                    onChange={(e) => setNewBadgeColor(e.target.value)}
                    className="h-8 w-9 cursor-pointer rounded-lg border border-white/20 bg-transparent"
                    title="Rozet Rengi"
                  />
                  <button
                    type="button"
                    disabled={busy || !newBadgeLabel.trim()}
                    onClick={() => {
                      const label = newBadgeLabel.trim().slice(0, 20);
                      if (!label) return;
                      const badgeItem = {
                        id: `badge-${Date.now()}`,
                        label,
                        logo: newBadgeLogoUrl || newBadgeEmoji.trim() || '✦',
                        color: newBadgeColor || '#f59e0b',
                      };
                      const nextBadges = [...customBadges, badgeItem];
                      setCustomBadges(nextBadges);
                      setNewBadgeLabel('');
                      setNewBadgeLogoUrl('');
                      postAdmin(
                        { action: 'update_config', customBadges: nextBadges },
                        `"${label}" rozeti oluşturuldu.`
                      );
                    }}
                    className="cursor-pointer rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-black hover:bg-amber-300 disabled:opacity-45"
                  >
                    Rozet Oluştur
                  </button>
                </div>

                {customBadges.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3">
                    {customBadges.map((b) => (
                      <span
                        key={b.id}
                        style={{ borderColor: `${b.color || '#f59e0b'}66`, backgroundColor: `${b.color || '#f59e0b'}22` }}
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        {b.logo?.startsWith('data:image/') ? (
                          <img src={b.logo} alt="" className="h-3.5 w-3.5 rounded-sm object-cover" />
                        ) : (
                          <span>{b.logo || '✦'}</span>
                        )}
                        <span>{b.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextBadges = customBadges.filter((x) => x.id !== b.id);
                            setCustomBadges(nextBadges);
                            postAdmin(
                              { action: 'update_config', customBadges: nextBadges },
                              `"${b.label}" rozeti silindi.`
                            );
                          }}
                          className="ml-0.5 cursor-pointer text-white/60 hover:text-rose-300"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold">Kayıtlı Hesaplar</h2>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      Şifreler hash’li saklanır; özel mesaj (DM) içerikleri gizlilik gereği görüntülenmez.
                    </p>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                    <input
                      type="text"
                      value={accountSearch}
                      onChange={(e) => setAccountSearch(e.target.value)}
                      placeholder="Kullanıcı adı veya #ID ara..."
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/25 py-2 pr-3 pl-8 text-xs focus:border-emerald-400/50 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  {accounts
                    .filter((a) => {
                      const q = accountSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        a.username.toLowerCase().includes(q) ||
                        a.friendId.toLowerCase().includes(q)
                      );
                    })
                    .map((acc) => {
                      const isSuspended = acc.suspendedUntil > Date.now();
                      return (
                        <div
                          key={acc.norm}
                          className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-black/20 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {acc.avatar ? (
                              <img src={acc.avatar} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
                            ) : (
                              <div
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                                style={{ backgroundColor: acc.bgColor || '#10b981' }}
                              >
                                {acc.username.slice(0, 1).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-xs font-semibold">{acc.username}</span>
                                {acc.friendId && (
                                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/75">
                                    {acc.friendId}
                                  </span>
                                )}
                                {acc.badge && (
                                  <span
                                    style={{
                                      borderColor: `${acc.badgeColor || '#f59e0b'}66`,
                                      backgroundColor: `${acc.badgeColor || '#f59e0b'}22`,
                                    }}
                                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold text-white"
                                  >
                                    {acc.badgeLogo?.startsWith('data:image/') ? (
                                      <img src={acc.badgeLogo} alt="" className="h-3 w-3 rounded-sm object-cover" />
                                    ) : (
                                      <span>{acc.badgeLogo || '✦'}</span>
                                    )}
                                    <span>{acc.badge}</span>
                                  </span>
                                )}
                                {acc.banned && (
                                  <span className="rounded-full bg-rose-500/25 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
                                    Yasaklı
                                  </span>
                                )}
                                {isSuspended && (
                                  <span className="rounded-full bg-amber-500/25 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                    Askıda
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                                {!acc.showStatus
                                  ? 'Durum Gizli'
                                  : acc.online
                                    ? acc.roomCode
                                      ? `🟢 Seste (${acc.roomCode})`
                                      : `🟢 Çevrimiçi · ${acc.tool || 'Vitrin'}`
                                    : '⚫ Çevrimdışı'}{' '}
                                · {acc.friendsCount} arkadaş · Son: {acc.lastSeenAt ? new Date(acc.lastSeenAt).toLocaleString('tr-TR') : '-'}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <select
                              value={acc.badge || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                const presets = [
                                  { label: 'Onaylı', logo: '✓', color: '#10b981' },
                                  { label: 'VIP', logo: '💎', color: '#8b5cf6' },
                                  { label: 'Kurucu', logo: '👑', color: '#f59e0b' },
                                  ...customBadges,
                                ];
                                const found = presets.find((b) => b.label === val);
                                postAdmin(
                                  {
                                    action: 'admin_user_action',
                                    norm: acc.norm,
                                    subAction: 'set_badge',
                                    badge: val,
                                    badgeLogo: found?.logo || '',
                                    badgeColor: found?.color || '#f59e0b',
                                  },
                                  val ? `Rozet (${val}) atandı.` : 'Rozet kaldırıldı.'
                                );
                              }}
                              className="rounded-lg border border-[var(--border-subtle)] bg-black/40 px-2 py-1 text-[11px] text-white"
                              title="Rozet"
                            >
                              <option value="">Rozet: Yok</option>
                              <option value="Onaylı">✓ Onaylı</option>
                              <option value="VIP">💎 VIP</option>
                              <option value="Kurucu">👑 Kurucu</option>
                              {customBadges.map((b) => (
                                <option key={b.id} value={b.label}>
                                  {b.logo?.startsWith('data:image/') ? '🖼️ ' : `${b.logo || '✦'} `}
                                  {b.label}
                                </option>
                              ))}
                            </select>

                            {acc.avatar && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  postAdmin(
                                    { action: 'admin_user_action', norm: acc.norm, subAction: 'reset_avatar' },
                                    'Profil fotoğrafı sıfırlandı.'
                                  )
                                }
                                className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] hover:bg-white/10"
                              >
                                Foto Sıfırla
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                const nextName = window.prompt(
                                  `${acc.username} için yeni görünen ad girin (boş bırakırsanız Kullanıcı-XXXX yapılır):`,
                                  acc.username
                                );
                                if (nextName === null) return;
                                postAdmin(
                                  {
                                    action: 'admin_user_action',
                                    norm: acc.norm,
                                    subAction: 'reset_username',
                                    username: nextName.trim(),
                                  },
                                  nextName.trim() ? `Kullanıcı adı "${nextName.trim()}" olarak değiştirildi.` : 'Kullanıcı adı sıfırlandı.'
                                );
                              }}
                              className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] hover:bg-white/10"
                            >
                              Ad Değiştir
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                const res = await postAdmin(
                                  { action: 'admin_user_action', norm: acc.norm, subAction: 'reset_password' },
                                  `${acc.username} için geçici şifre oluşturuldu.`
                                );
                                if (res?.tempPassword) {
                                  setTempPassInfo({ username: acc.username, tempPassword: res.tempPassword });
                                }
                              }}
                              className="cursor-pointer rounded-lg border border-sky-400/35 bg-sky-500/15 px-2 py-1 text-[11px] text-sky-200 hover:bg-sky-500/25"
                            >
                              Şifre Sıfırla
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                postAdmin(
                                  {
                                    action: 'admin_user_action',
                                    norm: acc.norm,
                                    subAction: 'suspend',
                                    minutes: isSuspended ? 0 : 1440,
                                  },
                                  isSuspended ? 'Askı kaldırıldı.' : 'Hesap 24 saat askıya alındı.'
                                )
                              }
                              className="cursor-pointer rounded-lg border border-amber-400/35 bg-amber-500/15 px-2 py-1 text-[11px] text-amber-200 hover:bg-amber-500/25"
                            >
                              {isSuspended ? 'Askıyı Kaldır' : '24s Askı'}
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                postAdmin(
                                  {
                                    action: 'admin_user_action',
                                    norm: acc.norm,
                                    subAction: 'ban',
                                    banned: !acc.banned,
                                    reason: 'Yönetici kararı',
                                  },
                                  acc.banned ? 'Hesap yasağı kaldırıldı.' : 'Hesap yasaklandı.'
                                )
                              }
                              className={`cursor-pointer rounded-lg border px-2 py-1 text-[11px] ${
                                acc.banned
                                  ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                                  : 'border-rose-400/35 bg-rose-500/15 text-rose-200'
                              }`}
                            >
                              {acc.banned ? 'Yasağı Kaldır' : 'Hesabı Yasakla'}
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (!window.confirm(`${acc.username} hesabını kalıcı olarak silmek istiyor musun?`)) return;
                                postAdmin(
                                  { action: 'admin_user_action', norm: acc.norm, subAction: 'delete' },
                                  `${acc.username} hesabı kalıcı olarak silindi.`
                                );
                              }}
                              className="cursor-pointer rounded-lg border border-rose-500/40 bg-rose-600/20 px-2 py-1 text-[11px] text-rose-100 hover:bg-rose-600/35"
                              title="Hesabı Kalıcı Sil"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  {accounts.length === 0 && (
                    <p className="py-6 text-center text-xs text-[var(--ink-muted)]">Henüz kayıtlı hesap bulunmuyor.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'voice' && (
            <div className="space-y-4">
              {/* Live Voice Rooms */}
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-5">
                <h2 className="text-sm font-semibold">Rozet Tasarla & Yönet</h2>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                  Kullanıcılara verebileceğin özel rozet adı ve emoji/logo görseli oluştur.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={20}
                    value={newBadgeLabel}
                    onChange={(e) => setNewBadgeLabel(e.target.value)}
                    placeholder="Rozet adı (ör. Moderatör)"
                    className="min-w-[150px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-3 py-2 text-xs focus:border-emerald-400/50 focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={8}
                    value={newBadgeEmoji}
                    onChange={(e) => setNewBadgeEmoji(e.target.value)}
                    placeholder="👑"
                    className="w-12 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-2 py-2 text-center text-xs"
                    title="Emoji"
                  />
                  <label className="cursor-pointer rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-medium text-white hover:bg-white/15">
                    {newBadgeLogoUrl ? '✓ Logo Hazır' : 'Logo Seç'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        const img = new Image();
                        const objUrl = URL.createObjectURL(f);
                        img.onload = () => {
                          try {
                            const canvas = document.createElement('canvas');
                            canvas.width = 48;
                            canvas.height = 48;
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(img, 0, 0, 48, 48);
                            setNewBadgeLogoUrl(canvas.toDataURL('image/png'));
                          } catch {
                            setError('Logo görseli işlenemedi.');
                          } finally {
                            URL.revokeObjectURL(objUrl);
                          }
                        };
                        img.onerror = () => URL.revokeObjectURL(objUrl);
                        img.src = objUrl;
                      }}
                      className="hidden"
                    />
                  </label>
                  {newBadgeLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setNewBadgeLogoUrl('')}
                      className="cursor-pointer rounded-xl border border-white/10 px-2 py-2 text-[11px] text-white/60 hover:text-white"
                      title="Logoyu temizle"
                    >
                      ✕
                    </button>
                  )}
                  <input
                    type="color"
                    value={newBadgeColor}
                    onChange={(e) => setNewBadgeColor(e.target.value)}
                    className="h-8 w-9 cursor-pointer rounded-lg border border-white/20 bg-transparent"
                    title="Rozet Rengi"
                  />
                  <button
                    type="button"
                    disabled={busy || !newBadgeLabel.trim()}
                    onClick={() => {
                      const label = newBadgeLabel.trim().slice(0, 20);
                      if (!label) return;
                      const badgeItem = {
                        id: `badge-${Date.now()}`,
                        label,
                        logo: newBadgeLogoUrl || newBadgeEmoji.trim() || '✦',
                        color: newBadgeColor || '#f59e0b',
                      };
                      const nextBadges = [...customBadges, badgeItem];
                      setCustomBadges(nextBadges);
                      setNewBadgeLabel('');
                      setNewBadgeLogoUrl('');
                      postAdmin(
                        { action: 'update_config', customBadges: nextBadges },
                        `"${label}" rozeti oluşturuldu.`
                      );
                    }}
                    className="cursor-pointer rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-black hover:bg-amber-300 disabled:opacity-45"
                  >
                    Rozet Oluştur
                  </button>
                </div>

                {customBadges.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3">
                    {customBadges.map((b) => (
                      <span
                        key={b.id}
                        style={{ borderColor: `${b.color || '#f59e0b'}66`, backgroundColor: `${b.color || '#f59e0b'}22` }}
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        {b.logo?.startsWith('data:image/') ? (
                          <img src={b.logo} alt="" className="h-3.5 w-3.5 rounded-sm object-cover" />
                        ) : (
                          <span>{b.logo || '✦'}</span>
                        )}
                        <span>{b.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextBadges = customBadges.filter((x) => x.id !== b.id);
                            setCustomBadges(nextBadges);
                            postAdmin(
                              { action: 'update_config', customBadges: nextBadges },
                              `"${b.label}" rozeti silindi.`
                            );
                          }}
                          className="ml-0.5 cursor-pointer text-white/60 hover:text-rose-300"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold">Canlı Kora Ses Odaları ({voiceRooms.length})</h2>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      Yalnızca oda meta verileri görüntülenir; ses ve sohbet içerikleri gizlidir.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchAdminData(password, true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs hover:bg-white/5"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Yenile
                  </button>
                </div>

                <div className="space-y-2.5">
                  {voiceRooms.map((room) => (
                    <div
                      key={room.roomCode}
                      className="rounded-2xl border border-[var(--border-subtle)] bg-black/20 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-emerald-500/20 px-2 py-0.5 font-mono text-xs font-bold text-emerald-200">
                            {room.roomCode}
                          </span>
                          <span className="text-xs font-medium">
                            {room.peerCount}/{room.maxPeers} kişi
                          </span>
                          {room.locked && (
                            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-200">Kilitli</span>
                          )}
                          {room.hasPasscode && (
                            <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] text-sky-200">Şifreli</span>
                          )}
                          {room.hasScreenShare && (
                            <span className="rounded-full bg-purple-500/20 px-2 py-0.5 text-[10px] text-purple-200">Ekran Açık</span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            postAdmin({ action: 'voice_close_room', roomCode: room.roomCode }, `Oda (${room.roomCode}) kapatıldı.`)
                          }
                          className="cursor-pointer rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 py-1 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/30"
                        >
                          Odayı Kapat
                        </button>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {room.peers.map((p) => (
                          <div
                            key={p.peerId}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-[11px]"
                          >
                            <span>{p.isHost ? '👑 ' : ''}{p.name}</span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                postAdmin(
                                  { action: 'voice_kick_peer', roomCode: room.roomCode, peerId: p.peerId },
                                  `${p.name} odadan çıkarıldı.`
                                )
                              }
                              className="cursor-pointer text-rose-300 hover:text-rose-200"
                              title="Odadan At"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  {voiceRooms.length === 0 && (
                    <p className="py-5 text-center text-xs text-[var(--ink-muted)]">Şu anda aktif ses odası yok.</p>
                  )}
                </div>

                {/* Global Voice Announcement */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!voiceBroadcastText.trim()) return;
                    postAdmin(
                      { action: 'voice_broadcast', text: voiceBroadcastText.trim() },
                      'Sistem duyurusu aktif odalara gönderildi.'
                    ).then((res) => {
                      if (res?.ok) setVoiceBroadcastText('');
                    });
                  }}
                  className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4"
                >
                  <input
                    type="text"
                    value={voiceBroadcastText}
                    onChange={(e) => setVoiceBroadcastText(e.target.value)}
                    placeholder="Aktif tüm ses odalarına sistem mesajı gönder..."
                    className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-3 py-2 text-xs focus:border-emerald-400/50 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy || !voiceBroadcastText.trim()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-black hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" /> Odalara Gönder
                  </button>
                </form>
              </div>

              {/* Music & Soundboard Controls */}
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-5">
                <h2 className="text-sm font-semibold">Rozet Tasarla & Yönet</h2>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                  Kullanıcılara verebileceğin özel rozet adı ve emoji/logo görseli oluştur.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={20}
                    value={newBadgeLabel}
                    onChange={(e) => setNewBadgeLabel(e.target.value)}
                    placeholder="Rozet adı (ör. Moderatör)"
                    className="min-w-[150px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-3 py-2 text-xs focus:border-emerald-400/50 focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={8}
                    value={newBadgeEmoji}
                    onChange={(e) => setNewBadgeEmoji(e.target.value)}
                    placeholder="👑"
                    className="w-12 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-2 py-2 text-center text-xs"
                    title="Emoji"
                  />
                  <label className="cursor-pointer rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-medium text-white hover:bg-white/15">
                    {newBadgeLogoUrl ? '✓ Logo Hazır' : 'Logo Seç'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        const img = new Image();
                        const objUrl = URL.createObjectURL(f);
                        img.onload = () => {
                          try {
                            const canvas = document.createElement('canvas');
                            canvas.width = 48;
                            canvas.height = 48;
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(img, 0, 0, 48, 48);
                            setNewBadgeLogoUrl(canvas.toDataURL('image/png'));
                          } catch {
                            setError('Logo görseli işlenemedi.');
                          } finally {
                            URL.revokeObjectURL(objUrl);
                          }
                        };
                        img.onerror = () => URL.revokeObjectURL(objUrl);
                        img.src = objUrl;
                      }}
                      className="hidden"
                    />
                  </label>
                  {newBadgeLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setNewBadgeLogoUrl('')}
                      className="cursor-pointer rounded-xl border border-white/10 px-2 py-2 text-[11px] text-white/60 hover:text-white"
                      title="Logoyu temizle"
                    >
                      ✕
                    </button>
                  )}
                  <input
                    type="color"
                    value={newBadgeColor}
                    onChange={(e) => setNewBadgeColor(e.target.value)}
                    className="h-8 w-9 cursor-pointer rounded-lg border border-white/20 bg-transparent"
                    title="Rozet Rengi"
                  />
                  <button
                    type="button"
                    disabled={busy || !newBadgeLabel.trim()}
                    onClick={() => {
                      const label = newBadgeLabel.trim().slice(0, 20);
                      if (!label) return;
                      const badgeItem = {
                        id: `badge-${Date.now()}`,
                        label,
                        logo: newBadgeLogoUrl || newBadgeEmoji.trim() || '✦',
                        color: newBadgeColor || '#f59e0b',
                      };
                      const nextBadges = [...customBadges, badgeItem];
                      setCustomBadges(nextBadges);
                      setNewBadgeLabel('');
                      setNewBadgeLogoUrl('');
                      postAdmin(
                        { action: 'update_config', customBadges: nextBadges },
                        `"${label}" rozeti oluşturuldu.`
                      );
                    }}
                    className="cursor-pointer rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-black hover:bg-amber-300 disabled:opacity-45"
                  >
                    Rozet Oluştur
                  </button>
                </div>

                {customBadges.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3">
                    {customBadges.map((b) => (
                      <span
                        key={b.id}
                        style={{ borderColor: `${b.color || '#f59e0b'}66`, backgroundColor: `${b.color || '#f59e0b'}22` }}
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        {b.logo?.startsWith('data:image/') ? (
                          <img src={b.logo} alt="" className="h-3.5 w-3.5 rounded-sm object-cover" />
                        ) : (
                          <span>{b.logo || '✦'}</span>
                        )}
                        <span>{b.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextBadges = customBadges.filter((x) => x.id !== b.id);
                            setCustomBadges(nextBadges);
                            postAdmin(
                              { action: 'update_config', customBadges: nextBadges },
                              `"${b.label}" rozeti silindi.`
                            );
                          }}
                          className="ml-0.5 cursor-pointer text-white/60 hover:text-rose-300"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-5">
                  <h2 className="text-sm font-semibold">Müzik & Arama Kontrolleri</h2>
                  <div className="mt-3 space-y-2.5 text-xs">
                    {[
                      { key: 'musicEnabled', label: 'Oda Müzik Çalar Özelliği' },
                      { key: 'audiusEnabled', label: 'Audius Reklamsız Arama' },
                      { key: 'youtubeEnabled', label: 'YouTube Arama & Senkronizasyon' },
                    ].map((row) => (
                      <label
                        key={row.key}
                        className="flex cursor-pointer items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-black/20 px-3.5 py-2.5"
                      >
                        <span>{row.label}</span>
                        <input
                          type="checkbox"
                          checked={voiceControls[row.key] !== false}
                          onChange={(e) =>
                            setVoiceControls((prev) => ({ ...prev, [row.key]: e.target.checked }))
                          }
                          className="h-4 w-4 accent-emerald-400"
                        />
                      </label>
                    ))}
                  </div>

                  <h3 className="mt-4 text-xs font-semibold text-[var(--ink-muted)]">Varsayılan Ses Tahtası Efektleri</h3>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {[
                      { id: 'horn', label: 'Korna', emoji: '📣' },
                      { id: 'clap', label: 'Alkış', emoji: '👏' },
                      { id: 'bell', label: 'Zil', emoji: '🔔' },
                      { id: 'drum', label: 'Davul', emoji: '🥁' },
                      { id: 'tada', label: 'Tada!', emoji: '🎉' },
                      { id: 'beep', label: 'Bip', emoji: '🔊' },
                    ].map((fx) => {
                      const enabled = !(voiceControls.disabledSoundboardIds || []).includes(fx.id);
                      return (
                        <button
                          key={fx.id}
                          type="button"
                          onClick={() =>
                            setVoiceControls((prev) => {
                              const cur = new Set(prev.disabledSoundboardIds || []);
                              if (cur.has(fx.id)) cur.delete(fx.id);
                              else cur.add(fx.id);
                              return { ...prev, disabledSoundboardIds: Array.from(cur) };
                            })
                          }
                          className={`cursor-pointer rounded-xl border px-2 py-2 text-[11px] font-medium ${
                            enabled
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
                              : 'border-white/10 bg-black/30 text-white/40 line-through'
                          }`}
                        >
                          {fx.emoji} {fx.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Extra Global Soundboard Effects */}
                  <div className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                    <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Özel Global Ses Efekti Ekle (max 300 KB)</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        value={newEffectEmoji}
                        onChange={(e) => setNewEffectEmoji(e.target.value)}
                        className="w-12 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-2 py-1.5 text-center text-xs"
                        placeholder="🔊"
                      />
                      <input
                        type="text"
                        value={newEffectLabel}
                        onChange={(e) => setNewEffectLabel(e.target.value)}
                        className="min-w-[120px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-2.5 py-1.5 text-xs"
                        placeholder="Efekt adı..."
                      />
                      <label className="cursor-pointer rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/15">
                        {newEffectFileName ? `✓ ${newEffectFileName.slice(0, 14)}` : 'Ses Dosyası Seç'}
                        <input
                          type="file"
                          accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            if (f.size > 300 * 1024) {
                              setError('Ses efekti en fazla 300 KB olabilir.');
                              return;
                            }
                            setError('');
                            const baseName = f.name.replace(/\.[^.]+$/, '').slice(0, 20);
                            setNewEffectFileName(f.name);
                            if (!newEffectLabel.trim()) setNewEffectLabel(baseName);
                            const r = new FileReader();
                            r.onload = () => setNewEffectDataUrl(String(r.result || ''));
                            r.readAsDataURL(f);
                          }}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={busy || !newEffectDataUrl}
                        onClick={() => {
                          if (!newEffectDataUrl) {
                            setError('Önce bir ses dosyası seçin.');
                            return;
                          }
                          const label = (newEffectLabel.trim() || newEffectFileName.replace(/\.[^.]+$/, '') || 'Efekt').slice(0, 20);
                          const item = {
                            id: `fx-${Date.now()}`,
                            label,
                            emoji: newEffectEmoji.trim().slice(0, 4) || '🔊',
                            dataUrl: newEffectDataUrl,
                          };
                          const nextControls = {
                            ...voiceControls,
                            extraSoundboardEffects: [...(voiceControls.extraSoundboardEffects || []), item],
                          };
                          setVoiceControls(nextControls);
                          setNewEffectLabel('');
                          setNewEffectDataUrl('');
                          setNewEffectFileName('');
                          postAdmin(
                            { action: 'update_config', voiceControls: nextControls },
                            `Yeni global ses efekti (${item.label}) eklendi ve kaydedildi.`
                          );
                        }}
                        className="cursor-pointer rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-45"
                      >
                        Ekle
                      </button>
                    </div>
                    {(voiceControls.extraSoundboardEffects || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {voiceControls.extraSoundboardEffects.map((fx) => (
                          <span
                            key={fx.id}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 text-[11px]"
                          >
                            {fx.emoji} {fx.label}
                            <button
                              type="button"
                              onClick={() =>
                                setVoiceControls((prev) => ({
                                  ...prev,
                                  extraSoundboardEffects: (prev.extraSoundboardEffects || []).filter((x) => x.id !== fx.id),
                                }))
                              }
                              className="cursor-pointer text-rose-300"
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      postAdmin(
                        { action: 'update_config', voiceControls },
                        'Müzik ve ses tahtası ayarları kaydedildi.'
                      )
                    }
                    className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-black hover:bg-emerald-400"
                  >
                    <Save className="h-3.5 w-3.5" /> Ayarları Kaydet
                  </button>
                </div>

                {/* Top Music Searches */}
                <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-5">
                <h2 className="text-sm font-semibold">Rozet Tasarla & Yönet</h2>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                  Kullanıcılara verebileceğin özel rozet adı ve emoji/logo görseli oluştur.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={20}
                    value={newBadgeLabel}
                    onChange={(e) => setNewBadgeLabel(e.target.value)}
                    placeholder="Rozet adı (ör. Moderatör)"
                    className="min-w-[150px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-3 py-2 text-xs focus:border-emerald-400/50 focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={8}
                    value={newBadgeEmoji}
                    onChange={(e) => setNewBadgeEmoji(e.target.value)}
                    placeholder="👑"
                    className="w-12 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-2 py-2 text-center text-xs"
                    title="Emoji"
                  />
                  <label className="cursor-pointer rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-medium text-white hover:bg-white/15">
                    {newBadgeLogoUrl ? '✓ Logo Hazır' : 'Logo Seç'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        const img = new Image();
                        const objUrl = URL.createObjectURL(f);
                        img.onload = () => {
                          try {
                            const canvas = document.createElement('canvas');
                            canvas.width = 48;
                            canvas.height = 48;
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(img, 0, 0, 48, 48);
                            setNewBadgeLogoUrl(canvas.toDataURL('image/png'));
                          } catch {
                            setError('Logo görseli işlenemedi.');
                          } finally {
                            URL.revokeObjectURL(objUrl);
                          }
                        };
                        img.onerror = () => URL.revokeObjectURL(objUrl);
                        img.src = objUrl;
                      }}
                      className="hidden"
                    />
                  </label>
                  {newBadgeLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setNewBadgeLogoUrl('')}
                      className="cursor-pointer rounded-xl border border-white/10 px-2 py-2 text-[11px] text-white/60 hover:text-white"
                      title="Logoyu temizle"
                    >
                      ✕
                    </button>
                  )}
                  <input
                    type="color"
                    value={newBadgeColor}
                    onChange={(e) => setNewBadgeColor(e.target.value)}
                    className="h-8 w-9 cursor-pointer rounded-lg border border-white/20 bg-transparent"
                    title="Rozet Rengi"
                  />
                  <button
                    type="button"
                    disabled={busy || !newBadgeLabel.trim()}
                    onClick={() => {
                      const label = newBadgeLabel.trim().slice(0, 20);
                      if (!label) return;
                      const badgeItem = {
                        id: `badge-${Date.now()}`,
                        label,
                        logo: newBadgeLogoUrl || newBadgeEmoji.trim() || '✦',
                        color: newBadgeColor || '#f59e0b',
                      };
                      const nextBadges = [...customBadges, badgeItem];
                      setCustomBadges(nextBadges);
                      setNewBadgeLabel('');
                      setNewBadgeLogoUrl('');
                      postAdmin(
                        { action: 'update_config', customBadges: nextBadges },
                        `"${label}" rozeti oluşturuldu.`
                      );
                    }}
                    className="cursor-pointer rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-black hover:bg-amber-300 disabled:opacity-45"
                  >
                    Rozet Oluştur
                  </button>
                </div>

                {customBadges.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3">
                    {customBadges.map((b) => (
                      <span
                        key={b.id}
                        style={{ borderColor: `${b.color || '#f59e0b'}66`, backgroundColor: `${b.color || '#f59e0b'}22` }}
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        {b.logo?.startsWith('data:image/') ? (
                          <img src={b.logo} alt="" className="h-3.5 w-3.5 rounded-sm object-cover" />
                        ) : (
                          <span>{b.logo || '✦'}</span>
                        )}
                        <span>{b.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextBadges = customBadges.filter((x) => x.id !== b.id);
                            setCustomBadges(nextBadges);
                            postAdmin(
                              { action: 'update_config', customBadges: nextBadges },
                              `"${b.label}" rozeti silindi.`
                            );
                          }}
                          className="ml-0.5 cursor-pointer text-white/60 hover:text-rose-300"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold">En Çok Aranan Şarkılar</h2>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-[var(--ink-muted)]">
                      Toplam Arama: {musicStats.totalSearches || 0}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                    Anonim arama sayacıdır; kullanıcı kimliğiyle eşleştirilmez.
                  </p>
                  <div className="mt-3 space-y-1.5">
                    {(musicStats.topQueries || []).map((q, idx) => (
                      <div
                        key={q.query}
                        className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-black/20 px-3 py-2 text-xs"
                      >
                        <span className="truncate">
                          <span className="mr-2 font-mono text-[11px] text-white/45">#{idx + 1}</span>
                          {q.query}
                        </span>
                        <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                          {q.count}
                        </span>
                      </div>
                    ))}
                    {(!musicStats.topQueries || musicStats.topQueries.length === 0) && (
                      <p className="py-6 text-center text-xs text-[var(--ink-muted)]">Henüz müzik arama verisi yok.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'drop' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-4">
                  <p className="text-[11px] text-[var(--ink-muted)]">Aktif Drop Odaları</p>
                  <p className="mt-1 text-2xl font-bold">{dropOverview.rooms?.length || 0}</p>
                </div>
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-4">
                  <p className="text-[11px] text-[var(--ink-muted)]">Yakın Ağ Oturumu</p>
                  <p className="mt-1 text-2xl font-bold">{dropOverview.nearbySessions || 0}</p>
                </div>
                <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4">
                  <p className="text-[11px] text-emerald-200/80">Toplam Oda Oturumu</p>
                  <p className="mt-1 text-2xl font-bold text-emerald-300">{dropStats.totalSessions || 0}</p>
                </div>
                <div className="rounded-2xl border border-sky-400/25 bg-sky-500/10 p-4">
                  <p className="text-[11px] text-sky-200/80">Toplam P2P Sinyali</p>
                  <p className="mt-1 text-2xl font-bold text-sky-300">{dropStats.totalOffers || 0}</p>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-5">
                <h2 className="text-sm font-semibold">Rozet Tasarla & Yönet</h2>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                  Kullanıcılara verebileceğin özel rozet adı ve emoji/logo görseli oluştur.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={20}
                    value={newBadgeLabel}
                    onChange={(e) => setNewBadgeLabel(e.target.value)}
                    placeholder="Rozet adı (ör. Moderatör)"
                    className="min-w-[150px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-3 py-2 text-xs focus:border-emerald-400/50 focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={8}
                    value={newBadgeEmoji}
                    onChange={(e) => setNewBadgeEmoji(e.target.value)}
                    placeholder="👑"
                    className="w-12 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-2 py-2 text-center text-xs"
                    title="Emoji"
                  />
                  <label className="cursor-pointer rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-medium text-white hover:bg-white/15">
                    {newBadgeLogoUrl ? '✓ Logo Hazır' : 'Logo Seç'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        const img = new Image();
                        const objUrl = URL.createObjectURL(f);
                        img.onload = () => {
                          try {
                            const canvas = document.createElement('canvas');
                            canvas.width = 48;
                            canvas.height = 48;
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(img, 0, 0, 48, 48);
                            setNewBadgeLogoUrl(canvas.toDataURL('image/png'));
                          } catch {
                            setError('Logo görseli işlenemedi.');
                          } finally {
                            URL.revokeObjectURL(objUrl);
                          }
                        };
                        img.onerror = () => URL.revokeObjectURL(objUrl);
                        img.src = objUrl;
                      }}
                      className="hidden"
                    />
                  </label>
                  {newBadgeLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setNewBadgeLogoUrl('')}
                      className="cursor-pointer rounded-xl border border-white/10 px-2 py-2 text-[11px] text-white/60 hover:text-white"
                      title="Logoyu temizle"
                    >
                      ✕
                    </button>
                  )}
                  <input
                    type="color"
                    value={newBadgeColor}
                    onChange={(e) => setNewBadgeColor(e.target.value)}
                    className="h-8 w-9 cursor-pointer rounded-lg border border-white/20 bg-transparent"
                    title="Rozet Rengi"
                  />
                  <button
                    type="button"
                    disabled={busy || !newBadgeLabel.trim()}
                    onClick={() => {
                      const label = newBadgeLabel.trim().slice(0, 20);
                      if (!label) return;
                      const badgeItem = {
                        id: `badge-${Date.now()}`,
                        label,
                        logo: newBadgeLogoUrl || newBadgeEmoji.trim() || '✦',
                        color: newBadgeColor || '#f59e0b',
                      };
                      const nextBadges = [...customBadges, badgeItem];
                      setCustomBadges(nextBadges);
                      setNewBadgeLabel('');
                      setNewBadgeLogoUrl('');
                      postAdmin(
                        { action: 'update_config', customBadges: nextBadges },
                        `"${label}" rozeti oluşturuldu.`
                      );
                    }}
                    className="cursor-pointer rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-black hover:bg-amber-300 disabled:opacity-45"
                  >
                    Rozet Oluştur
                  </button>
                </div>

                {customBadges.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3">
                    {customBadges.map((b) => (
                      <span
                        key={b.id}
                        style={{ borderColor: `${b.color || '#f59e0b'}66`, backgroundColor: `${b.color || '#f59e0b'}22` }}
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        {b.logo?.startsWith('data:image/') ? (
                          <img src={b.logo} alt="" className="h-3.5 w-3.5 rounded-sm object-cover" />
                        ) : (
                          <span>{b.logo || '✦'}</span>
                        )}
                        <span>{b.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextBadges = customBadges.filter((x) => x.id !== b.id);
                            setCustomBadges(nextBadges);
                            postAdmin(
                              { action: 'update_config', customBadges: nextBadges },
                              `"${b.label}" rozeti silindi.`
                            );
                          }}
                          className="ml-0.5 cursor-pointer text-white/60 hover:text-rose-300"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-5">
                  <h2 className="text-sm font-semibold">Aktif Kora Drop Odaları</h2>
                  <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    Dosya adları ve içerikleri P2P aktarıldığı için görüntülenmez.
                  </p>
                  <div className="mt-3 space-y-2">
                    {(dropOverview.rooms || []).map((r) => (
                      <div
                        key={r.roomCode}
                        className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-black/20 px-3.5 py-2.5 text-xs"
                      >
                        <span className="font-mono font-bold text-emerald-300">{r.roomCode}</span>
                        <span className="text-[var(--ink-muted)]">
                          {r.peerCount} cihaz {r.locked ? '· Kilitli' : ''}
                        </span>
                      </div>
                    ))}
                    {(!dropOverview.rooms || dropOverview.rooms.length === 0) && (
                      <p className="py-5 text-center text-xs text-[var(--ink-muted)]">Aktif Kora Drop odası yok.</p>
                    )}
                  </div>
                </div>

                <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-5">
                <h2 className="text-sm font-semibold">Rozet Tasarla & Yönet</h2>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                  Kullanıcılara verebileceğin özel rozet adı ve emoji/logo görseli oluştur.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    maxLength={20}
                    value={newBadgeLabel}
                    onChange={(e) => setNewBadgeLabel(e.target.value)}
                    placeholder="Rozet adı (ör. Moderatör)"
                    className="min-w-[150px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-3 py-2 text-xs focus:border-emerald-400/50 focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={8}
                    value={newBadgeEmoji}
                    onChange={(e) => setNewBadgeEmoji(e.target.value)}
                    placeholder="👑"
                    className="w-12 rounded-xl border border-[var(--border-subtle)] bg-black/25 px-2 py-2 text-center text-xs"
                    title="Emoji"
                  />
                  <label className="cursor-pointer rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-medium text-white hover:bg-white/15">
                    {newBadgeLogoUrl ? '✓ Logo Hazır' : 'Logo Seç'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        const img = new Image();
                        const objUrl = URL.createObjectURL(f);
                        img.onload = () => {
                          try {
                            const canvas = document.createElement('canvas');
                            canvas.width = 48;
                            canvas.height = 48;
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(img, 0, 0, 48, 48);
                            setNewBadgeLogoUrl(canvas.toDataURL('image/png'));
                          } catch {
                            setError('Logo görseli işlenemedi.');
                          } finally {
                            URL.revokeObjectURL(objUrl);
                          }
                        };
                        img.onerror = () => URL.revokeObjectURL(objUrl);
                        img.src = objUrl;
                      }}
                      className="hidden"
                    />
                  </label>
                  {newBadgeLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setNewBadgeLogoUrl('')}
                      className="cursor-pointer rounded-xl border border-white/10 px-2 py-2 text-[11px] text-white/60 hover:text-white"
                      title="Logoyu temizle"
                    >
                      ✕
                    </button>
                  )}
                  <input
                    type="color"
                    value={newBadgeColor}
                    onChange={(e) => setNewBadgeColor(e.target.value)}
                    className="h-8 w-9 cursor-pointer rounded-lg border border-white/20 bg-transparent"
                    title="Rozet Rengi"
                  />
                  <button
                    type="button"
                    disabled={busy || !newBadgeLabel.trim()}
                    onClick={() => {
                      const label = newBadgeLabel.trim().slice(0, 20);
                      if (!label) return;
                      const badgeItem = {
                        id: `badge-${Date.now()}`,
                        label,
                        logo: newBadgeLogoUrl || newBadgeEmoji.trim() || '✦',
                        color: newBadgeColor || '#f59e0b',
                      };
                      const nextBadges = [...customBadges, badgeItem];
                      setCustomBadges(nextBadges);
                      setNewBadgeLabel('');
                      setNewBadgeLogoUrl('');
                      postAdmin(
                        { action: 'update_config', customBadges: nextBadges },
                        `"${label}" rozeti oluşturuldu.`
                      );
                    }}
                    className="cursor-pointer rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-black hover:bg-amber-300 disabled:opacity-45"
                  >
                    Rozet Oluştur
                  </button>
                </div>

                {customBadges.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3">
                    {customBadges.map((b) => (
                      <span
                        key={b.id}
                        style={{ borderColor: `${b.color || '#f59e0b'}66`, backgroundColor: `${b.color || '#f59e0b'}22` }}
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        {b.logo?.startsWith('data:image/') ? (
                          <img src={b.logo} alt="" className="h-3.5 w-3.5 rounded-sm object-cover" />
                        ) : (
                          <span>{b.logo || '✦'}</span>
                        )}
                        <span>{b.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextBadges = customBadges.filter((x) => x.id !== b.id);
                            setCustomBadges(nextBadges);
                            postAdmin(
                              { action: 'update_config', customBadges: nextBadges },
                              `"${b.label}" rozeti silindi.`
                            );
                          }}
                          className="ml-0.5 cursor-pointer text-white/60 hover:text-rose-300"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-5">
                  <h2 className="text-sm font-semibold">DM & Sosyal Spam Limitleri</h2>
                  <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    Limitleri aşan hesaplar otomatik engellenir ve Güvenlik günlüğüne kaydedilir.
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    {[
                      { key: 'dmPerMinute', label: 'Dakikada Max DM' },
                      { key: 'friendReqPerMinute', label: 'Dakikada Max İstek' },
                      { key: 'invitePerMinute', label: 'Dakikada Max Davet' },
                      { key: 'maxFriends', label: 'Max Arkadaş Sayısı' },
                    ].map((field) => (
                      <label key={field.key} className="space-y-1">
                        <span className="block text-[11px] text-[var(--ink-muted)]">{field.label}</span>
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={socialLimits[field.key] ?? 10}
                          onChange={(e) =>
                            setSocialLimits((prev) => ({ ...prev, [field.key]: Number(e.target.value) || 1 }))
                          }
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-black/25 px-3 py-2 text-xs"
                        />
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      postAdmin(
                        { action: 'update_config', socialLimits },
                        'DM ve sosyal spam limitleri güncellendi.'
                      )
                    }
                    className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-black hover:bg-emerald-400"
                  >
                    <Save className="h-3.5 w-3.5" /> Limitleri Kaydet
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Mobile Floating Bottom Navigation Bar (2-row 5-col grid, all 9 tabs visible) */}
          <nav
            aria-label="Mobil yönetici alt menüsü"
            className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 grid grid-cols-5 gap-1 rounded-2xl border border-white/15 bg-[var(--bg-secondary)]/95 p-1.5 shadow-[0_18px_45px_rgba(0,0,0,0.65)] backdrop-blur-2xl md:hidden"
          >
            {[
              { id: 'overview', label: 'Genel', icon: BarChart3, badge: 0 },
              { id: 'suggestions', label: 'Öneri', icon: Lightbulb, badge: pendingCount },
              { id: 'feedback', label: 'Kutu', icon: Inbox, badge: unresolvedFeedbackCount },
              { id: 'accounts', label: 'Hesap', icon: Users, badge: accounts.filter((a) => a.online).length },
              { id: 'voice', label: 'Ses', icon: Volume2, badge: voiceRooms.length },
              { id: 'drop', label: 'Drop', icon: Share2, badge: dropOverview.rooms?.length || 0 },
              { id: 'controls', label: 'Araçlar', icon: Sliders, badge: 0 },
              { id: 'notifications', label: 'Bildirim', icon: Bell, badge: 0 },
              {
                id: 'security',
                label: 'Güvenlik',
                icon: ShieldCheck,
                badge: bans.length,
                danger: bans.length > 0,
              },
            ].map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    setNotice('');
                    setError('');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`relative flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition-all ${
                    active
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)] shadow-sm'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="max-w-full truncate px-0.5">{t.label}</span>
                  {t.badge > 0 && (
                    <span
                      className={`absolute top-1 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none ${
                        active
                          ? 'bg-[var(--bg-primary)] text-[var(--ink-primary)]'
                          : t.danger
                            ? 'bg-rose-500 text-white'
                            : 'bg-amber-400 text-black'
                      }`}
                    >
                      {t.badge > 99 ? '99+' : t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </motion.main>
  );
}

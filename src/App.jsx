import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { ArrowLeft, Bug, Megaphone, MessageSquare, PhoneCall, ShieldAlert, Wrench, X } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import AtmosBackground from './components/AtmosBackground';
import StudioHeader, { TOOLS_LIST } from './components/StudioHeader';
import { THEME_PRESETS } from './utils/themePresets';
import MutoscopeToolStage from './components/MutoscopeToolStage';
import PwaBottomBar from './components/PwaBottomBar';
import ToastHost from './components/ToastHost';
import { accountGetMe, accountPost, getAccountToken } from './utils/accountClient';
import { getLocalizedTool, useLanguage } from './utils/i18n.jsx';

const AccountDrawer = lazy(() => import('./components/AccountDrawer'));

const ThemeCustomizer = lazy(() => import('./components/ThemeCustomizer'));
const SealModal = lazy(() => import('./components/SealModal'));
const SuggestionBoardModal = lazy(() => import('./components/SuggestionBoardModal'));
const ToolFeedbackModal = lazy(() => import('./components/ToolFeedbackModal'));
const AdminDashboardPage = lazy(() => import('./components/AdminDashboardPage'));
const ToolsHome = lazy(() => import('./components/ToolsHome'));
const CommandPaletteModal = lazy(() => import('./components/CommandPaletteModal'));
const PrivacyModal = lazy(() => import('./components/PrivacyModal'));
const SettingsModal = lazy(() => import('./components/SettingsModal'));

const CyberChefTool = lazy(() => import('./tools/CyberChefTool'));
const SecurityHashJwtTool = lazy(() => import('./tools/SecurityHashJwtTool'));
const PhishingUrlTool = lazy(() => import('./tools/PhishingUrlTool'));
const ExifPrivacyTool = lazy(() => import('./tools/ExifPrivacyTool'));
const QrTool = lazy(() => import('./tools/QrTool'));
const ImageTool = lazy(() => import('./tools/ImageTool'));
const ColorTool = lazy(() => import('./tools/ColorTool'));
const SpeedTestTool = lazy(() => import('./tools/SpeedTestTool'));
const PdfTool = lazy(() => import('./tools/PdfTool'));
const SteganographyTool = lazy(() => import('./tools/SteganographyTool'));
const SecretNoteTool = lazy(() => import('./tools/SecretNoteTool'));
const PasswordBreachTool = lazy(() => import('./tools/PasswordBreachTool'));
const FileVaultTool = lazy(() => import('./tools/FileVaultTool'));
const CurrencyGoldTool = lazy(() => import('./tools/CurrencyGoldTool'));
const KoraDropTool = lazy(() => import('./tools/KoraDropTool'));
const VoiceRoomApp = lazy(() => import('./components/VoiceRoomApp'));
const SnowOverlay = lazy(() => import('./components/SnowOverlay'));

const DEFAULT_THEME = THEME_PRESETS[0];
const THEME_STORAGE_KEY = 'kora-araclar-theme-v1';
const DRUM_TOOLS_STORAGE_KEY = 'kora-drum-tools-v1';
const RECENT_TOOLS_STORAGE_KEY = 'kora-recent-tools-v1';
const SITE_ORIGIN = 'https://kora-araclar.vercel.app';
const DEFAULT_TITLE = 'Kora Araçlar — Reklamsız Siber Güvenlik & Web Araçları';
const DEFAULT_DESC =
  'Siber Şef (CyberChef), Hash & JWT çözücü, şüpheli URL inceleme, EXIF silici, QR kod oluşturucu, görsel sıkıştırıcı, renk paleti ve internet hız testi. Ücretsiz, reklamsız ve tamamen tarayıcı içi.';

function resolveViewFromLocation() {
  if (typeof window === 'undefined') return 'drum';
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path.includes('/admin') || window.location.hash === '#admin') {
    return 'admin';
  }
  if (path === '/araclar') return 'all';
  const matched = TOOLS_LIST.find((t) => t.slug === path);
  return matched ? matched.id : 'drum';
}

function getPathForView(view) {
  if (view === 'all') return '/araclar';
  const tool = TOOLS_LIST.find((t) => t.id === view);
  if (tool) return tool.slug;
  return '/';
}

function loadSavedTheme() {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.bgColor && parsed.horizonColor && parsed.inkColor) {
      return { ...DEFAULT_THEME, ...parsed };
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_THEME;
}

function loadSavedDrumIds() {
  try {
    const raw = localStorage.getItem(DRUM_TOOLS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function loadRecentToolIds() {
  try {
    const raw = localStorage.getItem(RECENT_TOOLS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 3) : [];
  } catch {
    return [];
  }
}

const TOOL_COMPONENTS = {
  cyberchef: CyberChefTool,
  hashjwt: SecurityHashJwtTool,
  phishing: PhishingUrlTool,
  exif: ExifPrivacyTool,
  stego: SteganographyTool,
  pdf: PdfTool,
  secretnote: SecretNoteTool,
  password: PasswordBreachTool,
  vault: FileVaultTool,
  currency: CurrencyGoldTool,
  qr: QrTool,
  image: ImageTool,
  color: ColorTool,
  speedtest: SpeedTestTool,
  drop: KoraDropTool,
  ses: VoiceRoomApp,
};

export default function App() {
  const { lang, L } = useLanguage();
  const [themeConfig, setThemeConfig] = useState(loadSavedTheme);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [sealOpen, setSealOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accountDrawerOpen, setAccountDrawerOpen] = useState(false);
  const [accountInitialDmFriend, setAccountInitialDmFriend] = useState(null);
  const [accountInitialAuthMode, setAccountInitialAuthMode] = useState(null);
  const [accountState, setAccountState] = useState({ user: null, friends: [], requests: [], invites: [], dmUnread: null });
  const [pendingLeaveTarget, setPendingLeaveTarget] = useState(null);
  const [ecoMode, setEcoMode] = useState(() => {
    try {
      return localStorage.getItem('kora-eco-mode-v1') === 'true';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.dataset.eco = ecoMode ? 'true' : 'false';
    try {
      localStorage.setItem('kora-eco-mode-v1', ecoMode ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, [ecoMode]);
  const [drumCustomizerOpen, setDrumCustomizerOpen] = useState(false);
  const [dockCustomizerOpen, setDockCustomizerOpen] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const [showInstallHint, setShowInstallHint] = useState(false);
  const [siteBan, setSiteBan] = useState(null);
  const [appealText, setAppealText] = useState('');
  const [appealSending, setAppealSending] = useState(false);
  const [appealError, setAppealError] = useState('');
  const [recentToolIds, setRecentToolIds] = useState(loadRecentToolIds);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [siteConfig, setSiteConfig] = useState({
    announcement: { enabled: false, text: '', tone: 'info' },
    specialTheme: { enabled: false, label: '', accentColor: '#F59E0B' },
    snowEnabled: false,
    snowmanEnabled: false,
    toolOrder: [],
    toolControls: {},
  });
  const [activeView, setActiveView] = useState(resolveViewFromLocation); // 'drum' | 'all' | 'admin' | toolId
  const [drumIndex, setDrumIndex] = useState(0);
  const [drumDirection, setDrumDirection] = useState(1);
  const [customDrumIds, setCustomDrumIds] = useState(loadSavedDrumIds);
  const initialTrackedRef = useRef(false);
  const isStandalone = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')?.matches
        : false;
    return Boolean(mq || window.navigator?.standalone === true);
  }, []);

  const isAdminShell = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const native =
      typeof Capacitor?.isNativePlatform === 'function' && Capacitor.isNativePlatform();
    const adminPath = window.location.pathname.includes('/admin');
    return activeView === 'admin' && (native || adminPath);
  }, [activeView]);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const handleInstallApp = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice?.outcome === 'accepted') setDeferredInstallPrompt(null);
      return;
    }
    setShowInstallHint(true);
  };

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-standalone',
      isStandalone ? 'true' : 'false'
    );
  }, [isStandalone]);

  useEffect(() => {
    if (initialTrackedRef.current) return;
    initialTrackedRef.current = true;
    const initialView = resolveViewFromLocation();
    if (initialView === 'admin') return;

    let shouldTrackVisit = true;
    try {
      if (sessionStorage.getItem('kora-visit-tracked')) {
        shouldTrackVisit = false;
      } else {
        sessionStorage.setItem('kora-visit-tracked', '1');
      }
    } catch {
      // ignore storage errors
    }

    const toolId = TOOL_COMPONENTS[initialView] ? initialView : '';
    const isMob =
      window.innerWidth < 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
    const isPwaApp =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true;

    if (shouldTrackVisit || toolId) {
      fetch('/api/site-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(shouldTrackVisit
            ? { type: 'visit', deviceType: isMob ? 'mobile' : 'desktop', isPwa: isPwaApp }
            : {}),
          ...(toolId ? { toolId } : {}),
        }),
      }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    const initialView = resolveViewFromLocation();
    if (initialView === 'admin') return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetch('/api/site-state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'heartbeat' }),
        }).catch(() => {});
      }
    }, 120_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      import('./tools/SecretNoteTool').catch(() => {});
      import('./tools/CurrencyGoldTool').catch(() => {});
      import('./tools/QrTool').catch(() => {});
      import('./tools/PdfTool').catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    fetch('/api/site-state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.ok && data.config) {
          setSiteConfig(data.config);
        }
        setSiteBan(data?.banned || null);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#admin') {
        setActiveView('admin');
      }
    };
    const onPopState = () => {
      const next = resolveViewFromLocation();
      if (window.__koraSesInRoom && next !== 'ses') {
        history.pushState(null, '', '/ses');
        setPendingLeaveTarget(next);
        return;
      }
      setActiveView(next);
    };
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setActiveView((prev) => (prev === 'admin' ? 'drum' : 'admin'));
      }
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const mode = themeConfig.isLight ? 'light' : 'dark';
    root.setAttribute('data-theme', mode);
    root.style.setProperty('--bg-primary', themeConfig.bgColor);
    root.style.setProperty('--ink-primary', themeConfig.inkColor);
    root.style.setProperty('--horizon-color', themeConfig.horizonColor);
    root.style.setProperty(
      '--bg-secondary',
      themeConfig.isLight ? '#E4E4E2' : 'rgba(22, 24, 34, 0.78)'
    );
    root.style.setProperty(
      '--ink-muted',
      themeConfig.isLight ? '#5E5E66' : 'rgba(244, 244, 246, 0.65)'
    );
    root.style.setProperty(
      '--ink-faint',
      themeConfig.isLight ? 'rgba(18, 18, 18, 0.24)' : 'rgba(244, 244, 246, 0.16)'
    );
    root.style.setProperty(
      '--border-subtle',
      themeConfig.isLight ? 'rgba(18, 18, 18, 0.12)' : 'rgba(244, 244, 246, 0.12)'
    );
    try {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(themeConfig));
    } catch {
      // Ignore storage write errors
    }
  }, [themeConfig]);

  const toggleLightDark = () => {
    setThemeConfig((prev) =>
      prev.isLight ? THEME_PRESETS[0] : THEME_PRESETS[4]
    );
  };

  const recordRecentTool = (toolId) => {
    setRecentToolIds((prev) => {
      const next = [toolId, ...prev.filter((id) => id !== toolId)].slice(0, 3);
      try {
        localStorage.setItem(RECENT_TOOLS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const openView = (view) => {
    if (activeView === 'ses' && view !== 'ses' && window.__koraSesInRoom) {
      setPendingLeaveTarget(view);
      return;
    }
    setActiveView(view);
    if (view !== 'admin' && typeof window !== 'undefined') {
      const targetPath = getPathForView(view);
      if (window.location.pathname !== targetPath || window.location.hash === '#admin') {
        history.pushState(null, '', targetPath);
      }
    }
    if (TOOL_COMPONENTS[view]) {
      recordRecentTool(view);
      fetch('/api/site-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toolId: view }),
      }).catch(() => {});
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const visibleTools = useMemo(() => {
    const order = Array.isArray(siteConfig.toolOrder) ? siteConfig.toolOrder : [];
    const ordered =
      order.length > 0
        ? [...TOOLS_LIST].sort((a, b) => {
            const ia = order.indexOf(a.id);
            const ib = order.indexOf(b.id);
            return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
          })
        : TOOLS_LIST;
    return ordered.filter((t) => siteConfig.toolControls?.[t.id]?.visibility !== 'hidden');
  }, [siteConfig.toolControls, siteConfig.toolOrder]);

  const drumTools = useMemo(() => {
    if (!Array.isArray(customDrumIds) || customDrumIds.length === 0) {
      return visibleTools;
    }
    const filtered = visibleTools.filter((t) => customDrumIds.includes(t.id));
    return filtered.length > 0 ? filtered : visibleTools;
  }, [visibleTools, customDrumIds]);

  const updateDrumIds = (nextIds) => {
    setCustomDrumIds(nextIds);
    setDrumIndex(0);
    try {
      if (!nextIds || nextIds.length === 0 || nextIds.length >= visibleTools.length) {
        localStorage.removeItem(DRUM_TOOLS_STORAGE_KEY);
      } else {
        localStorage.setItem(DRUM_TOOLS_STORAGE_KEY, JSON.stringify(nextIds));
      }
    } catch {
      // Ignore storage write errors
    }
  };

  const currentMeta = visibleTools.find((t) => t.id === activeView);

  // Load saved account session & heartbeat presence + friend invites
  useEffect(() => {
    if (!getAccountToken()) return;
    accountGetMe().then((res) => {
      if (res.ok && res.user) {
        setAccountState({
          user: res.user,
          friends: res.friends || [],
          requests: res.requests || [],
          invites: res.invites || [],
          dmUnread: res.dmUnread || null,
        });
      }
    });
  }, []);

  useEffect(() => {
    const onOpenAccount = (ev) => {
      const detail = ev?.detail || {};
      setAccountInitialAuthMode(detail.mode || null);
      setAccountInitialDmFriend(detail.dmFriend || null);
      setAccountDrawerOpen(true);
    };
    window.addEventListener('kora-open-account', onOpenAccount);
    return () => window.removeEventListener('kora-open-account', onOpenAccount);
  }, []);

  const hasAccountUser = Boolean(accountState.user);
  useEffect(() => {
    if (!hasAccountUser) return undefined;
    const toolLabel = currentMeta?.short || (activeView === 'ses' ? 'Kora Ses' : 'Ana Vitrin');
    const ping = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      const req =
        activeView === 'ses'
          ? accountGetMe()
          : accountPost('presence', { tool: toolLabel, roomCode: '' });
      req.then((res) => {
        if (res.ok) {
          const invs = Array.isArray(res.invites) ? res.invites : [];
          const approved = invs.find((i) => i.kind === 'join_approved' && i.roomCode);
          if (approved) {
            accountPost('dismiss_invite', { inviteId: approved.id }).finally(() => {
              window.location.href = `/ses?room=${approved.roomCode}`;
            });
            return;
          }
          setAccountState((prev) => ({
            user: res.user || prev.user,
            friends: res.friends || prev.friends,
            requests: res.requests || prev.requests,
            invites: invs,
            dmUnread: res.dmUnread || null,
          }));
        }
      });
    };
    ping();
    const onVis = () => {
      if (document.visibilityState === 'visible') ping();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    const id = window.setInterval(ping, 2000);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
      window.clearInterval(id);
    };
  }, [hasAccountUser, activeView, currentMeta?.short]);
  const useDynamicAccent = themeConfig.dynamicAccent !== false;
  const specialTheme = siteConfig.specialTheme;
  const specialAccent =
    specialTheme?.enabled && /^#[0-9a-fA-F]{6}$/.test(specialTheme.accentColor || '')
      ? specialTheme.accentColor
      : null;
  const activeStageAccent =
    specialAccent ||
    (useDynamicAccent
      ? activeView === 'drum'
        ? drumTools[drumIndex]?.accent
        : currentMeta?.accent || null
      : null);
  const effectiveThemeConfig = useMemo(
    () =>
      activeStageAccent
        ? { ...themeConfig, horizonColor: activeStageAccent }
        : themeConfig,
    [themeConfig, activeStageAccent]
  );

  useEffect(() => {
    if (typeof document === 'undefined' || activeView === 'admin') return;
    let title = lang === 'en' ? 'Kora Tools — Ad-Free Cybersecurity & Web Tools' : DEFAULT_TITLE;
    let desc =
      lang === 'en'
        ? 'CyberChef, Hash & JWT decoder, suspicious URL analyzer, EXIF cleaner, QR generator, image compressor, color palette, and speed test. Free, ad-free, and 100% in-browser.'
        : DEFAULT_DESC;
    let path = '/';
    if (currentMeta) {
      const locMeta = getLocalizedTool(currentMeta, lang);
      title = `${locMeta.name} — ${L('Kora Araçlar', 'Kora Tools')}`;
      desc = `${locMeta.desc} ${L('Reklamsız, ücretsiz ve tamamen tarayıcı içi.', 'Ad-free, free, and 100% in-browser.')}`;
      path = currentMeta.slug;
    } else if (activeView === 'all') {
      title = L('Tüm Araçlar — Kora Araçlar', 'All Tools — Kora Tools');
      desc =
        lang === 'en'
          ? 'PDF Merge/Split, AES-256 File Vault, Secret Note, QR Code, EXIF Cleaner, Password Breach Check, Live Currency & Gold, CyberChef, and Speed Test.'
          : 'PDF Birleştir/Sayfa Sil, AES-256 Dosya Kasası, Şifreli Not, QR Kod, EXIF Silici, Parola Sızıntı Kontrolü, Canlı Döviz & Altın, Siber Şef ve Hız Testi araçlarının tamamı.';
      path = '/araclar';
    }
    document.title = title;
    const setMeta = (selector, attr, value) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute(attr, value);
    };
    setMeta('meta[name="description"]', 'content', desc);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', desc);
    setMeta('meta[property="og:url"]', 'content', `${SITE_ORIGIN}${path}`);
    setMeta('link[rel="canonical"]', 'href', `${SITE_ORIGIN}${path}`);
  }, [activeView, currentMeta, lang, L]);
  const currentControl = siteConfig.toolControls?.[activeView] || {};
  const ActiveToolComponent =
    currentMeta && currentControl.visibility !== 'hidden'
      ? TOOL_COMPONENTS[activeView]
      : null;

  const announcement = siteConfig.announcement;
  const announcementExpired =
    Boolean(announcement?.expiresAt) && Date.now() > Number(announcement.expiresAt);
  const showAnnouncement =
    (activeView === 'drum' || activeView === 'all') &&
    !announcementDismissed &&
    !announcementExpired &&
    Boolean(announcement?.enabled) &&
    Boolean(announcement?.text);

  useEffect(() => {
    if (!showAnnouncement) return;
    const sec = Number(announcement?.autoHideSeconds);
    if (!Number.isFinite(sec) || sec <= 0) return;
    const timer = setTimeout(() => {
      setAnnouncementDismissed(true);
    }, sec * 1000);
    return () => clearTimeout(timer);
  }, [showAnnouncement, announcement?.autoHideSeconds, announcement?.text]);

  const toneCls =
    announcement?.tone === 'emerald'
      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
      : announcement?.tone === 'amber'
        ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
        : 'border-sky-400/35 bg-sky-500/15 text-sky-200';

  if (siteBan && (siteBan.scope === 'full' || isAdminShell)) {
    const reasonText = `${siteBan.category || ''} ${siteBan.reason || ''}`.toLowerCase();
    const isInjectionBan = /sql|xss|traversal|enjeksiyon|komut/i.test(reasonText);
    const isBruteBan = /şifre|kaba kuvvet|brute|5\/5|admin/i.test(reasonText);

    const banHeadline = isInjectionBan
      ? 'Zararlı Kod / Enjeksiyon Denemesi Tespit Edildi'
      : isBruteBan
        ? 'Çoklu Hatalı Yönetici Girişi Tespit Edildi'
        : 'Bu Cihazın Erişimi Kısıtlandı';

    const banSummary = isInjectionBan
      ? 'Sistem formları veya arama alanları üzerinden SQL/XSS/komut enjeksiyonu girişimi algılandığı için cihazınız otomatik olarak engellendi.'
      : isBruteBan
        ? 'Yönetici paneline art arda çok sayıda hatalı şifre denemesi yapıldığı için güvenlik sistemi tarafından erişiminiz durduruldu.'
        : 'Şüpheli etkinlik veya yetkisiz erişim girişimi nedeniyle erişiminiz güvenlik sistemi tarafından kısıtlanmıştır.';

    const submitAppeal = async (e) => {
      e.preventDefault();
      if (!appealText.trim() || appealSending) return;
      setAppealSending(true);
      setAppealError('');
      try {
        const res = await fetch('/api/site-state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'ban_appeal', message: appealText.trim() }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setAppealError(data?.error || 'Savunma gönderilemedi.');
        } else if (data.banned) {
          setSiteBan(data.banned);
          setAppealText('');
        }
      } catch {
        setAppealError('Sunucuya ulaşılamadı.');
      } finally {
        setAppealSending(false);
      }
    };

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07070b] p-5 text-white">
        <div className="w-full max-w-lg rounded-3xl border border-rose-500/40 bg-rose-950/25 p-7 text-center shadow-2xl backdrop-blur-xl sm:p-9">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/40 bg-rose-500/20 text-rose-300">
            <ShieldAlert className="h-7 w-7" />
          </span>
          <p className="font-mono-tech mt-4 text-[11px] font-semibold tracking-widest text-rose-300 uppercase">
            HTTP 403 · Güvenlik İhlali &amp; Erişim Engeli
          </p>
          <h1 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">
            {banHeadline}
          </h1>
          <p className="mt-3 text-xs leading-relaxed text-rose-100/80 sm:text-sm">
            {banSummary}
          </p>
          <div className="mt-4 rounded-2xl border border-rose-400/25 bg-black/35 p-4 text-left text-[11px] leading-relaxed text-rose-100/85">
            <p className="font-semibold text-rose-200">
              Yasal Uyarı (5237 Sayılı TCK m.243 &amp; m.244):
            </p>
            <p className="mt-1">
              Bir bilişim sisteminin bütününe veya bir kısmına hukuka aykırı olarak girmeye çalışmak, sistemi engellemek veya verileri bozmaya teşebbüs etmek Türk Ceza Kanunu kapsamında suç teşkil eder. Tüm saldırı ve yetkisiz erişim denemeleri zaman damgası ile güvenlik kayıtlarına işlenmektedir.
            </p>
          </div>
          {siteBan.reason && (
            <p className="font-mono-tech mt-4 text-[11px] text-rose-300/90">
              Sebep: {siteBan.reason}
              {siteBan.expiresAt
                ? ` · Bitiş: ${new Date(siteBan.expiresAt).toLocaleString('tr-TR')}`
                : ' · Kalıcı Engel'}
            </p>
          )}

          {siteBan.adminMessage && (
            <div className="mt-5 space-y-3 rounded-2xl border border-sky-400/35 bg-sky-950/35 p-4 text-left">
              <div>
                <p className="font-mono-tech text-[10px] font-semibold tracking-wider text-sky-300 uppercase">
                  Yönetici Mesajı
                </p>
                <p className="mt-1 text-xs leading-relaxed text-sky-100">
                  {siteBan.adminMessage}
                </p>
              </div>

              {siteBan.appealMessage ? (
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-100">
                  <p className="font-semibold text-emerald-300">Savunmanız iletildi:</p>
                  <p className="mt-1 leading-relaxed">{siteBan.appealMessage}</p>
                </div>
              ) : (
                <form onSubmit={submitAppeal} className="space-y-2 border-t border-white/10 pt-3">
                  <label className="block text-[11px] font-medium text-sky-200">
                    Savunma / Açıklama Gönder
                  </label>
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={appealText}
                    onChange={(e) => setAppealText(e.target.value)}
                    placeholder="Durumu veya neden böyle bir işlem yaptığınızı kısaca açıklayın..."
                    className="w-full rounded-xl border border-white/15 bg-black/40 p-2.5 text-xs text-white placeholder-white/40 focus:border-sky-400 focus:outline-none"
                  />
                  {appealError && <p className="text-[11px] text-rose-300">{appealError}</p>}
                  <button
                    type="submit"
                    disabled={appealSending || appealText.trim().length < 3}
                    className="w-full cursor-pointer rounded-xl bg-sky-500 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-400 disabled:opacity-50"
                  >
                    {appealSending ? 'Gönderiliyor...' : 'Savunmayı Gönder'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`relative min-h-screen text-[var(--ink-primary)] transition-colors duration-300 ${
          isStandalone && activeView !== 'admin' && activeView !== 'drum'
            ? 'pb-24 lg:pb-0'
            : ''
        }`}
      >
        <AtmosBackground themeConfig={effectiveThemeConfig} transitionDir={drumDirection} ecoMode={ecoMode} />

        {!isAdminShell && activeView !== 'ses' && !ecoMode && (siteConfig.snowEnabled || siteConfig.snowmanEnabled) && (
          <Suspense fallback={null}>
            <SnowOverlay
              isLight={themeConfig.isLight}
              showSnow={Boolean(siteConfig.snowEnabled)}
              showSnowman={Boolean(siteConfig.snowmanEnabled)}
            />
          </Suspense>
        )}

        {!isAdminShell && (
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[999] focus:rounded-full focus:bg-[var(--ink-primary)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--bg-primary)] focus:shadow-lg"
          >
            İçeriğe atla
          </a>
        )}

        {!isAdminShell && (
          <StudioHeader
            activeView={activeView}
            activeTool={currentMeta || null}
            accentColor={activeStageAccent}
            onSelectView={openView}
            theme={themeConfig.isLight ? 'light' : 'dark'}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenSearch={() => setSearchOpen(true)}
            onOpenMenu={() => setAccountDrawerOpen(true)}
            accountUser={accountState.user}
            accountBadgeCount={
              (accountState.requests?.length || 0) +
              (accountState.invites?.length || 0) +
              (accountState.dmUnread?.total || 0)
            }
            specialBadge={specialTheme?.enabled ? specialTheme.label : ''}
            specialAccent={specialAccent}
          />
        )}

        <AnimatePresence>
          {showAnnouncement && (
            <motion.div
              key={`${announcement.text}-${announcement.tone}`}
              initial={{ opacity: 0, y: -32, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -28, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 340, damping: 28 }}
              className="pointer-events-none fixed inset-x-0 top-18 z-50 flex justify-center px-3 sm:top-22"
            >
              <div
                className={`pointer-events-auto relative flex max-w-2xl items-center gap-2.5 overflow-hidden rounded-full border px-4 py-2 text-xs font-medium shadow-xl backdrop-blur-xl ${toneCls}`}
              >
                <Megaphone className="h-3.5 w-3.5 shrink-0" />
                <span>{announcement.text}</span>
                <button
                  type="button"
                  onClick={() => setAnnouncementDismissed(true)}
                  aria-label="Duyuruyu kapat"
                  className="ml-1 cursor-pointer rounded-full p-0.5 opacity-75 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                {Number(announcement?.autoHideSeconds) > 0 && (
                  <motion.span
                    aria-hidden="true"
                    initial={{ scaleX: 1 }}
                    animate={{ scaleX: 0 }}
                    transition={{ duration: Number(announcement.autoHideSeconds), ease: 'linear' }}
                    style={{ transformOrigin: 'left center' }}
                    className="absolute inset-x-3 bottom-0 h-[2px] rounded-full bg-current/40"
                  />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <Suspense fallback={null}>
          {sealOpen && (
            <SealModal
              open={sealOpen}
              onClose={() => setSealOpen(false)}
              themeConfig={themeConfig}
            />
          )}

          {suggestionsOpen && (
            <SuggestionBoardModal
              open={suggestionsOpen}
              onClose={() => setSuggestionsOpen(false)}
            />
          )}

          {feedbackOpen && (
            <ToolFeedbackModal
              open={feedbackOpen}
              onClose={() => setFeedbackOpen(false)}
              tool={currentMeta}
            />
          )}

          {searchOpen && (
            <CommandPaletteModal
              open={searchOpen}
              onClose={() => setSearchOpen(false)}
              tools={visibleTools}
              onSelectView={openView}
            />
          )}

          {customizerOpen && (
            <ThemeCustomizer
              open={customizerOpen}
              onClose={() => setCustomizerOpen(false)}
              themeConfig={themeConfig}
              onChangeThemeConfig={setThemeConfig}
              onReset={() => setThemeConfig(DEFAULT_THEME)}
            />
          )}
        </Suspense>

        {activeView === 'admin' && (
          <Suspense
            fallback={
              <div className="py-24 text-center text-xs text-[var(--ink-muted)]">
                Yönetim paneli yükleniyor...
              </div>
            }
          >
            <AdminDashboardPage
              onExit={() => openView('drum')}
              onConfigSaved={(cfg) => {
                setSiteConfig(cfg);
                setAnnouncementDismissed(false);
              }}
            />
          </Suspense>
        )}

        {(activeView === 'drum' || activeView === 'all') && (
          <main id="main-content" tabIndex={-1} className="outline-none">
            {activeView === 'drum' && (
              <MutoscopeToolStage
                tools={drumTools}
                allTools={visibleTools}
                selectedDrumIds={customDrumIds}
                onChangeDrumIds={updateDrumIds}
                toolControls={siteConfig.toolControls}
                activeIndex={drumIndex}
                onChangeIndex={(nextIdx) => {
                  const len = drumTools.length;
                  if (len > 1 && nextIdx !== drumIndex) {
                    const fwd = (nextIdx - drumIndex + len) % len;
                    const bwd = (drumIndex - nextIdx + len) % len;
                    setDrumDirection(fwd <= bwd ? 1 : -1);
                  }
                  setDrumIndex(nextIdx);
                }}
                onSelectTool={openView}
                dynamicAccent={useDynamicAccent}
                externalCustomizing={drumCustomizerOpen}
                onCloseExternalCustomizing={() => setDrumCustomizerOpen(false)}
              />
            )}

            {activeView === 'all' && (
              <Suspense fallback={null}>
                <ToolsHome
                  tools={visibleTools}
                  recentToolIds={recentToolIds}
                  toolControls={siteConfig.toolControls}
                  onSelectTool={openView}
                  onOpenSuggestions={() => setSuggestionsOpen(true)}
                  onOpenPrivacy={() => setPrivacyOpen(true)}
                />
              </Suspense>
            )}
          </main>
        )}

        {ActiveToolComponent && (
          <motion.main
            id="main-content"
            tabIndex={-1}
            key={activeView}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className={
              activeView === 'ses' && currentControl.visibility !== 'maintenance'
                ? 'fixed inset-x-0 bottom-0 top-[74px] z-10 overflow-hidden sm:top-[84px] sm:mx-auto sm:max-w-6xl sm:px-6 sm:pb-5'
                : 'relative z-10 mx-auto max-w-6xl px-3.5 pt-20 pb-28 sm:px-6 sm:pt-26 lg:pb-14'
            }
          >
            <h1 className="sr-only">{currentMeta?.name}</h1>

            <div
              className={
                activeView === 'ses' && currentControl.visibility !== 'maintenance'
                  ? 'h-full w-full overflow-hidden sm:rounded-3xl sm:border sm:border-[var(--border-subtle)] sm:bg-[var(--bg-secondary)]/75 sm:shadow-2xl sm:backdrop-blur-2xl'
                  : 'rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-4 shadow-2xl backdrop-blur-2xl sm:p-8'
              }
            >
              {currentControl.visibility === 'maintenance' ? (
                <div className="py-12 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
                    <Wrench className="h-5 w-5" />
                  </span>
                  <h2 className="mt-3 text-lg font-semibold">Bu Araç Şu An Bakımda</h2>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    Güncelleme veya iyileştirme çalışması yapılıyor. Kısa süre sonra tekrar aktif olacaktır.
                  </p>
                </div>
              ) : (
                <Suspense
                  fallback={
                    <div className="py-12 text-center text-xs text-[var(--ink-muted)]">
                      Araç yükleniyor...
                    </div>
                  }
                >
                  <ActiveToolComponent
                    embedded={activeView === 'ses'}
                    themeAccent={effectiveThemeConfig?.horizonColor || activeStageAccent || '#f59e0b'}
                  />
                </Suspense>
              )}
            </div>
          </motion.main>
        )}

        {activeView !== 'admin' && activeView !== 'ses' && (
          <PwaBottomBar
            tools={visibleTools}
            activeView={activeView}
            onSelectView={openView}
            onOpenSuggestions={() => setSuggestionsOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            customizeOpen={dockCustomizerOpen}
            onCloseCustomize={() => setDockCustomizerOpen(false)}
            theme={themeConfig.isLight ? 'light' : 'dark'}
          />
        )}
        <Suspense fallback={null}>
          {accountDrawerOpen && (
            <AccountDrawer
              open={accountDrawerOpen}
              onClose={() => {
                setAccountDrawerOpen(false);
                setAccountInitialDmFriend(null);
                setAccountInitialAuthMode(null);
              }}
              accountState={accountState}
              onAccountUpdate={setAccountState}
              onOpenSettings={() => setSettingsOpen(true)}
              initialDmFriend={accountInitialDmFriend}
              initialAuthMode={accountInitialAuthMode}
              currentToolLabel={currentMeta?.short || 'Ana Vitrin'}
              onInviteFriendToVoice={async (friend) => {
                const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
                let code = '';
                for (let i = 0; i < 6; i += 1) {
                  code += chars[Math.floor(Math.random() * chars.length)];
                }
                await accountPost('invite_friend', { targetNorm: friend.norm, roomCode: code });
                setAccountDrawerOpen(false);
                window.location.href = `/ses?room=${code}`;
              }}
            />
          )}
          {settingsOpen && (
            <SettingsModal
              open={settingsOpen}
              onClose={() => setSettingsOpen(false)}
              theme={themeConfig.isLight ? 'light' : 'dark'}
              onToggleTheme={toggleLightDark}
              ecoMode={ecoMode}
              onToggleEcoMode={() => setEcoMode((v) => !v)}
              onOpenCustomizer={() => setCustomizerOpen(true)}
              onOpenDrumCustomizer={() => {
                openView('drum');
                setDrumCustomizerOpen(true);
              }}
              onOpenDockCustomizer={() => setDockCustomizerOpen(true)}
              onOpenSearch={() => setSearchOpen(true)}
              onOpenSuggestions={() => setSuggestionsOpen(true)}
              onOpenPrivacy={() => setPrivacyOpen(true)}
              onOpenSeal={() => setSealOpen(true)}
              onOpenFeedback={() => setFeedbackOpen(true)}
              onSelectView={openView}
              isStandalone={isStandalone}
              onInstallApp={handleInstallApp}
            />
          )}
        </Suspense>
        {(() => {
          const activeInv = accountState.invites?.find((i) => i.kind !== 'join_approved');
          if (!activeInv || isAdminShell) return null;
          return (
            <div className="fixed inset-x-0 top-20 z-[90] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-emerald-400/40 bg-[#0d121a]/95 px-4 py-3 text-xs text-white shadow-2xl backdrop-blur-2xl">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                  <PhoneCall className="h-4 w-4 animate-pulse" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-emerald-200">
                    {activeInv.kind === 'join_request'
                      ? `${activeInv.fromName} ses odana katılmak istiyor!`
                      : activeInv.kind === 'drop'
                        ? `${activeInv.fromName} Kora Drop odasına davet ediyor!`
                        : `${activeInv.fromName} ses odasına davet ediyor!`}
                  </p>
                  <p className="font-mono text-[10px] text-white/60">Oda: {activeInv.roomCode}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    if (activeInv.kind === 'join_request') {
                      const res = await accountPost('accept_join_request', {
                        inviteId: activeInv.id,
                        fromNorm: activeInv.fromNorm,
                        roomCode: activeInv.roomCode,
                      });
                      if (res.ok) setAccountState((prev) => ({ ...prev, invites: res.invites || [] }));
                      return;
                    }
                    await accountPost('dismiss_invite', { inviteId: activeInv.id });
                    window.location.href =
                      activeInv.kind === 'drop' ? `/kora-drop?oda=${activeInv.roomCode}` : `/ses?room=${activeInv.roomCode}`;
                  }}
                  className="cursor-pointer rounded-xl bg-emerald-400 px-3 py-1.5 text-[11px] font-semibold text-black hover:opacity-90"
                >
                  {activeInv.kind === 'join_request' ? 'Odaya Al' : 'Katıl'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await accountPost('dismiss_invite', { inviteId: activeInv.id });
                    if (res.ok) {
                      setAccountState((prev) => ({ ...prev, invites: res.invites || [] }));
                    }
                  }}
                  className="cursor-pointer rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] text-white/75 hover:bg-white/10"
                >
                  Reddet
                </button>
              </div>
            </div>
          );
        })()}
        {!accountState.invites?.some((i) => i.kind !== 'join_approved') && accountState.dmUnread?.latest && !isAdminShell && (
          <div className="fixed inset-x-0 top-20 z-[90] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-sky-400/40 bg-[#0d121a]/95 px-4 py-3 text-xs text-white shadow-2xl backdrop-blur-2xl">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
                <MessageSquare className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold text-sky-200">
                  {accountState.dmUnread.latest.fromName} mesaj attı
                </p>
                <p className="truncate text-[11px] text-white/75">{accountState.dmUnread.latest.text}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const latest = accountState.dmUnread.latest;
                  const targetFriend = (accountState.friends || []).find((f) => f.norm === latest.fromNorm) || {
                    norm: latest.fromNorm,
                    username: latest.fromName,
                    avatar: latest.fromAvatar || '',
                  };
                  setAccountInitialDmFriend(targetFriend);
                  setAccountDrawerOpen(true);
                }}
                className="cursor-pointer rounded-xl bg-sky-400 px-3 py-1.5 text-[11px] font-semibold text-black hover:opacity-90"
              >
                Yanıtla
              </button>
              <button
                type="button"
                onClick={async () => {
                  const latest = accountState.dmUnread.latest;
                  const res = await accountPost('dismiss_dm_alert', { fromNorm: latest.fromNorm });
                  if (res.ok) setAccountState((prev) => ({ ...prev, dmUnread: res.dmUnread || null }));
                }}
                className="cursor-pointer rounded-xl border border-white/15 bg-white/5 p-1.5 text-white/65 hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
        {showInstallHint && !isStandalone && (
          <div className="fixed inset-x-0 top-20 z-50 mx-auto flex max-w-md items-start justify-between gap-3 rounded-2xl border border-white/15 bg-[#11141C]/92 px-4 py-3 text-xs text-white shadow-xl backdrop-blur-xl">
            <p className="leading-relaxed">
              Telefonuna uygulama olarak eklemek için tarayıcı menüsünden{' '}
              <strong>Paylaş → Ana Ekrana Ekle</strong> (veya <strong>Uygulamayı Yükle</strong>) seçeneğine dokun.
            </p>
            <button
              type="button"
              onClick={() => setShowInstallHint(false)}
              className="shrink-0 cursor-pointer rounded-full p-1 opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <Suspense fallback={null}>
          {privacyOpen && (
            <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
          )}
        </Suspense>
        {pendingLeaveTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
            <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#0e1018]/95 p-6 text-center text-white shadow-2xl">
              <h3 className="text-base font-semibold">Odadan Ayrılmak İstiyor musun?</h3>
              <p className="mt-1.5 text-xs text-white/65">
                Ana ekrana dönersen aktif sesli odadan çıkış yapılacak.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingLeaveTarget(null)}
                  className="cursor-pointer rounded-2xl border border-white/15 bg-white/5 py-2.5 text-xs font-medium text-white/85 hover:bg-white/10"
                >
                  Odada Kal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = pendingLeaveTarget;
                    window.__koraSesInRoom = false;
                    setPendingLeaveTarget(null);
                    setActiveView(target);
                    if (target !== 'admin' && typeof window !== 'undefined') {
                      history.pushState(null, '', getPathForView(target));
                    }
                  }}
                  className="cursor-pointer rounded-2xl bg-rose-500 py-2.5 text-xs font-semibold text-white hover:bg-rose-600"
                >
                  Odadan Çık
                </button>
              </div>
            </div>
          </div>
        )}
        <ToastHost />
      </div>
    </MotionConfig>
  );
}

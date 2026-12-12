import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  ShieldAlert,
  Lock,
  QrCode,
  ImageDown,
  Palette,
  Link2,
  EyeOff,
  Gauge,
  FileText,
  FileLock2,
  KeyRound,
  Coins,
  StickyNote,
  Shield,
  Check,
  RotateCcw,
  X,
  Wifi,
  Headphones,
} from 'lucide-react';
import { TOOLS_LIST } from './StudioHeader';
import { getLocalizedTool, useLanguage } from '../utils/i18n.jsx';

const TOOL_ICONS = {
  cyberchef: ShieldAlert,
  hashjwt: Lock,
  phishing: Link2,
  exif: EyeOff,
  stego: FileLock2,
  pdf: FileText,
  secretnote: StickyNote,
  password: KeyRound,
  vault: Shield,
  currency: Coins,
  qr: QrCode,
  image: ImageDown,
  color: Palette,
  speedtest: Gauge,
  drop: Wifi,
  ses: Headphones,
};

function ToolCardMotif({ toolId, accent }) {
  const stroke = accent;
  if (toolId === 'drop') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 260"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]"
      >
        <circle cx="200" cy="130" r="56" fill="none" stroke={stroke} strokeWidth="1.2" strokeDasharray="4 4" />
        <circle cx="200" cy="130" r="96" fill="none" stroke={stroke} strokeWidth="1" opacity="0.7" />
        <circle cx="200" cy="130" r="142" fill="none" stroke={stroke} strokeWidth="0.9" opacity="0.45" />
      </svg>
    );
  }
  if (toolId === 'speedtest') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 260"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]"
      >
        <path
          d="M 85 215 A 120 120 0 0 1 315 215"
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          strokeDasharray="6 8"
        />
        <path
          d="M 115 215 A 90 90 0 0 1 285 215"
          fill="none"
          stroke={stroke}
          strokeWidth="1"
          opacity="0.6"
        />
      </svg>
    );
  }
  if (toolId === 'currency') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 260"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]"
      >
        <polyline
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points="20,210 85,180 140,192 205,135 265,150 330,85 385,60"
        />
        <polyline
          fill="none"
          stroke={stroke}
          strokeWidth="1"
          opacity="0.5"
          strokeDasharray="4 4"
          points="20,230 110,205 180,212 250,170 385,115"
        />
      </svg>
    );
  }
  if (toolId === 'qr') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 260"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
      >
        <rect x="28" y="28" width="44" height="44" rx="8" fill="none" stroke={stroke} strokeWidth="2" />
        <rect x="40" y="40" width="20" height="20" rx="4" fill="none" stroke={stroke} strokeWidth="1.5" />
        <rect x="328" y="28" width="44" height="44" rx="8" fill="none" stroke={stroke} strokeWidth="2" />
        <rect x="340" y="40" width="20" height="20" rx="4" fill="none" stroke={stroke} strokeWidth="1.5" />
        <rect x="28" y="188" width="44" height="44" rx="8" fill="none" stroke={stroke} strokeWidth="2" />
      </svg>
    );
  }
  if (toolId === 'color') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 260"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.15]"
      >
        <circle cx="170" cy="130" r="68" fill="none" stroke={stroke} strokeWidth="1.5" />
        <circle cx="230" cy="130" r="68" fill="none" stroke={stroke} strokeWidth="1.5" opacity="0.7" />
        <circle cx="200" cy="92" r="56" fill="none" stroke={stroke} strokeWidth="1" opacity="0.5" />
      </svg>
    );
  }
  if (toolId === 'exif' || toolId === 'stego' || toolId === 'image') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 260"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.15]"
      >
        <path d="M 30 62 L 30 30 L 62 30" fill="none" stroke={stroke} strokeWidth="2" />
        <path d="M 338 30 L 370 30 L 370 62" fill="none" stroke={stroke} strokeWidth="2" />
        <path d="M 30 198 L 30 230 L 62 230" fill="none" stroke={stroke} strokeWidth="2" />
        <path d="M 338 230 L 370 230 L 370 198" fill="none" stroke={stroke} strokeWidth="2" />
      </svg>
    );
  }
  if (toolId === 'pdf' || toolId === 'secretnote' || toolId === 'vault') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 260"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.13]"
      >
        <rect x="64" y="34" width="272" height="192" rx="18" fill="none" stroke={stroke} strokeWidth="1.2" strokeDasharray="6 6" />
        <line x1="92" y1="74" x2="220" y2="74" stroke={stroke} strokeWidth="1.2" opacity="0.6" />
        <line x1="92" y1="190" x2="308" y2="190" stroke={stroke} strokeWidth="1.2" opacity="0.5" />
      </svg>
    );
  }
  // cyberchef, hashjwt, phishing, password
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 260"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
    >
      <circle cx="200" cy="130" r="88" fill="none" stroke={stroke} strokeWidth="1" strokeDasharray="3 6" />
      <line x1="40" y1="130" x2="112" y2="130" stroke={stroke} strokeWidth="1" opacity="0.6" />
      <line x1="288" y1="130" x2="360" y2="130" stroke={stroke} strokeWidth="1" opacity="0.6" />
      <circle cx="112" cy="130" r="3" fill={stroke} />
      <circle cx="288" cy="130" r="3" fill={stroke} />
    </svg>
  );
}

function ToolMiniPreview({ toolId, accent }) {
  const boxCls =
    'w-full max-w-[260px] rounded-2xl border border-white/12 bg-black/30 p-4 shadow-xl backdrop-blur-md';

  if (toolId === 'drop') {
    return (
      <div className={boxCls}>
        <div className="flex items-center justify-between text-[10px] text-emerald-300">
          <span className="font-mono-tech">P2P · DTLS</span>
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Hazır
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
          <span className="rounded-lg bg-emerald-500/20 px-2 py-1 text-[10px] font-semibold text-emerald-200">
            Telefon
          </span>
          <span className="h-[1px] flex-1 bg-gradient-to-r from-emerald-400/70 to-sky-400/70" />
          <span className="rounded-lg bg-sky-500/20 px-2 py-1 text-[10px] font-semibold text-sky-200">
            PC
          </span>
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
          <span>Orijinal Kalite</span>
          <span className="font-mono-tech text-emerald-300">100%</span>
        </div>
      </div>
    );
  }

  if (toolId === 'currency') {
    return (
      <div className={boxCls}>
        <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
          <span className="font-mono-tech">CANLI KUR</span>
          <span className="text-emerald-400">▲ Canlı</span>
        </div>
        <div className="mt-2.5 space-y-1.5 font-mono text-[11px]">
          <div className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5">
            <span>USD / TRY</span>
            <span className="text-emerald-300">Canlı</span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5">
            <span>GRAM ALTIN</span>
            <span className="text-amber-300">Canlı</span>
          </div>
        </div>
        <svg viewBox="0 0 120 26" className="mt-2.5 h-6 w-full" aria-hidden="true">
          <polyline
            fill="none"
            stroke={accent}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points="2,22 25,17 48,19 72,11 96,13 118,4"
          />
        </svg>
      </div>
    );
  }

  if (toolId === 'speedtest') {
    return (
      <div className={boxCls}>
        <svg viewBox="0 0 160 88" className="mx-auto h-20 w-36" aria-hidden="true">
          <path
            d="M 20 76 A 60 60 0 0 1 140 76"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M 20 76 A 60 60 0 0 1 124 34"
            fill="none"
            stroke={accent}
            strokeWidth="8"
            strokeLinecap="round"
          />
        </svg>
        <div className="mt-1 grid grid-cols-3 gap-1 text-center font-mono text-[10px] text-[var(--ink-muted)]">
          <div className="rounded-lg bg-white/5 py-1">PING</div>
          <div className="rounded-lg bg-white/5 py-1">DL</div>
          <div className="rounded-lg bg-white/5 py-1">UL</div>
        </div>
      </div>
    );
  }

  if (toolId === 'pdf') {
    return (
      <div className={boxCls}>
        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px]">
            <span className="font-mono-tech">Sayfa 1</span>
            <span className="text-emerald-300">✓</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] opacity-80">
            <span className="font-mono-tech">Sayfa 2</span>
            <span className="text-rose-300">✕ Sil</span>
          </div>
          <div className="flex gap-1.5 pt-0.5 text-[9px] font-medium text-[var(--ink-muted)]">
            <span className="rounded-full border border-white/10 px-2 py-0.5">Birleştir</span>
            <span className="rounded-full border border-white/10 px-2 py-0.5">Böl</span>
            <span className="rounded-full border border-white/10 px-2 py-0.5">Sırala</span>
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'secretnote' || toolId === 'vault' || toolId === 'password') {
    return (
      <div className={boxCls}>
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-mono-tech text-[var(--ink-muted)]">AES-256-GCM</span>
          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-emerald-300">Şifreli</span>
        </div>
        <div className="mt-3 space-y-2">
          <div className="h-2.5 w-full rounded-full bg-white/10">
            <div style={{ backgroundColor: accent }} className="h-full w-4/5 rounded-full opacity-75" />
          </div>
          <div className="h-2.5 w-3/4 rounded-full bg-white/10" />
          <div className="h-2.5 w-1/2 rounded-full bg-white/10" />
        </div>
      </div>
    );
  }

  if (toolId === 'qr') {
    return (
      <div className={boxCls}>
        <div className="mx-auto grid w-24 grid-cols-3 gap-1.5 rounded-xl bg-white p-2.5">
          <span className="aspect-square rounded-sm bg-black" />
          <span className="aspect-square rounded-sm bg-black/20" />
          <span className="aspect-square rounded-sm bg-black" />
          <span className="aspect-square rounded-sm bg-black/25" />
          <span className="aspect-square rounded-sm bg-black" />
          <span className="aspect-square rounded-sm bg-black/30" />
          <span className="aspect-square rounded-sm bg-black" />
          <span className="aspect-square rounded-sm bg-black/20" />
          <span className="aspect-square rounded-sm bg-black/80" />
        </div>
      </div>
    );
  }

  if (toolId === 'color') {
    return (
      <div className={boxCls}>
        <div className="flex h-14 overflow-hidden rounded-xl border border-white/10">
          <span className="flex-1 bg-sky-500" />
          <span className="flex-1 bg-indigo-500" />
          <span className="flex-1 bg-emerald-400" />
          <span className="flex-1 bg-amber-400" />
          <span className="flex-1 bg-rose-400" />
        </div>
        <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] text-[var(--ink-muted)]">
          <span>WCAG AA / AAA</span>
          <span className="text-emerald-300">7.4:1</span>
        </div>
      </div>
    );
  }

  // cyberchef, hashjwt, phishing, exif, stego, image
  return (
    <div className={boxCls}>
      <div className="space-y-2 font-mono text-[10px]">
        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5">
          <span className="text-[var(--ink-muted)]">Girdi</span>
          <span style={{ color: accent }}>● Hazır</span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5">
          <span className="text-[var(--ink-muted)]">İşlem</span>
          <span className="text-emerald-300">Cihaz İçi</span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5">
          <span className="text-[var(--ink-muted)]">Çıktı</span>
          <span className="text-[var(--ink-primary)]">Anında</span>
        </div>
      </div>
    </div>
  );
}

function ToolDrumCard({ tool, control = {}, isBackground = false, dynamicAccent = true }) {
  const { L } = useLanguage();
  const Icon = TOOL_ICONS[tool.id] || ShieldAlert;
  const accent = dynamicAccent && tool.accent ? tool.accent : 'var(--horizon-color, #1153FA)';
  const isMaintenance = control.visibility === 'maintenance';

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-[var(--bg-secondary)] p-4 text-[var(--ink-primary)] transition-transform duration-150 select-none group-active:scale-[0.985] sm:p-8 lg:p-10 ${
        isBackground ? '' : 'backdrop-blur-md sm:backdrop-blur-xl'
      }`}
    >
      {/* Dynamic Tool-Themed Backdrop */}
      <div
        aria-hidden="true"
        style={{
          background: `radial-gradient(circle at 25% 20%, ${accent} 0%, transparent 62%), radial-gradient(circle at 85% 85%, ${accent} 0%, transparent 55%)`,
        }}
        className="pointer-events-none absolute inset-0 opacity-25"
      />
      <ToolCardMotif toolId={tool.id} accent={accent} />
      <div
        aria-hidden="true"
        style={{
          backgroundImage: `radial-gradient(circle, ${accent}33 1px, transparent 1px)`,
          backgroundSize: '22px 22px',
          maskImage: 'radial-gradient(circle at 50% 45%, black 15%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(circle at 50% 45%, black 15%, transparent 75%)',
        }}
        className="pointer-events-none absolute inset-0 opacity-40"
      />

      {/* Top Tag Row */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.1em] text-[var(--ink-muted)] uppercase sm:text-[11px]">
          <span style={{ backgroundColor: accent }} className="h-2 w-2 rounded-full" />
          <span>{tool.tag}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {control.badge && (
            <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[9px] font-semibold text-sky-300">
              {control.badge}
            </span>
          )}
          {isMaintenance && (
            <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[9px] font-semibold text-amber-300">
              {L('BAKIMDA', 'MAINTENANCE')}
            </span>
          )}
        </div>
      </div>

      {/* Two-Column Vitrin Body (Left: Icon, Title, Desc, Action | Right: Mini Preview on sm+) */}
      <div className="relative z-10 my-auto grid items-center gap-5 sm:grid-cols-[1.15fr_0.85fr] sm:gap-8">
        <div className="flex flex-col items-start text-left">
          <div
            style={{
              borderColor: `color-mix(in srgb, ${accent} 50%, transparent)`,
              backgroundColor: `color-mix(in srgb, ${accent} 18%, transparent)`,
              boxShadow: `0 0 32px -6px color-mix(in srgb, ${accent} 55%, transparent)`,
            }}
            className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border sm:h-14 sm:w-14"
          >
            <Icon className="h-6 w-6 sm:h-7 sm:w-7" style={{ color: accent }} />
          </div>
          <h3 className="mt-3 text-xl leading-tight font-semibold tracking-tight sm:mt-4 sm:text-3xl">
            {tool.short || tool.name}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--ink-muted)] sm:mt-2 sm:text-sm">
            {tool.desc}
          </p>
          <span
            style={{
              borderColor: `color-mix(in srgb, ${accent} 45%, transparent)`,
              backgroundColor: `color-mix(in srgb, ${accent} 20%, transparent)`,
            }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full border px-5 py-1.5 text-[11px] font-semibold text-[var(--ink-primary)] transition-all duration-200 group-hover:px-6 sm:mt-5 sm:px-6 sm:py-2 sm:text-xs sm:group-hover:px-7"
          >
            <span>{L('Aracı Aç', 'Open Tool')}</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        </div>

        <div className="hidden items-center justify-end sm:flex">
          <ToolMiniPreview toolId={tool.id} accent={accent} />
        </div>
      </div>

      {/* Subtle Footer Meta */}
      <div className="relative z-10 flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
        <span className="font-mono-tech uppercase opacity-75">{tool.category}</span>
        <span className="opacity-75">{L('Tarayıcı İçi · Ücretsiz', 'In-Browser · Free')}</span>
      </div>
    </div>
  );
}

export default function MutoscopeToolStage({
  tools = TOOLS_LIST,
  allTools = TOOLS_LIST,
  selectedDrumIds = null,
  onChangeDrumIds,
  toolControls = {},
  activeIndex,
  onChangeIndex,
  onSelectTool,
  dynamicAccent = true,
  externalCustomizing = false,
  onCloseExternalCustomizing,
}) {
  const wheelLockRef = useRef(false);
  const touchStartYRef = useRef(null);
  const [hoveredTick, setHoveredTick] = useState(null);
  const [direction, setDirection] = useState(1);
  const [customizing, setCustomizing] = useState(false);
  const isCustomizingOpen = customizing || externalCustomizing;
  const closeCustomizing = () => {
    setCustomizing(false);
    onCloseExternalCustomizing?.();
  };
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const yOffset = isMobile ? 145 : 225;

  const { lang, L } = useLanguage();
  const rawList = tools.length > 0 ? tools : TOOLS_LIST;
  const list = rawList.map((t) => getLocalizedTool(t, lang));
  const total = list.length;
  const wrapIndex = (i) => ((i % total) + total) % total;

  const activeTool = list[wrapIndex(activeIndex)];
  const prevTool = list[wrapIndex(activeIndex - 1)];
  const nextTool = list[wrapIndex(activeIndex + 1)];

  const stepDrum = (delta) => {
    if (wheelLockRef.current) return;
    wheelLockRef.current = true;
    setDirection(delta >= 0 ? 1 : -1);
    onChangeIndex(wrapIndex(activeIndex + delta));
    setTimeout(() => {
      wheelLockRef.current = false;
    }, 220);
  };

  const jumpToIndex = (targetIdx) => {
    const curr = wrapIndex(activeIndex);
    if (targetIdx === curr) return;
    setDirection(targetIdx > curr ? 1 : -1);
    onChangeIndex(targetIdx);
  };

  useEffect(() => {
    const onWheel = (e) => {
      if (customizing) return;
      if (Math.abs(e.deltaY) < 8) return;
      e.preventDefault();
      stepDrum(e.deltaY > 0 ? 1 : -1);
    };
    const onKeyDown = (e) => {
      if (customizing) {
        if (e.key === 'Escape') setCustomizing(false);
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        stepDrum(1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        stepDrum(-1);
      }
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeIndex, customizing]);

  const activeIdSet = new Set(
    Array.isArray(selectedDrumIds) && selectedDrumIds.length > 0
      ? selectedDrumIds
      : allTools.map((t) => t.id)
  );

  const toggleToolInDrum = (id) => {
    if (!onChangeDrumIds) return;
    const next = new Set(activeIdSet);
    if (next.has(id)) {
      if (next.size <= 1) return; // Always keep at least 1 card in 3D Vitrin
      next.delete(id);
    } else {
      next.add(id);
    }
    onChangeDrumIds(Array.from(next));
  };

  return (
    <main
      onTouchStart={(e) => {
        touchStartYRef.current = e.touches[0].clientY;
      }}
      onTouchEnd={(e) => {
        if (touchStartYRef.current === null) return;
        const diff = touchStartYRef.current - e.changedTouches[0].clientY;
        if (Math.abs(diff) > 32) stepDrum(diff > 0 ? 1 : -1);
        touchStartYRef.current = null;
      }}
      className="relative z-10 flex h-[100dvh] w-full touch-none flex-col justify-between overflow-hidden px-4 pt-24 pb-24 select-none sm:px-8 sm:pt-28 lg:pb-6"
    >
      {/* Top Metadata Line: Only Counter */}
      <div className="relative z-20 flex items-center justify-between gap-2">
        <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
          {String(wrapIndex(activeIndex) + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </span>
      </div>

      {/* Center 3D Drum */}
      <div className="relative flex flex-1 items-center justify-center">
        <div className="relative flex h-[280px] w-full max-w-[920px] items-center justify-center [perspective:1400px] sm:h-[450px] lg:h-[520px]">
          {/* Prev Blurred Card */}
          <motion.div
            key={`prev-${prevTool.id}`}
            onClick={() => stepDrum(-1)}
            initial={{ y: -yOffset - 30, scale: 0.78, rotateX: 25, opacity: 0.15 }}
            animate={{ y: -yOffset, scale: 0.8, rotateX: 24, opacity: isMobile ? 0.24 : 0.28 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            style={{
              filter: isMobile ? 'none' : 'blur(2px)',
              willChange: 'transform, opacity',
            }}
            className="absolute z-10 aspect-[4/3] w-[92%] max-w-[820px] cursor-pointer overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-lg sm:aspect-[16/10] sm:rounded-3xl sm:shadow-2xl md:w-[78%] lg:w-[86%]"
          >
            <ToolDrumCard tool={prevTool} control={toolControls[prevTool.id]} isBackground dynamicAccent={dynamicAccent} />
          </motion.div>

          {/* Next Blurred Card */}
          <motion.div
            key={`next-${nextTool.id}`}
            onClick={() => stepDrum(1)}
            initial={{ y: yOffset + 30, scale: 0.78, rotateX: -25, opacity: 0.15 }}
            animate={{ y: yOffset, scale: 0.8, rotateX: -24, opacity: isMobile ? 0.24 : 0.28 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            style={{
              filter: isMobile ? 'none' : 'blur(2px)',
              willChange: 'transform, opacity',
            }}
            className="absolute z-10 aspect-[4/3] w-[92%] max-w-[820px] cursor-pointer overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-lg sm:aspect-[16/10] sm:rounded-3xl sm:shadow-2xl md:w-[78%] lg:w-[86%]"
          >
            <ToolDrumCard tool={nextTool} control={toolControls[nextTool.id]} isBackground dynamicAccent={dynamicAccent} />
          </motion.div>

          {/* Ambient Glow behind Active Card */}
          <div
            aria-hidden="true"
            style={{
              background: `radial-gradient(ellipse at center, ${dynamicAccent}32 0%, transparent 70%)`,
            }}
            className="pointer-events-none absolute z-20 h-[72%] w-[86%] max-w-[860px] rounded-full blur-3xl transition-colors duration-500"
          />

          {/* Active Card */}
          <AnimatePresence mode="popLayout" custom={direction}>
            <motion.div
              key={activeTool.id}
              custom={direction}
              variants={{
                enter: (dir) => ({
                  y: dir > 0 ? yOffset : -yOffset,
                  scale: 0.84,
                  rotateX: dir > 0 ? -22 : 22,
                  opacity: 0.3,
                }),
                center: { y: 0, scale: 1, rotateX: 0, opacity: 1 },
                exit: (dir) => ({
                  y: dir > 0 ? -yOffset : yOffset,
                  scale: 0.84,
                  rotateX: dir > 0 ? 22 : -22,
                  opacity: 0,
                }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              style={{
                willChange: 'transform, opacity',
              }}
              onClick={() => onSelectTool(activeTool.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTool(activeTool.id);
                }
              }}
              data-snow-card="drum"
              className="group absolute z-30 aspect-[4/3] w-[92%] max-w-[820px] cursor-pointer sm:aspect-[16/10] md:w-[78%] lg:w-[86%]"
            >
              <div
                onPointerMove={(e) => {
                  const el = e.currentTarget;
                  const rect = el.getBoundingClientRect();
                  const px = e.clientX - rect.left;
                  const py = e.clientY - rect.top;
                  const dx = px / rect.width - 0.5;
                  const dy = py / rect.height - 0.5;
                  el.style.setProperty('--mx', `${px}px`);
                  el.style.setProperty('--my', `${py}px`);
                  el.style.setProperty('--rx', `${(-dy * 12).toFixed(2)}deg`);
                  el.style.setProperty('--ry', `${(dx * 12).toFixed(2)}deg`);
                  el.style.setProperty('--sc', '1.015');
                }}
                onPointerLeave={(e) => {
                  const el = e.currentTarget;
                  el.style.setProperty('--rx', '0deg');
                  el.style.setProperty('--ry', '0deg');
                  el.style.setProperty('--sc', '1');
                }}
                onTouchStart={(e) => {
                  const touch = e.touches?.[0];
                  if (!touch) return;
                  const el = e.currentTarget;
                  const rect = el.getBoundingClientRect();
                  const px = touch.clientX - rect.left;
                  const py = touch.clientY - rect.top;
                  const dx = px / rect.width - 0.5;
                  const dy = py / rect.height - 0.5;
                  el.style.setProperty('--mx', `${px}px`);
                  el.style.setProperty('--my', `${py}px`);
                  el.style.setProperty('--rx', `${(-dy * 10).toFixed(2)}deg`);
                  el.style.setProperty('--ry', `${(dx * 10).toFixed(2)}deg`);
                  el.style.setProperty('--sc', '0.985');
                }}
                onTouchEnd={(e) => {
                  const el = e.currentTarget;
                  el.style.setProperty('--rx', '0deg');
                  el.style.setProperty('--ry', '0deg');
                  el.style.setProperty('--sc', '1');
                }}
                style={{
                  transform:
                    'perspective(900px) scale(var(--sc, 1)) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))',
                  transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
                  willChange: 'transform',
                  boxShadow: `0 28px 80px rgba(0,0,0,0.48), 0 0 42px -12px ${dynamicAccent}55, inset 0 1px 0 rgba(255,255,255,0.18)`,
                }}
                className="relative h-full w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-xl sm:rounded-3xl sm:shadow-[0_32px_90px_rgba(0,0,0,0.5)]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-20 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  style={{
                    background: `radial-gradient(380px circle at var(--mx, 50%) var(--my, 50%), ${dynamicAccent || '#10b981'}33, transparent 70%)`,
                  }}
                />
                <ToolDrumCard tool={activeTool} control={toolControls[activeTool.id]} dynamicAccent={dynamicAccent} />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Right Tick Rail */}
        <div className="absolute right-0 z-20 hidden flex-col items-end gap-3 md:flex">
          {list.map((tool, idx) => {
            const isCurrent = idx === wrapIndex(activeIndex);
            return (
              <button
                key={tool.id}
                type="button"
                aria-label={`${tool.name} aracını göster`}
                onMouseEnter={() => setHoveredTick(idx)}
                onMouseLeave={() => setHoveredTick(null)}
                onClick={() => jumpToIndex(idx)}
                className="group flex cursor-pointer items-center gap-3 py-0.5"
              >
                <span
                  className={`font-mono-tech text-[10px] transition-opacity duration-200 ${
                    hoveredTick === idx || isCurrent
                      ? 'opacity-100 text-[var(--ink-primary)]'
                      : 'opacity-0'
                  }`}
                >
                  {tool.short}
                </span>
                <span
                  className={`block h-[1.5px] transition-all duration-300 ${
                    isCurrent
                      ? 'w-7 bg-[var(--ink-primary)]'
                      : 'w-3.5 bg-[var(--ink-faint)] group-hover:w-5 group-hover:bg-[var(--ink-muted)]'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Bento Quick Strip (Mobile) & Flanked Title Band (Desktop) */}
      <div className="relative z-20 space-y-2.5">
        {/* Mobile Bento Quick Access */}
        <div className="mx-auto w-full max-w-md space-y-2 sm:hidden">
          <button
            type="button"
            onClick={() => onSelectTool('currency')}
            className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2 text-xs backdrop-blur-md"
          >
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
              <Coins className="h-3.5 w-3.5" />
              <span>Canlı Döviz &amp; Altın</span>
            </span>
            <span className="font-mono text-[11px] text-[var(--ink-primary)]">Aç ↗</span>
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onSelectTool('pdf')}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 px-3 py-2 text-xs font-medium text-[var(--ink-primary)] backdrop-blur-md"
            >
              <FileText className="h-3.5 w-3.5 text-amber-300" />
              <span>PDF Aracı</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTool('qr')}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 px-3 py-2 text-xs font-medium text-[var(--ink-primary)] backdrop-blur-md"
            >
              <QrCode className="h-3.5 w-3.5 text-sky-300" />
              <span>QR Kod</span>
            </button>
          </div>
        </div>

        {/* Desktop Flanked Title Band */}
        <div className="hidden items-center justify-between gap-4 overflow-hidden sm:flex">
          <button
            type="button"
            onClick={() => stepDrum(-1)}
            className="cursor-pointer truncate text-3xl font-semibold tracking-tight text-[var(--ink-faint)] transition-colors hover:text-[var(--ink-muted)] lg:text-4xl"
          >
            {prevTool.short.toLocaleUpperCase('tr-TR')}
          </button>

          <button
            type="button"
            onClick={() => onSelectTool(activeTool.id)}
            className="mx-auto cursor-pointer truncate text-center text-4xl font-semibold tracking-tight text-[var(--ink-primary)] lg:text-5xl"
          >
            {activeTool.name.toLocaleUpperCase('tr-TR')}
          </button>

          <button
            type="button"
            onClick={() => stepDrum(1)}
            className="cursor-pointer truncate text-3xl font-semibold tracking-tight text-[var(--ink-faint)] transition-colors hover:text-[var(--ink-muted)] lg:text-4xl"
          >
            {nextTool.short.toLocaleUpperCase('tr-TR')}
          </button>
        </div>

        <div className="hidden items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 sm:flex">
          <p className="font-mono text-[11px] text-[var(--ink-muted)]">
            {L('Yön tuşları veya fare tekerleği ile gez · Ctrl+K ile ara', 'Navigate with arrow keys or scroll wheel · Ctrl+K to search')}
          </p>
          <button
            type="button"
            onClick={() => stepDrum(1)}
            className="font-mono flex cursor-pointer items-center gap-1 text-[11px] text-[var(--ink-primary)]"
          >
            <span>{L('Sonraki', 'Next')}</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 3D Vitrin Customization Modal */}
      <AnimatePresence>
        {isCustomizingOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCustomizing}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[84dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5 text-[var(--ink-primary)] shadow-2xl backdrop-blur-2xl sm:p-6"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3.5">
                <h2 className="text-base font-semibold tracking-tight sm:text-lg">
                  3D Vitrin{' '}
                  <span className="text-xs font-normal text-[var(--ink-muted)]">
                    ({activeIdSet.size}/{allTools.length})
                  </span>
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeDrumIds(null)}
                    aria-label="Varsayılana Sıfırla"
                    title="Varsayılana Sıfırla"
                    className="cursor-pointer rounded-full border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={closeCustomizing}
                    aria-label="Kapat"
                    className="cursor-pointer rounded-full border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid flex-1 grid-cols-2 gap-2 overflow-y-auto pr-1">
                {allTools.map((tool) => {
                  const Icon = TOOL_ICONS[tool.id] || ShieldAlert;
                  const selected = activeIdSet.has(tool.id);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => toggleToolInDrum(tool.id)}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left transition-all ${
                        selected
                          ? 'border-emerald-500/45 bg-emerald-500/12 text-[var(--ink-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 text-[var(--ink-muted)] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="truncate text-xs font-semibold">{tool.short}</span>
                      </div>
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          selected
                            ? 'border-emerald-400 bg-emerald-400 text-black'
                            : 'border-[var(--border-subtle)]'
                        }`}
                      >
                        {selected && <Check className="h-2.5 w-2.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex justify-end border-t border-[var(--border-subtle)] pt-3">
                <button
                  type="button"
                  onClick={closeCustomizing}
                  className="cursor-pointer rounded-xl bg-[var(--ink-primary)] px-5 py-2 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90"
                >
                  Tamam
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

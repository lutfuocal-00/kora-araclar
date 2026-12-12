import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Coins,
  EyeOff,
  FileLock2,
  FileText,
  Gauge,
  ImageDown,
  KeyRound,
  Layers,
  LayoutGrid,
  Lightbulb,
  Link2,
  Lock,
  Palette,
  QrCode,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  StickyNote,
  Wifi,
  X,
} from 'lucide-react';
import { TOOLS_LIST } from './StudioHeader';
import { getLocalizedTool, useLanguage } from '../utils/i18n.jsx';

const DOCK_STORAGE_KEY = 'kora-dock-items-v2';
const DEFAULT_DOCK_IDS = ['drum', 'all', 'drop'];
const MAX_DOCK_ITEMS = 3;

const DOCK_ICONS = {
  drum: Layers,
  all: LayoutGrid,
  suggest: Lightbulb,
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
};

function loadDockIds() {
  try {
    const raw = localStorage.getItem(DOCK_STORAGE_KEY);
    if (!raw) return DEFAULT_DOCK_IDS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length >= 2 && parsed.length <= MAX_DOCK_ITEMS) {
      return parsed;
    }
  } catch {
    // ignore storage read error
  }
  return DEFAULT_DOCK_IDS;
}

export default function PwaBottomBar({
  tools = TOOLS_LIST,
  activeView,
  onSelectView,
  onOpenSuggestions,
  onOpenSettings,
  customizeOpen = false,
  onCloseCustomize,
  theme = 'dark',
}) {
  const { lang, L } = useLanguage();
  const [dockIds, setDockIds] = useState(loadDockIds);
  const [customizing, setCustomizing] = useState(false);
  const isCustomizingOpen = customizing || customizeOpen;
  const closeCustomizing = () => {
    setCustomizing(false);
    onCloseCustomize?.();
  };

  // Drag-to-scrub liquid lens state (cached rect on pointerDown for 60fps performance)
  const trackRef = useRef(null);
  const metricsRef = useRef(null);
  const [dragState, setDragState] = useState(null); // { x, hoverIdx } | null

  const allOptions = useMemo(
    () => [
      { id: 'drum', label: L('Vitrin', 'Showcase') },
      { id: 'all', label: L('Tümü', 'All') },
      ...tools.map((t) => ({ id: t.id, label: getLocalizedTool(t, lang).short })),
      { id: 'suggest', label: L('Öner', 'Suggest') },
    ],
    [tools, lang, L]
  );

  const dockItems = useMemo(() => {
    const map = new Map(allOptions.map((o) => [o.id, o]));
    const resolved = dockIds.map((id) => map.get(id)).filter(Boolean);
    return resolved.length >= 2
      ? resolved.slice(0, MAX_DOCK_ITEMS)
      : DEFAULT_DOCK_IDS.map((id) => map.get(id)).filter(Boolean);
  }, [dockIds, allOptions]);

  const activeIdx = Math.max(
    0,
    dockItems.findIndex((item) => item.id === activeView)
  );
  const hasActiveInDock = dockItems.some((item) => item.id === activeView);

  const saveDockIds = (nextIds) => {
    setDockIds(nextIds);
    try {
      localStorage.setItem(DOCK_STORAGE_KEY, JSON.stringify(nextIds));
    } catch {
      // ignore storage write error
    }
  };

  const toggleDockOption = (id) => {
    const exists = dockIds.includes(id);
    if (exists) {
      if (dockIds.length <= 2) return;
      saveDockIds(dockIds.filter((x) => x !== id));
    } else {
      if (dockIds.length >= MAX_DOCK_ITEMS) return;
      saveDockIds([...dockIds, id]);
    }
  };

  const activateItem = (item) => {
    if (!item) return;
    if (item.id === 'suggest') {
      onOpenSuggestions?.();
    } else {
      onSelectView(item.id);
    }
  };

  const handlePointerDown = (e) => {
    const el = trackRef.current;
    if (!el || dockItems.length === 0) return;
    const rect = el.getBoundingClientRect();
    const itemWidth = rect.width / dockItems.length;
    const idx = Math.max(
      0,
      Math.min(dockItems.length - 1, Math.floor((e.clientX - rect.left) / itemWidth))
    );
    metricsRef.current = {
      left: rect.left,
      width: rect.width,
      itemWidth,
      startX: e.clientX,
      startIdx: idx,
      dragging: false,
    };
  };

  const handlePointerMove = (e) => {
    const m = metricsRef.current;
    if (!m) return;
    if (!m.dragging && Math.abs(e.clientX - m.startX) < 10) return;
    if (!m.dragging) {
      m.dragging = true;
      trackRef.current?.setPointerCapture?.(e.pointerId);
    }
    const relX = Math.max(0, Math.min(m.width - m.itemWidth, e.clientX - m.left - m.itemWidth / 2));
    const idx = Math.max(
      0,
      Math.min(dockItems.length - 1, Math.floor((e.clientX - m.left) / m.itemWidth))
    );
    setDragState({ x: relX, hoverIdx: idx });
  };

  const handlePointerEnd = (e) => {
    const m = metricsRef.current;
    if (!m) return;
    const targetIdx = dragState ? dragState.hoverIdx : m.startIdx;
    const wasDragging = m.dragging;
    metricsRef.current = null;
    if (dragState) setDragState(null);
    if (wasDragging) {
      try {
        trackRef.current?.releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
    }
    const targetItem = dockItems[targetIdx];
    requestAnimationFrame(() => activateItem(targetItem));
  };

  const isDark = theme === 'dark';
  const count = dockItems.length;
  const pillWidthPct = 100 / count;
  const displayIdx = dragState ? dragState.hoverIdx : activeIdx;
  const showLens = hasActiveInDock || Boolean(dragState);

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-center justify-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        {/* iOS 26/27 Liquid Glass Capsule Dock */}
        <nav
          aria-label="Uygulama alt menüsü"
          style={{
            backdropFilter: 'blur(20px) saturate(185%)',
            WebkitBackdropFilter: 'blur(20px) saturate(185%)',
            boxShadow: isDark
              ? '0 14px 36px rgba(0,0,0,0.48), inset 0 1px 1px rgba(255,255,255,0.34), inset 0 -1px 1px rgba(255,255,255,0.10)'
              : '0 12px 30px rgba(0,0,0,0.12), inset 0 1px 1px rgba(255,255,255,0.95), inset 0 -1px 1px rgba(0,0,0,0.06)',
          }}
          className={`pointer-events-auto relative flex w-full max-w-[290px] touch-none items-center overflow-hidden rounded-full border p-1.5 select-none ${
            isDark
              ? 'border-white/22 bg-[#10141E]/48 text-white'
              : 'border-black/10 bg-white/52 text-[#121212]'
          }`}
        >
          {/* 30° / 210° Dual-Lobe Specular Rim (Liquid Glass 2.0 optical edge) */}
          <span
            aria-hidden="true"
            style={{
              background: isDark
                ? 'linear-gradient(150deg, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.06) 26%, transparent 50%, rgba(255,255,255,0.05) 74%, rgba(255,255,255,0.36) 100%)'
                : 'linear-gradient(150deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.2) 26%, transparent 50%, rgba(255,255,255,0.15) 74%, rgba(255,255,255,0.85) 100%)',
              padding: '1px',
              WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
              WebkitMaskComposite: 'xor',
              maskComposite: 'exclude',
            }}
            className="pointer-events-none absolute inset-0 rounded-full"
          />
          <div
            ref={trackRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={() => setDragState(null)}
            className="relative flex w-full items-center"
          >
            {/* Always-mounted Sliding Liquid Glass Lens with touch bulge & chromatic rim */}
            <motion.div
              aria-hidden="true"
              animate={
                dragState
                  ? { x: dragState.x, scaleX: 1.1, scaleY: 1.08, opacity: 1 }
                  : { x: `${activeIdx * 100}%`, scaleX: 1, scaleY: 1, opacity: showLens ? 1 : 0 }
              }
              transition={
                dragState
                  ? { type: 'tween', duration: 0.04, ease: 'linear' }
                  : { type: 'spring', stiffness: 420, damping: 30, mass: 0.65 }
              }
              style={{
                width: `${pillWidthPct}%`,
                boxShadow: isDark
                  ? 'inset 0 1px 1.5px rgba(255,255,255,0.68), inset 0 -1px 1.5px rgba(255,255,255,0.22), inset 1.5px 0 4px rgba(56,189,248,0.26), inset -1.5px 0 4px rgba(167,139,250,0.24), 0 6px 18px rgba(0,0,0,0.34)'
                  : 'inset 0 1px 1.5px rgba(255,255,255,0.98), inset 0 -1px 1px rgba(0,0,0,0.06), inset 1.5px 0 3px rgba(56,189,248,0.20), inset -1.5px 0 3px rgba(167,139,250,0.18), 0 4px 14px rgba(0,0,0,0.12)',
              }}
              className={`pointer-events-none absolute top-0 bottom-0 left-0 overflow-hidden rounded-full border will-change-transform ${
                isDark
                  ? 'border-white/40 bg-gradient-to-b from-white/28 via-white/14 to-white/10'
                  : 'border-white/95 bg-gradient-to-b from-white/92 via-white/65 to-white/45'
              }`}
            >
              <span
                aria-hidden="true"
                style={{
                  background:
                    'radial-gradient(ellipse 90% 55% at 50% 15%, rgba(255,255,255,0.42) 0%, transparent 72%)',
                }}
                className="pointer-events-none absolute inset-0 rounded-full"
              />
            </motion.div>

            {dockItems.map((item, idx) => {
              const Icon = DOCK_ICONS[item.id] || Layers;
              const isHighlighted = (hasActiveInDock || dragState) && displayIdx === idx;
              return (
                <div
                  key={item.id}
                  style={{ width: `${pillWidthPct}%` }}
                  className={`relative z-10 flex cursor-pointer flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium transition-opacity duration-150 ${
                    isHighlighted ? 'opacity-100' : 'opacity-65'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="max-w-full truncate px-1">{item.label}</span>
                </div>
              );
            })}
          </div>
        </nav>

        {/* Detached Liquid Glass Settings Button */}
        <button
          type="button"
          onClick={() => (onOpenSettings ? onOpenSettings() : setCustomizing(true))}
          aria-label="Uygulama Ayarları"
          style={{
            backdropFilter: 'blur(20px) saturate(185%)',
            WebkitBackdropFilter: 'blur(20px) saturate(185%)',
            boxShadow: isDark
              ? '0 12px 28px rgba(0,0,0,0.45), inset 0 1px 1px rgba(255,255,255,0.38), inset 0 -1px 1px rgba(255,255,255,0.10)'
              : '0 10px 24px rgba(0,0,0,0.12), inset 0 1px 1px rgba(255,255,255,0.95)',
          }}
          className={`pointer-events-auto flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-transform active:scale-90 ${
            isDark
              ? 'border-white/24 bg-[#10141E]/48 text-white'
              : 'border-black/10 bg-white/52 text-[#121212]'
          }`}
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom Dock Customizer Modal */}
      <AnimatePresence>
        {isCustomizingOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCustomizing}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center sm:p-4 lg:hidden"
          >
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[80dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5 text-[var(--ink-primary)] shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3.5">
                <h2 className="text-base font-semibold">
                  Alt Bar{' '}
                  <span className="text-xs font-normal text-[var(--ink-muted)]">
                    ({dockIds.length}/{MAX_DOCK_ITEMS})
                  </span>
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => saveDockIds(DEFAULT_DOCK_IDS)}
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
                {allOptions.map((opt) => {
                  const Icon = DOCK_ICONS[opt.id] || Layers;
                  const selected = dockIds.includes(opt.id);
                  const limitReached = !selected && dockIds.length >= MAX_DOCK_ITEMS;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={limitReached}
                      onClick={() => toggleDockOption(opt.id)}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs transition-colors ${
                        selected
                          ? 'border-emerald-500/45 bg-emerald-500/14 text-[var(--ink-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 text-[var(--ink-muted)] disabled:opacity-40'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate font-medium">{opt.label}</span>
                      </span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex justify-end border-t border-[var(--border-subtle)] pt-3">
                <button
                  type="button"
                  onClick={closeCustomizing}
                  className="w-full cursor-pointer rounded-xl bg-[var(--ink-primary)] py-2.5 text-xs font-semibold text-[var(--bg-primary)]"
                >
                  Tamam
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

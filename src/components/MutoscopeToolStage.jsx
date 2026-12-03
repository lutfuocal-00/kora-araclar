import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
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
  SlidersHorizontal,
  Check,
  RotateCcw,
  X,
  Wifi,
} from 'lucide-react';
import { TOOLS_LIST } from './StudioHeader';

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
};

function ToolDrumCard({ tool, control = {}, isBackground = false, dynamicAccent = true }) {
  const Icon = TOOL_ICONS[tool.id] || ShieldAlert;
  const accent = dynamicAccent && tool.accent ? tool.accent : 'var(--horizon-color, #1153FA)';
  const isMaintenance = control.visibility === 'maintenance';

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-[var(--bg-secondary)] p-3.5 text-[var(--ink-primary)] select-none sm:p-8 lg:p-10 ${
        isBackground ? '' : 'backdrop-blur-md sm:backdrop-blur-xl'
      }`}
    >
      <div
        aria-hidden="true"
        style={{
          background: `radial-gradient(circle at 50% 0%, ${accent} 0%, transparent 70%)`,
        }}
        className="pointer-events-none absolute inset-0 opacity-20"
      />

      {/* Top Tag Row */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.1em] text-[var(--ink-muted)] uppercase sm:text-[11px]">
          <span
            style={{ backgroundColor: accent }}
            className="h-2 w-2 rounded-full"
          />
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
              BAKIMDA
            </span>
          )}
        </div>
      </div>

      {/* Centered Focal Content (Concept B) */}
      <div className="relative z-10 my-auto flex flex-col items-center text-center">
        <div
          style={{
            borderColor: `color-mix(in srgb, ${accent} 38%, transparent)`,
            backgroundColor: `color-mix(in srgb, ${accent} 14%, transparent)`,
          }}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border sm:h-14 sm:w-14 sm:rounded-2xl"
        >
          <Icon className="h-4 w-4 sm:h-6 sm:w-6" />
        </div>
        <h3 className="mt-2 text-base leading-tight font-semibold tracking-tight sm:mt-4 sm:text-3xl lg:text-4xl">
          {tool.name}
        </h3>
        <p className="mt-1 line-clamp-2 max-w-md text-[11px] leading-snug text-[var(--ink-muted)] sm:mt-2.5 sm:text-sm sm:leading-relaxed">
          {tool.desc}
        </p>
        <span
          style={{
            borderColor: `color-mix(in srgb, ${accent} 45%, transparent)`,
            backgroundColor: `color-mix(in srgb, ${accent} 18%, transparent)`,
          }}
          className="mt-2.5 inline-flex items-center rounded-full border px-4 py-1 text-[11px] font-semibold text-[var(--ink-primary)] transition-transform active:scale-95 sm:mt-5 sm:px-6 sm:py-2 sm:text-xs"
        >
          Aracı Aç
        </span>
      </div>

      {/* Minimal Bottom Accent (Desktop only so mobile card stays airy) */}
      <div className="relative z-10 hidden items-center justify-center font-mono text-[10px] tracking-[0.12em] text-[var(--ink-muted)]/70 uppercase sm:flex">
        <span>Cihazında çalışır · Kayıt gerekmez</span>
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
  onShowAllGrid,
  isStandalone = false,
  dynamicAccent = true,
}) {
  const wheelLockRef = useRef(false);
  const touchStartYRef = useRef(null);
  const [hoveredTick, setHoveredTick] = useState(null);
  const [direction, setDirection] = useState(1);
  const [customizing, setCustomizing] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const yOffset = isMobile ? 145 : 225;

  const list = tools.length > 0 ? tools : TOOLS_LIST;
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
      className={`relative z-10 flex h-[100dvh] w-full touch-none flex-col justify-between overflow-hidden px-4 pt-24 select-none sm:px-8 sm:pt-28 sm:pb-6 ${
        isStandalone ? 'pb-24' : 'pb-5'
      }`}
    >
      {/* Top Metadata Line */}
      <div className="relative z-20 flex items-center justify-between gap-2 text-center">
        <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
          {String(wrapIndex(activeIndex) + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </span>
        <p className="font-mono-tech mx-auto truncate text-[10px] text-[var(--ink-muted)] sm:text-[11px]">
          {activeTool.category} / {activeTool.tag}
        </p>
        <div className="flex items-center gap-3">
          {onChangeDrumIds && (
            <button
              type="button"
              onClick={() => setCustomizing(true)}
              className="font-mono-tech inline-flex cursor-pointer items-center gap-1 text-[10px] text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>ÖZELLEŞTİR</span>
            </button>
          )}
          <button
            type="button"
            onClick={onShowAllGrid}
            className="font-mono-tech hidden cursor-pointer text-[10px] text-[var(--ink-primary)] underline underline-offset-4 lg:inline-block"
          >
            TÜMÜ
          </button>
        </div>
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
              style={{ willChange: 'transform, opacity' }}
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
              className="group absolute z-30 aspect-[4/3] w-[92%] max-w-[820px] cursor-pointer overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-xl sm:aspect-[16/10] sm:rounded-3xl sm:shadow-[0_32px_90px_rgba(0,0,0,0.5)] md:w-[78%] lg:w-[86%]"
            >
              <ToolDrumCard tool={activeTool} control={toolControls[activeTool.id]} dynamicAccent={dynamicAccent} />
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
            Yön tuşları veya fare tekerleği ile gez · Ctrl+K ile ara
          </p>
          <button
            type="button"
            onClick={() => stepDrum(1)}
            className="font-mono flex cursor-pointer items-center gap-1 text-[11px] text-[var(--ink-primary)]"
          >
            <span>Sonraki</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 3D Vitrin Customization Modal */}
      <AnimatePresence>
        {customizing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCustomizing(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[84dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5 text-[var(--ink-primary)] shadow-2xl backdrop-blur-2xl sm:p-6"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <h2 className="text-base font-semibold tracking-tight sm:text-lg">
                    3D Vitrinini Özelleştir
                  </h2>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    Vitrinde dönmesini istediğin araçları seç veya çıkar ({activeIdSet.size} /{' '}
                    {allTools.length} seçili).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCustomizing(false)}
                  aria-label="Kapat"
                  className="cursor-pointer rounded-full border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onChangeDrumIds(null)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3 py-1.5 text-[11px] font-medium hover:border-[var(--ink-primary)]/45"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Tümünü Göster (Varsayılan)</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeDrumIds(
                      allTools
                        .filter((t) => t.category.includes('GÜVENLİK'))
                        .map((t) => t.id)
                    )
                  }
                  className="cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3 py-1.5 text-[11px] font-medium hover:border-[var(--ink-primary)]/45"
                >
                  Sadece Güvenlik
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeDrumIds(
                      allTools
                        .filter((t) => !t.category.includes('GÜVENLİK'))
                        .map((t) => t.id)
                    )
                  }
                  className="cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3 py-1.5 text-[11px] font-medium hover:border-[var(--ink-primary)]/45"
                >
                  Günlük &amp; Finans
                </button>
              </div>

              <div className="mt-4 grid flex-1 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {allTools.map((tool) => {
                  const Icon = TOOL_ICONS[tool.id] || ShieldAlert;
                  const selected = activeIdSet.has(tool.id);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => toggleToolInDrum(tool.id)}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                        selected
                          ? 'border-emerald-500/45 bg-emerald-500/12 text-[var(--ink-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 text-[var(--ink-muted)] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">{tool.short}</p>
                          <p className="truncate text-[10px] opacity-75">{tool.tag}</p>
                        </div>
                      </div>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                          selected
                            ? 'border-emerald-400 bg-emerald-400 text-black'
                            : 'border-[var(--border-subtle)]'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex justify-end border-t border-[var(--border-subtle)] pt-3">
                <button
                  type="button"
                  onClick={() => setCustomizing(false)}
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

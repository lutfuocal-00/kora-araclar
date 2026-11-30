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
};

function ToolDrumCard({ tool, control = {}, isBackground = false }) {
  const Icon = TOOL_ICONS[tool.id] || ShieldAlert;
  const accent = 'var(--horizon-color, #1153FA)';
  const isMaintenance = control.visibility === 'maintenance';

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-[var(--bg-secondary)] p-4 text-[var(--ink-primary)] select-none sm:p-8 lg:p-10 ${
        isBackground ? '' : 'backdrop-blur-md sm:backdrop-blur-2xl'
      }`}
    >
      <div
        aria-hidden="true"
        style={{
          background: `radial-gradient(ellipse at 85% 100%, ${accent} 0%, transparent 65%)`,
        }}
        className="pointer-events-none absolute inset-0 opacity-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--border-subtle)_1px,transparent_1px),linear-gradient(to_bottom,var(--border-subtle)_1px,transparent_1px)] bg-[size:64px_64px] opacity-25"
      />

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5 sm:pb-3.5">
        <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] uppercase sm:text-[11px]">
          <span
            style={{ backgroundColor: accent }}
            className="h-2 w-2 rounded-full shadow-[0_0_10px_var(--horizon-color,#1153FA)]"
          />
          <span>{tool.category}</span>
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
        <span className="font-mono text-[10px] text-[var(--ink-muted)] uppercase sm:text-[11px]">
          {tool.tag}
        </span>
      </div>

      {/* Center Content */}
      <div className="relative z-10 my-auto grid items-center gap-6 sm:grid-cols-12">
        <div className="sm:col-span-8">
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/55 sm:h-11 sm:w-11">
            <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <h3 className="mt-2.5 text-lg leading-tight font-semibold tracking-tight sm:mt-3.5 sm:text-3xl lg:text-4xl">
            {tool.name}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--ink-muted)] sm:mt-2.5 sm:line-clamp-3 sm:text-base">
            {tool.desc}
          </p>
        </div>

        {/* Visual Preview Box */}
        <div className="hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-5 font-mono text-xs text-[var(--ink-muted)] sm:col-span-4 sm:block">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
            <span>DURUM</span>
            <span style={{ color: accent }}>HAZIR</span>
          </div>
          <div className="mt-3.5 space-y-2 text-xs text-[var(--ink-primary)]">
            <div>• %100 Tarayıcı İçi</div>
            <div>• Reklamsız Deneyim</div>
            <div>• Anlık Çıktı</div>
          </div>
        </div>
      </div>

      {/* Bottom Strip */}
      <div className="relative z-10 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5 font-mono text-[11px] tracking-[0.1em] text-[var(--ink-muted)] uppercase">
        <span>KORA ARAÇLAR STÜDYOSU</span>
        <span className="text-[var(--ink-primary)]">ARACI AÇ ↗</span>
      </div>
    </div>
  );
}

export default function MutoscopeToolStage({
  tools = TOOLS_LIST,
  toolControls = {},
  activeIndex,
  onChangeIndex,
  onSelectTool,
  onShowAllGrid,
}) {
  const wheelLockRef = useRef(false);
  const touchStartYRef = useRef(null);
  const [hoveredTick, setHoveredTick] = useState(null);
  const [direction, setDirection] = useState(1);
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
      if (Math.abs(e.deltaY) < 8) return;
      e.preventDefault();
      stepDrum(e.deltaY > 0 ? 1 : -1);
    };
    const onKeyDown = (e) => {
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
  }, [activeIndex]);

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
      className="relative z-10 flex h-[100dvh] w-full flex-col justify-between overflow-hidden px-4 pt-20 pb-5 select-none sm:px-8 sm:pt-24 sm:pb-6"
    >
      {/* Top Metadata Line */}
      <div className="relative z-20 flex items-center justify-between gap-2 text-center">
        <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
          {String(wrapIndex(activeIndex) + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </span>
        <p className="font-mono-tech mx-auto truncate text-[10px] text-[var(--ink-muted)] sm:text-[11px]">
          {activeTool.category} / {activeTool.tag}
        </p>
        <button
          type="button"
          onClick={onShowAllGrid}
          className="font-mono-tech cursor-pointer text-[10px] text-[var(--ink-primary)] underline underline-offset-4"
        >
          TÜMÜ
        </button>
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
            <ToolDrumCard tool={prevTool} control={toolControls[prevTool.id]} isBackground />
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
            <ToolDrumCard tool={nextTool} control={toolControls[nextTool.id]} isBackground />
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
              transition={{ type: 'spring', stiffness: 280, damping: 26 }}
              style={{ willChange: 'transform, opacity' }}
              onClick={() => onSelectTool(activeTool.id)}
              className="group absolute z-20 aspect-[4/3] w-[92%] max-w-[820px] cursor-pointer overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-xl sm:aspect-[16/10] sm:rounded-3xl sm:shadow-[0_32px_90px_rgba(0,0,0,0.5)] md:w-[78%] lg:w-[86%]"
            >
              <ToolDrumCard tool={activeTool} control={toolControls[activeTool.id]} />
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

      {/* Bottom Flanked Title Band */}
      <div className="relative z-20 space-y-3">
        <div className="flex items-center justify-between gap-4 overflow-hidden">
          <button
            type="button"
            onClick={() => stepDrum(-1)}
            className="hidden cursor-pointer truncate text-xl font-semibold tracking-tight text-[var(--ink-faint)] transition-colors hover:text-[var(--ink-muted)] sm:block sm:text-3xl lg:text-4xl"
          >
            {prevTool.short.toLocaleUpperCase('tr-TR')}
          </button>

          <button
            type="button"
            onClick={() => onSelectTool(activeTool.id)}
            className="mx-auto cursor-pointer truncate text-center text-2xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-4xl lg:text-5xl"
          >
            {activeTool.name.toLocaleUpperCase('tr-TR')}
          </button>

          <button
            type="button"
            onClick={() => stepDrum(1)}
            className="hidden cursor-pointer truncate text-xl font-semibold tracking-tight text-[var(--ink-faint)] transition-colors hover:text-[var(--ink-muted)] sm:block sm:text-3xl lg:text-4xl"
          >
            {nextTool.short.toLocaleUpperCase('tr-TR')}
          </button>
        </div>

        <div className="flex flex-col items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 sm:flex-row">
          <p className="font-mono-tech text-center text-[10px] text-[var(--ink-muted)] sm:text-left">
            AÇMAK İÇİN KARTA TIKLAYIN · FARE TEKERLEĞİYLE GEZİNİN
          </p>
          <button
            type="button"
            onClick={() => stepDrum(1)}
            className="font-mono-tech flex cursor-pointer items-center gap-1.5 text-[10px] text-[var(--ink-primary)]"
          >
            <ChevronDown className="h-3.5 w-3.5 animate-bounce" />
            <span>AŞAĞI KAYDIRIN</span>
          </button>
        </div>
      </div>
    </main>
  );
}

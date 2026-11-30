import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { PROJECTS } from '../data/mutoscopeData';
import ProjectScreenArtwork from './ProjectScreenArtwork';
import CircularBadge from './CircularBadge';

export default function MutoscopeStage({
  activeIndex,
  onChangeIndex,
  onOpenProject,
  onOpenContact,
}) {
  const wheelLockRef = useRef(false);
  const touchStartYRef = useRef(null);
  const [hoveredTick, setHoveredTick] = useState(null);
  const [direction, setDirection] = useState(1);

  const total = PROJECTS.length;
  const wrapIndex = (i) => ((i % total) + total) % total;

  const activeProject = PROJECTS[wrapIndex(activeIndex)];
  const prevProject = PROJECTS[wrapIndex(activeIndex - 1)];
  const nextProject = PROJECTS[wrapIndex(activeIndex + 1)];

  const stepDrum = (delta) => {
    if (wheelLockRef.current) return;
    wheelLockRef.current = true;
    setDirection(delta >= 0 ? 1 : -1);
    onChangeIndex(wrapIndex(activeIndex + delta));
    setTimeout(() => {
      wheelLockRef.current = false;
    }, 240);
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

  const handleTouchStart = (e) => {
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    if (touchStartYRef.current === null) return;
    const diff = touchStartYRef.current - e.changedTouches[0].clientY;
    if (Math.abs(diff) > 32) {
      stepDrum(diff > 0 ? 1 : -1);
    }
    touchStartYRef.current = null;
  };

  return (
    <main
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative z-10 flex h-screen w-full flex-col justify-between overflow-hidden px-5 pt-20 pb-6 select-none sm:px-8 sm:pt-24 sm:pb-7"
    >
      {/* Top Metadata Line */}
      <div className="relative z-20 text-center">
        <p className="font-mono-tech text-[10px] text-[var(--ink-muted)] sm:text-[11px]">
          {activeProject.industry} / {activeProject.services} / {activeProject.year}
        </p>
      </div>

      {/* Center 3D Mutoscope Drum + Side Rails */}
      <div className="relative flex flex-1 items-center justify-center">
        {/* Left Rotating Circular Badge (Desktop) */}
        <div className="absolute left-0 z-20 hidden lg:block">
          <CircularBadge onClick={onOpenContact} size={90} />
        </div>

        {/* 3D Perspective Stage with Directional Vertical Cylinder Animation */}
        <div className="relative flex h-[340px] w-full max-w-[680px] items-center justify-center [perspective:1400px] sm:h-[420px] lg:h-[460px] lg:max-w-[740px]">
          {/* Blurred Previous Card (Top Slot) */}
          <motion.div
            key={`prev-${prevProject.slug}`}
            onClick={() => stepDrum(-1)}
            initial={{ y: -230, scale: 0.78, rotateX: 26, opacity: 0.15 }}
            animate={{ y: -195, scale: 0.8, rotateX: 24, opacity: 0.28 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            style={{ filter: 'blur(2.5px)' }}
            className="absolute z-10 aspect-[16/10] w-[86%] max-w-[660px] cursor-pointer overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-2xl md:w-[78%] lg:max-w-[720px]"
          >
            <ProjectScreenArtwork project={prevProject} />
          </motion.div>

          {/* Blurred Next Card (Bottom Slot) */}
          <motion.div
            key={`next-${nextProject.slug}`}
            onClick={() => stepDrum(1)}
            initial={{ y: 230, scale: 0.78, rotateX: -26, opacity: 0.15 }}
            animate={{ y: 195, scale: 0.8, rotateX: -24, opacity: 0.28 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            style={{ filter: 'blur(2.5px)' }}
            className="absolute z-10 aspect-[16/10] w-[86%] max-w-[660px] cursor-pointer overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-2xl md:w-[78%] lg:max-w-[720px]"
          >
            <ProjectScreenArtwork project={nextProject} />
          </motion.div>

          {/* Active Center Card with Smooth Directional Enter/Exit */}
          <AnimatePresence mode="popLayout" custom={direction}>
            <motion.div
              key={activeProject.slug}
              custom={direction}
              variants={{
                enter: (dir) => ({
                  y: dir > 0 ? 190 : -190,
                  scale: 0.84,
                  rotateX: dir > 0 ? -22 : 22,
                  opacity: 0.3,
                }),
                center: {
                  y: 0,
                  scale: 1,
                  rotateX: 0,
                  opacity: 1,
                },
                exit: (dir) => ({
                  y: dir > 0 ? -190 : 190,
                  scale: 0.84,
                  rotateX: dir > 0 ? 22 : -22,
                  opacity: 0,
                }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ type: 'spring', stiffness: 280, damping: 26 }}
              onClick={() => onOpenProject(activeProject)}
              className="group absolute z-20 aspect-[16/10] w-[86%] max-w-[660px] cursor-pointer overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-[0_28px_80px_rgba(0,0,0,0.45)] hover:shadow-[0_32px_95px_rgba(0,0,0,0.6)] md:w-[68%] lg:max-w-[700px]"
            >
              <ProjectScreenArtwork project={activeProject} compact />

              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                <span className="font-mono-tech rounded-full bg-black/75 px-4 py-2 text-[10px] text-white backdrop-blur-md">
                  VAKAYI İNCELE ↗
                </span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Right Tick Indicator Rail (Desktop) */}
        <div className="absolute right-0 z-20 hidden flex-col items-end gap-3 md:flex">
          {PROJECTS.map((proj, idx) => {
            const isCurrent = idx === wrapIndex(activeIndex);
            return (
              <button
                key={proj.slug}
                type="button"
                aria-label={`${proj.title} projesini göster`}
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
                  {proj.title}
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

      {/* Bottom Massive Horizontal Title Band + Metadata Bar */}
      <div className="relative z-20 space-y-4">
        <div className="flex items-center justify-between gap-4 overflow-hidden">
          <button
            type="button"
            onClick={() => stepDrum(-1)}
            className="hidden cursor-pointer truncate text-2xl font-semibold tracking-tight text-[var(--ink-faint)] transition-colors hover:text-[var(--ink-muted)] sm:block sm:text-4xl lg:text-5xl"
          >
            {prevProject.title}
          </button>

          <button
            type="button"
            onClick={() => onOpenProject(activeProject)}
            className="mx-auto cursor-pointer truncate text-center text-3xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-5xl lg:text-6xl"
          >
            {activeProject.title}
          </button>

          <button
            type="button"
            onClick={() => stepDrum(1)}
            className="hidden cursor-pointer truncate text-2xl font-semibold tracking-tight text-[var(--ink-faint)] transition-colors hover:text-[var(--ink-muted)] sm:block sm:text-4xl lg:text-5xl"
          >
            {nextProject.title}
          </button>
        </div>

        {/* Bottom Info Strip */}
        <div className="flex flex-col items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5 sm:flex-row">
          <p className="font-mono-tech text-center text-[10px] text-[var(--ink-muted)] sm:text-left sm:text-[11px]">
            {activeProject.tagline}
          </p>

          <button
            type="button"
            onClick={() => stepDrum(1)}
            className="font-mono-tech flex cursor-pointer items-center gap-1.5 text-[10px] text-[var(--ink-primary)] sm:text-[11px]"
          >
            <ChevronDown className="h-3.5 w-3.5 animate-bounce" />
            <span className="hidden sm:inline">AŞAĞI KAYDIRARAK GEZİNİN</span>
            <span className="sm:hidden">
              KAYDIRIN · {String(wrapIndex(activeIndex) + 1).padStart(2, '0')} / 0{total}
            </span>
          </button>

          <p className="font-mono-tech hidden text-[10px] text-[var(--ink-muted)] lg:block lg:text-[11px]">
            BAĞIMSIZ WEB TASARIM STÜDYOSU · İSTANBUL
          </p>
        </div>
      </div>
    </main>
  );
}

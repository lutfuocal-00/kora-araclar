import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

function easeInOutSine(t) {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export default function SealModal({ open, onClose, themeConfig }) {
  const [drawTime, setDrawTime] = useState(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const horizon = themeConfig?.horizonColor || '#1153FA';
  const ink = themeConfig?.inkColor || '#F4F4F3';
  const isLight = Boolean(themeConfig?.isLight);

  useEffect(() => {
    if (!open) {
      setDrawTime(0);
      return;
    }

    let rafId;
    const start = performance.now();
    const totalDrawMs = 2400;

    const tick = (now) => {
      const elapsed = clamp01((now - start) / totalDrawMs);
      setDrawTime(elapsed);
      if (elapsed < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const p1 = easeInOutSine(clamp01(drawTime / 0.48));
  const dotScale = easeInOutSine(clamp01((drawTime - 0.36) / 0.10));
  const p2 = easeInOutSine(clamp01((drawTime - 0.40) / 0.34));
  const p3 = easeInOutSine(clamp01((drawTime - 0.62) / 0.38));
  const nameReady = drawTime >= 0.90;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Mühür ve İmza"
          className={`fixed inset-0 z-[150] flex items-center justify-center p-4 backdrop-blur-2xl ${
            isLight ? 'bg-white/45' : 'bg-black/65'
          }`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 280, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              borderColor: isLight ? 'rgba(18,18,18,0.12)' : 'rgba(255,255,255,0.18)',
              color: ink,
            }}
            className={`relative w-full max-w-lg overflow-hidden rounded-3xl border p-6 backdrop-blur-2xl sm:p-8 ${
              isLight
                ? 'bg-white/65 shadow-[0_25px_70px_rgba(0,0,0,0.14),inset_0_1px_0_rgba(255,255,255,0.9)]'
                : 'bg-[#11141C]/58 shadow-[0_25px_80px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.18)]'
            }`}
          >
            {/* Theme-reactive Ambient Top Glow */}
            <div
              aria-hidden="true"
              style={{ backgroundColor: horizon }}
              className="pointer-events-none absolute -top-24 left-1/2 h-48 w-80 -translate-x-1/2 rounded-full opacity-25 blur-3xl"
            />

            {/* Theme-reactive Animated Border Beam */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
            >
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <linearGradient id="koraBorderBeam" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={horizon} stopOpacity="0.95" />
                    <stop offset="50%" stopColor={ink} stopOpacity="0.65" />
                    <stop offset="100%" stopColor="transparent" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <motion.rect
                  x="1.5"
                  y="1.5"
                  width="calc(100% - 3px)"
                  height="calc(100% - 3px)"
                  rx="24"
                  ry="24"
                  fill="none"
                  stroke="url(#koraBorderBeam)"
                  strokeWidth="1.5"
                  strokeDasharray="140 500"
                  animate={{ strokeDashoffset: [0, -640] }}
                  transition={{ repeat: Infinity, duration: 7, ease: 'linear' }}
                />
              </svg>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Mührü kapat"
              className={`absolute top-5 right-5 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-colors ${
                isLight
                  ? 'border-black/10 bg-black/5 text-[#121212]/70 hover:bg-black/10 hover:text-[#121212]'
                  : 'border-white/15 bg-white/10 text-white/70 hover:bg-white/20 hover:text-white'
              }`}
            >
              <X className="h-4 w-4" />
            </button>

            {/* Exact Signature SVG from ezgi00.ai.studio (viewBox 0 0 600 320) */}
            <div title="İmza" className="relative z-10 mt-3 aspect-[600/320] w-full">
              <svg
                viewBox="0 0 600 320"
                fill="none"
                style={{
                  filter: `drop-shadow(0 0 14px ${horizon}99)`,
                }}
                className="h-full w-full"
              >
                <defs>
                  <linearGradient id="koraThemeSigGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor={horizon} />
                    <stop offset="50%" stopColor={ink} />
                    <stop offset="100%" stopColor={horizon} />
                  </linearGradient>
                </defs>

                {p1 > 0 && (
                  <path
                    d="M 245,68 C 240,52 222,46 208,58 C 192,72 182,120 175,170 C 168,215 158,255 140,275 C 120,298 85,295 68,268 C 52,238 56,202 76,192 C 98,182 148,190 200,195 C 255,200 305,202 345,203"
                    stroke="url(#koraThemeSigGradient)"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength="1"
                    strokeDasharray={`${p1} 1`}
                    strokeDashoffset="0"
                  />
                )}

                {dotScale > 0 && (
                  <circle
                    cx="175"
                    cy="108"
                    r={3.5 * dotScale}
                    fill="url(#koraThemeSigGradient)"
                  />
                )}

                {p2 > 0 && (
                  <path
                    d="M 142,226 C 178,216 235,206 325,203 L 535,208"
                    stroke="url(#koraThemeSigGradient)"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength="1"
                    strokeDasharray={`${p2} 1`}
                    strokeDashoffset="0"
                  />
                )}

                {p3 > 0 && (
                  <path
                    d="M 308,265 C 305,270 312,275 322,245 C 328,225 335,204 346,175 C 362,135 395,102 432,106 C 458,110 468,132 442,155 C 415,178 365,198 332,204 C 375,203 450,205 535,208"
                    stroke="url(#koraThemeSigGradient)"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength="1"
                    strokeDasharray={`${p3} 1`}
                    strokeDashoffset="0"
                  />
                )}
              </svg>
            </div>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: nameReady ? 0.85 : 0, y: nameReady ? 0 : 6 }}
              transition={{ duration: 0.4 }}
              className="font-mono-tech relative z-10 mt-2 text-center text-[11px] tracking-[0.18em] uppercase"
            >
              Kora Studio (Lütfü)
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

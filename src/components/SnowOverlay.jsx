import { useEffect, useRef, useState } from 'react';

const SNOWMAN_LINES = [
  'Mutlu Yıllar! ❄️',
  'Kartların üstündeki karları dökebilirsin! 👆',
  'Brrr, hava buz gibi! 🧣',
  'Hoş geldin yeni yıl! ✨',
  'Bana dokundun, gıdıklandım! ⛄',
];

const SEGMENTS = 20;

function createInitialHeights() {
  return new Float32Array(SEGMENTS);
}

export default function SnowOverlay({ isLight = false, showSnow = true, showSnowman = false }) {
  const canvasRef = useRef(null);
  const snowmanBtnRef = useRef(null);
  const burstRef = useRef(null);
  const timerRef = useRef(null);

  const [tapCount, setTapCount] = useState(0);
  const [reacting, setReacting] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [bubbleText, setBubbleText] = useState('');

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let animId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, width < 640 ? 1.25 : 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const count = showSnow ? (width < 640 ? 44 : 78) : 0;
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2.2 + 1.1,
      vy: Math.random() * 0.75 + 0.45,
      swayAmp: Math.random() * 0.45 + 0.15,
      swayFreq: Math.random() * 0.018 + 0.008,
      phase: Math.random() * Math.PI * 2,
      alpha: Math.random() * 0.48 + 0.3,
    }));

    const spillFlakes = [];
    const cardCaps = new Map();

    const spawnSpill = (x, y, vxBase = 0, amount = 2, burst = false) => {
      if (spillFlakes.length > 260) return;
      for (let i = 0; i < amount; i += 1) {
        const angle = burst ? Math.random() * Math.PI * 2 : Math.PI * (0.25 + Math.random() * 0.5);
        const speed = burst ? 1.5 + Math.random() * 3.8 : 0.6 + Math.random() * 1.8;
        spillFlakes.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 6,
          vx: (burst ? Math.cos(angle) * speed : vxBase * 0.25 + (Math.random() - 0.5) * 2.2),
          vy: burst ? Math.sin(angle) * speed - 1.5 : 0.4 + Math.random() * 1.6,
          r: Math.random() * 2.6 + 1.5,
          alpha: 0.75 + Math.random() * 0.25,
          life: 1,
        });
      }
    };

    burstRef.current = (x, y) => {
      spawnSpill(x, y, 0, 26, true);
    };

    const disturbAtPoint = (px, py, pvx = 0, radius = 42, intensity = 1) => {
      for (const [el, cap] of cardCaps.entries()) {
        if (!el.isConnected || !cap.rect) continue;
        const r = cap.rect;
        if (px < r.left - 12 || px > r.right + 12) continue;
        if (py < r.top - 22 || py > r.top + 38) continue;

        const padX = Math.min(20, r.width * 0.08);
        const span = Math.max(1, r.width - padX * 2);
        const heights = cap.heights;

        for (let i = 0; i < SEGMENTS; i += 1) {
          const segX = r.left + padX + (i / (SEGMENTS - 1)) * span;
          const dist = Math.abs(segX - px);
          if (dist < radius && heights[i] > 1.2) {
            const drop = Math.min(heights[i] - 0.8, (1 - dist / radius) * 3.8 * intensity);
            if (drop > 0.25) {
              heights[i] -= drop;
              if (Math.random() < 0.55 * intensity) {
                spawnSpill(segX, r.top + 2, pvx, 2, false);
              }
            }
          }
        }
      }
    };

    const shakeVisibleCards = (strength = 1) => {
      for (const [el, cap] of cardCaps.entries()) {
        if (!el.isConnected || !cap.rect) continue;
        const r = cap.rect;
        if (r.bottom < 0 || r.top > height) continue;
        const padX = Math.min(20, r.width * 0.08);
        const span = Math.max(1, r.width - padX * 2);
        const heights = cap.heights;

        for (let i = 0; i < SEGMENTS; i += 1) {
          if (heights[i] > 2.2 && Math.random() < 0.22 * strength) {
            const drop = Math.min(heights[i] - 1.2, 1.4 + Math.random() * 2.2);
            heights[i] -= drop;
            const segX = r.left + padX + (i / (SEGMENTS - 1)) * span;
            spawnSpill(segX, r.top + 2, (Math.random() - 0.5) * 2.5, 1, false);
          }
        }
      }
    };

    let lastPx = -999;
    let lastPy = -999;
    const onPointerMove = (e) => {
      const px = e.clientX;
      const py = e.clientY;
      const pvx = lastPx === -999 ? 0 : Math.max(-14, Math.min(14, px - lastPx));
      lastPx = px;
      lastPy = py;
      disturbAtPoint(px, py, pvx, 46, 1);
    };

    let lastTouchX = -999;
    let lastTouchY = -999;
    const onTouchMove = (e) => {
      const t = e.touches?.[0];
      if (!t) return;
      const tx = t.clientX;
      const ty = t.clientY;
      const tvx = lastTouchX === -999 ? 0 : Math.max(-16, Math.min(16, tx - lastTouchX));
      const tvy = lastTouchY === -999 ? 0 : Math.abs(ty - lastTouchY);
      lastTouchX = tx;
      lastTouchY = ty;

      // Mobile: touching near card top or swiping anywhere shakes off card snow
      disturbAtPoint(tx, ty, tvx, 58, 1.2);
      if (Math.abs(tvx) + tvy > 10) {
        shakeVisibleCards(0.8);
      }
    };

    const onTouchEnd = () => {
      lastTouchX = -999;
      lastTouchY = -999;
    };

    let lastScrollY = window.scrollY;
    const onScroll = () => {
      const dy = Math.abs(window.scrollY - lastScrollY);
      lastScrollY = window.scrollY;
      if (dy > 8) {
        shakeVisibleCards(Math.min(1.5, dy / 22));
      }
    };

    const onWheel = (e) => {
      if (Math.abs(e.deltaY) > 12) {
        shakeVisibleCards(0.75);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });

    let tick = 0;
    const render = () => {
      if (document.visibilityState === 'visible') {
        tick += 1;
        ctx.clearRect(0, 0, width, height);

        // Sync tracked cards (only when snow is enabled)
        if (showSnow) {
          const domCards = document.querySelectorAll('[data-snow-card]');
          const activeSet = new Set(domCards);
          for (const el of cardCaps.keys()) {
            if (!activeSet.has(el)) cardCaps.delete(el);
          }
          for (const el of domCards) {
            const rect = el.getBoundingClientRect();
            const cs = window.getComputedStyle(el);
            const opacity = parseFloat(cs.opacity || '1');
            const tf = cs.transform;
            const isIdentity = !tf || tf === 'none' || tf === 'matrix(1, 0, 0, 1, 0, 0)';
            const isAnimatingDrum = el.dataset.snowCard === 'drum' && !isIdentity;
            const isUnderHeader = el.dataset.snowCard === 'grid' && rect.top < 68;

            if (
              opacity < 0.88 ||
              isAnimatingDrum ||
              isUnderHeader ||
              rect.width < 40 ||
              rect.height < 40 ||
              rect.bottom < -20 ||
              rect.top > height + 20
            ) {
              const existing = cardCaps.get(el);
              if (existing) {
                if (isAnimatingDrum && existing.rect && !existing.spilledOnMove) {
                  existing.spilledOnMove = true;
                  const padX = Math.min(20, existing.rect.width * 0.08);
                  const span = Math.max(1, existing.rect.width - padX * 2);
                  for (let i = 0; i < SEGMENTS; i += 2) {
                    if (existing.heights[i] > 2) {
                      const sx = existing.rect.left + padX + (i / (SEGMENTS - 1)) * span;
                      spawnSpill(sx, existing.rect.top + 4, 0, 1, false);
                      existing.heights[i] = 1.2;
                    }
                  }
                }
                existing.rect = null;
              }
              continue;
            }
            let cap = cardCaps.get(el);
            if (!cap) {
              cap = { heights: createInitialHeights(), rect, spilledOnMove: false };
              cardCaps.set(el, cap);
            } else {
              cap.rect = rect;
              cap.spilledOnMove = false;
            }
          }
        } else if (cardCaps.size > 0) {
          cardCaps.clear();
        }

        const rgb = isLight ? '120, 145, 180' : '240, 246, 255';

        // 1. Background snowflakes + accumulation onto card tops
        for (const f of flakes) {
          f.y += f.vy;
          f.x += Math.sin(tick * f.swayFreq + f.phase) * f.swayAmp;

          let landed = false;
          for (const cap of cardCaps.values()) {
            const r = cap.rect;
            if (!r) continue;
            if (f.y >= r.top - 2 && f.y <= r.top + 6 && f.x >= r.left + 14 && f.x <= r.right - 14) {
              const padX = Math.min(20, r.width * 0.08);
              const span = Math.max(1, r.width - padX * 2);
              const idx = Math.max(0, Math.min(SEGMENTS - 1, Math.round(((f.x - (r.left + padX)) / span) * (SEGMENTS - 1))));
              const edgeTaper = Math.sin((idx / (SEGMENTS - 1)) * Math.PI);
              const maxH = 11 * (0.4 + 0.6 * edgeTaper);
              if (cap.heights[idx] < maxH) {
                cap.heights[idx] = Math.min(maxH, cap.heights[idx] + 0.55);
              }
              if (idx > 0 && cap.heights[idx - 1] < maxH) {
                cap.heights[idx - 1] = Math.min(maxH, cap.heights[idx - 1] + 0.22);
              }
              if (idx < SEGMENTS - 1 && cap.heights[idx + 1] < maxH) {
                cap.heights[idx + 1] = Math.min(maxH, cap.heights[idx + 1] + 0.22);
              }
              landed = true;
              break;
            }
          }

          if (landed || f.y > height + 6) {
            f.y = -6;
            f.x = Math.random() * width;
          }
          if (f.x > width + 6) f.x = -6;
          if (f.x < -6) f.x = width + 6;

          ctx.fillStyle = `rgba(${rgb}, ${f.alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // 2. Render & slowly regrow card snow caps
        for (const cap of cardCaps.values()) {
          const r = cap.rect;
          if (!r) continue;

          const padX = Math.min(20, r.width * 0.08);
          const span = Math.max(1, r.width - padX * 2);
          const heights = cap.heights;

          // Very gentle natural accumulation + skip drawing until snow is visible
          let maxCap = 0;
          for (let i = 0; i < SEGMENTS; i += 1) {
            const edgeTaper = Math.sin((i / (SEGMENTS - 1)) * Math.PI);
            const target = 6.5 * (0.4 + 0.6 * edgeTaper);
            if (heights[i] < target) {
              heights[i] += 0.004;
            }
            if (heights[i] > maxCap) maxCap = heights[i];
          }
          if (maxCap < 0.6) continue;

          ctx.save();
          ctx.beginPath();
          const startX = r.left + padX;
          const baseY = r.top + 1;
          ctx.moveTo(startX, baseY + 1);

          for (let i = 0; i < SEGMENTS; i += 1) {
            const x = startX + (i / (SEGMENTS - 1)) * span;
            const y = baseY - heights[i];
            if (i === 0) {
              ctx.lineTo(x, y);
            } else {
              const prevX = startX + ((i - 1) / (SEGMENTS - 1)) * span;
              const prevY = baseY - heights[i - 1];
              const midX = (prevX + x) * 0.5;
              const midY = (prevY + y) * 0.5;
              ctx.quadraticCurveTo(prevX, prevY, midX, midY);
            }
          }

          ctx.lineTo(r.right - padX, baseY + 1);
          ctx.quadraticCurveTo(r.left + r.width * 0.5, baseY + 4.5, startX, baseY + 1);
          ctx.closePath();

          ctx.fillStyle = isLight ? 'rgba(232, 242, 255, 0.94)' : 'rgba(248, 251, 255, 0.92)';
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = isLight ? 'rgba(130, 160, 200, 0.45)' : 'rgba(255, 255, 255, 0.55)';
          ctx.stroke();
          ctx.restore();
        }

        // 3. Spilled snow clumps with gravity
        for (let i = spillFlakes.length - 1; i >= 0; i -= 1) {
          const s = spillFlakes[i];
          s.vy += 0.13;
          s.vx *= 0.985;
          s.x += s.vx;
          s.y += s.vy;
          s.life -= 0.016;

          if (s.life <= 0 || s.y > height + 12) {
            spillFlakes.splice(i, 1);
            continue;
          }

          ctx.fillStyle = isLight
            ? `rgba(180, 205, 235, ${(s.alpha * s.life).toFixed(2)})`
            : `rgba(255, 255, 255, ${(s.alpha * s.life).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', onWheel);
      burstRef.current = null;
    };
  }, [isLight, showSnow]);

  const handleSnowmanTap = () => {
    const nextCount = tapCount + 1;
    setTapCount(nextCount);
    setReacting(true);
    if (nextCount % 5 === 0) {
      setSpinning(true);
    }

    const line = SNOWMAN_LINES[(nextCount - 1) % SNOWMAN_LINES.length];
    setBubbleText(line);

    const btn = snowmanBtnRef.current;
    if (btn && burstRef.current) {
      const rect = btn.getBoundingClientRect();
      burstRef.current(rect.left + rect.width * 0.5, rect.top + rect.height * 0.42);
    }

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setReacting(false);
      setSpinning(false);
      setBubbleText('');
    }, 2400);
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[35] h-full w-full"
      />

      {/* Interactive New Year Snowman */}
      {showSnowman && (
      <div className="pointer-events-none fixed right-3 bottom-24 z-40 flex flex-col items-end sm:right-5 sm:bottom-5">
        {bubbleText && (
          <div
            className={`mb-2 max-w-[190px] rounded-2xl border px-3 py-1.5 text-center text-[11px] font-medium shadow-lg backdrop-blur-md transition-all duration-200 ${
              isLight
                ? 'border-sky-300/60 bg-white/90 text-slate-800'
                : 'border-white/20 bg-slate-900/85 text-white'
            }`}
          >
            {bubbleText}
          </div>
        )}

        <button
          ref={snowmanBtnRef}
          type="button"
          onClick={handleSnowmanTap}
          aria-label="Kardan adama dokun"
          title="Kardan adama dokun!"
          className={`pointer-events-auto relative flex h-16 w-16 cursor-pointer items-center justify-center rounded-full transition-transform duration-300 select-none focus:outline-none sm:h-[74px] sm:w-[74px] ${
            spinning
              ? 'rotate-[360deg] scale-110'
              : reacting
                ? '-translate-y-3 scale-110'
                : 'hover:scale-105 active:scale-95'
          }`}
        >
          <svg viewBox="0 0 80 88" className="h-full w-full drop-shadow-[0_6px_12px_rgba(0,0,0,0.32)]">
            {/* Stick arms */}
            <path
              d={reacting ? 'M22 46 L7 30 M58 46 L73 30' : 'M22 48 L8 39 M58 48 L72 39'}
              stroke="#7c4a2d"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
            {/* Bottom body */}
            <circle cx="40" cy="64" r="18" fill="#f8fbff" stroke="#cbdcf0" strokeWidth="1.5" />
            {/* Buttons */}
            <circle cx="40" cy="59" r="1.9" fill="#1e293b" />
            <circle cx="40" cy="66" r="1.9" fill="#1e293b" />
            <circle cx="40" cy="73" r="1.9" fill="#1e293b" />

            {/* Middle body */}
            <circle cx="40" cy="43" r="13.5" fill="#f8fbff" stroke="#cbdcf0" strokeWidth="1.5" />

            {/* Red & emerald scarf */}
            <rect x="27" y="34" width="26" height="5.5" rx="2.7" fill="#ef4444" />
            <path d="M45 38 L52 50 L46 52 L41 39 Z" fill="#dc2626" />
            <rect x="33" y="34" width="5" height="5.5" fill="#10b981" />

            {/* Head */}
            <circle cx="40" cy="24" r="10.5" fill="#ffffff" stroke="#cbdcf0" strokeWidth="1.5" />
            {/* Rosy cheeks */}
            <circle cx="34.5" cy="25.5" r="1.8" fill="#fda4af" opacity="0.8" />
            <circle cx="45.5" cy="25.5" r="1.8" fill="#fda4af" opacity="0.8" />
            {/* Eyes */}
            <circle cx="36.5" cy="22" r="1.4" fill="#0f172a" />
            <circle cx="43.5" cy="22" r="1.4" fill="#0f172a" />
            {/* Carrot nose */}
            <polygon points="40,23.5 47,25.2 40,26.8" fill="#f97316" />
            {/* Smile */}
            <path
              d="M36.5 28.5 Q40 31.2 43.5 28.5"
              stroke="#0f172a"
              strokeWidth="1.3"
              strokeLinecap="round"
              fill="none"
            />

            {/* Top Hat */}
            <rect x="27" y="13.5" width="26" height="3.2" rx="1.6" fill="#1e293b" />
            <rect x="31" y="4" width="18" height="10" rx="2" fill="#0f172a" />
            <rect x="31" y="11" width="18" height="2.4" fill="#ef4444" />
          </svg>
        </button>
      </div>
      )}
    </>
  );
}

import { useEffect, useRef } from 'react';

export default function SnowOverlay({ isLight = false }) {
  const canvasRef = useRef(null);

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

    const count = width < 640 ? 42 : 74;
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2.2 + 1.1,
      vy: Math.random() * 0.75 + 0.45,
      swayAmp: Math.random() * 0.45 + 0.15,
      swayFreq: Math.random() * 0.018 + 0.008,
      phase: Math.random() * Math.PI * 2,
      alpha: Math.random() * 0.48 + 0.28,
    }));

    let tick = 0;
    const render = () => {
      if (document.visibilityState === 'visible') {
        tick += 1;
        ctx.clearRect(0, 0, width, height);
        const rgb = isLight ? '120, 140, 170' : '240, 246, 255';

        for (const f of flakes) {
          f.y += f.vy;
          f.x += Math.sin(tick * f.swayFreq + f.phase) * f.swayAmp;

          if (f.y > height + 6) {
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
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [isLight]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 h-full w-full"
    />
  );
}

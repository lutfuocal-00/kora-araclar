import { useEffect, useRef } from 'react';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean,
    16
  );
  if (Number.isNaN(num)) return { r: 17, g: 83, b: 250 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function createFibonacciSphere(numPoints) {
  const pts = [];
  const goldenRatio = (1 + Math.sqrt(5)) / 2;
  for (let i = 0; i < numPoints; i++) {
    const theta = (2 * Math.PI * i) / goldenRatio;
    const phi = Math.acos(1 - (2 * (i + 0.5)) / numPoints);
    pts.push({
      x: Math.sin(phi) * Math.cos(theta),
      y: Math.cos(phi),
      z: Math.sin(phi) * Math.sin(theta),
      ox: 0,
      oy: 0,
      vx: 0,
      vy: 0,
    });
  }
  return pts;
}

export default function AtmosBackground({ themeConfig, transitionDir = 1, ecoMode = false }) {
  const canvasRef = useRef(null);
  const horizonLayerRef = useRef(null);
  const ambientLayerRef = useRef(null);
  const bloomLayerRef = useRef(null);
  const { bgColor, horizonColor, glowIntensity, isLight } = themeConfig;

  const fromRgbRef = useRef({ ...hexToRgb(horizonColor) });
  const toRgbRef = useRef({ ...hexToRgb(horizonColor) });
  const wipeProgressRef = useRef(1);
  const wipeDirRef = useRef(transitionDir);
  const spinVelRef = useRef(0);
  const prevHorizonRef = useRef(horizonColor);
  const bgColorRef = useRef(bgColor);
  const glowRef = useRef(glowIntensity);
  const isLightRef = useRef(isLight);

  useEffect(() => {
    wipeDirRef.current = transitionDir >= 0 ? 1 : -1;
  }, [transitionDir]);

  useEffect(() => {
    if (prevHorizonRef.current !== horizonColor) {
      // Snapshot current visible mid-color as the outgoing color
      const p = wipeProgressRef.current;
      const eased = 1 - Math.pow(1 - p, 3);
      const fr = fromRgbRef.current;
      const to = toRgbRef.current;
      fromRgbRef.current = {
        r: fr.r + (to.r - fr.r) * eased,
        g: fr.g + (to.g - fr.g) * eased,
        b: fr.b + (to.b - fr.b) * eased,
      };
      toRgbRef.current = hexToRgb(horizonColor);
      wipeProgressRef.current = 0;
      spinVelRef.current = (wipeDirRef.current >= 0 ? 1 : -1) * 0.042;
      prevHorizonRef.current = horizonColor;
    }
  }, [horizonColor]);

  useEffect(() => {
    bgColorRef.current = bgColor;
    glowRef.current = glowIntensity;
    isLightRef.current = isLight;
  }, [bgColor, glowIntensity, isLight]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ecoMode) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (horizonLayerRef.current) horizonLayerRef.current.style.opacity = '0';
      if (bloomLayerRef.current) bloomLayerRef.current.style.opacity = '0';
      if (ambientLayerRef.current) ambientLayerRef.current.style.background = bgColorRef.current;
      return;
    }
    if (bloomLayerRef.current) bloomLayerRef.current.style.opacity = '1';
    let animId;
    let width = 0;
    let height = 0;

    const mouse = { x: -9999, y: -9999, active: false };

    const stars = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.85,
      r: Math.random() * 1.3 + 0.4,
      alpha: Math.random() * 0.55 + 0.2,
      phase: Math.random() * Math.PI * 2,
    }));

    const leftSphere = createFibonacciSphere(260);
    const rightSphere = createFibonacciSphere(260);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const maxDpr = width < 640 ? 1.25 : 1.75;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    const onMouseLeave = () => {
      mouse.active = false;
      mouse.x = -9999;
      mouse.y = -9999;
    };

    const onTouchMove = (e) => {
      if (e.touches && e.touches[0]) {
        mouse.x = e.touches[0].clientX;
        mouse.y = e.touches[0].clientY;
        mouse.active = true;
      }
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mouseleave', onMouseLeave);
    window.addEventListener('touchstart', onTouchMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onMouseLeave);

    let angle = 0;

    const drawInteractiveSphere = (points, cx, cy, radius, rotAngle, particleColor) => {
      const cosA = Math.cos(rotAngle);
      const sinA = Math.sin(rotAngle);
      const repelRadius = Math.max(95, radius * 0.85);

      for (const p of points) {
        const rx = p.x * cosA - p.z * sinA;
        const rz = p.x * sinA + p.z * cosA;
        if (rz < -0.2) continue;

        const baseX = cx + rx * radius;
        const baseY = cy + p.y * radius;

        // Current displaced screen coordinates
        const curX = baseX + p.ox;
        const curY = baseY + p.oy;

        // Repulsion from mouse cursor
        if (mouse.active) {
          const dx = curX - mouse.x;
          const dy = curY - mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist < repelRadius && dist > 0.01) {
            const force = ((repelRadius - dist) / repelRadius) * 9.5;
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        }

        // Spring return back to sphere formation + damping
        p.vx += -p.ox * 0.08;
        p.vy += -p.oy * 0.08;
        p.vx *= 0.82;
        p.vy *= 0.82;
        p.ox += p.vx;
        p.oy += p.vy;

        const px = baseX + p.ox;
        const py = baseY + p.oy;
        const disp = Math.hypot(p.ox, p.oy);
        const depth = (rz + 1) / 2;
        const boost = Math.min(0.55, disp * 0.012);
        const alpha = Math.min(0.95, (0.14 + depth * 0.42 + boost) * (isLight ? 0.65 : 1));
        const dotSize = 1.0 + depth * 1.15 + Math.min(1.2, disp * 0.02);

        ctx.fillStyle = `rgba(${particleColor}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, dotSize, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Directional vertical color wipe + radial aurora ripple on tool change
      if (wipeProgressRef.current < 1) {
        wipeProgressRef.current = Math.min(1, wipeProgressRef.current + 0.022);
      }
      const p = wipeProgressRef.current;
      const eased = 1 - Math.pow(1 - p, 3);
      const pulse = p < 1 ? Math.sin(p * Math.PI) : 0;
      const fr = fromRgbRef.current;
      const to = toRgbRef.current;
      const dir = wipeDirRef.current;

      const mixChannel = (a, b, w) => Math.round(a + (b - a) * w);
      const rgbAt = (w) => ({
        r: mixChannel(fr.r, to.r, w),
        g: mixChannel(fr.g, to.g, w),
        b: mixChannel(fr.b, to.b, w),
      });

      // Top & bottom color weights create a soft feathered wipe in scroll direction
      const wTop = dir > 0 ? Math.min(1, eased * 1.45) : Math.max(0, (eased - 0.30) / 0.70);
      const wBot = dir > 0 ? Math.max(0, (eased - 0.30) / 0.70) : Math.min(1, eased * 1.45);
      const topC = rgbAt(wTop);
      const midC = rgbAt(eased);
      const botC = rgbAt(wBot);

      const lightMode = isLightRef.current;
      const intensity = glowRef.current / 100;
      const baseBg = bgColorRef.current;
      const particleColor = lightMode
        ? '18, 18, 18'
        : `${Math.min(255, midC.r + 90)}, ${Math.min(255, midC.g + 90)}, ${Math.min(255, midC.b + 90)}`;

      if (horizonLayerRef.current) {
        horizonLayerRef.current.style.opacity = String(intensity);
        horizonLayerRef.current.style.background = `linear-gradient(180deg, rgba(${topC.r}, ${topC.g}, ${topC.b}, 0) 0%, rgba(${topC.r}, ${topC.g}, ${topC.b}, 0.28) 28%, rgba(${midC.r}, ${midC.g}, ${midC.b}, 0.62) 52%, rgba(${Math.min(255, botC.r + 45)}, ${Math.min(255, botC.g + 45)}, ${Math.min(255, botC.b + 45)}, 0.88) 76%, rgba(${Math.min(255, botC.r + 90)}, ${Math.min(255, botC.g + 90)}, ${Math.min(255, botC.b + 90)}, 1) 100%)`;
      }
      if (ambientLayerRef.current) {
        ambientLayerRef.current.style.background = `linear-gradient(180deg, ${baseBg} 28%, rgba(${topC.r}, ${topC.g}, ${topC.b}, 0.16) 62%, rgba(${botC.r}, ${botC.g}, ${botC.b}, 0.24) 100%)`;
      }
      if (bloomLayerRef.current) {
        const aTop = (lightMode ? 0.12 : 0.2) + pulse * 0.08;
        const aBot = (lightMode ? 0.14 : 0.24) + pulse * 0.08;
        const rippleSize = Math.round(20 + eased * 75);
        const rippleAlpha = (pulse * (lightMode ? 0.14 : 0.26)).toFixed(3);
        bloomLayerRef.current.style.background = `radial-gradient(circle at 50% 48%, rgba(${to.r}, ${to.g}, ${to.b}, ${rippleAlpha}) 0%, transparent ${rippleSize}%), radial-gradient(ellipse 80% 55% at 50% 35%, rgba(${topC.r}, ${topC.g}, ${topC.b}, ${aTop.toFixed(3)}) 0%, transparent 70%), radial-gradient(ellipse 80% 55% at 50% 70%, rgba(${botC.r}, ${botC.g}, ${botC.b}, ${aBot.toFixed(3)}) 0%, transparent 70%)`;
      }

      if (Math.abs(spinVelRef.current) > 0.0002) {
        spinVelRef.current *= 0.94;
      } else {
        spinVelRef.current = 0;
      }
      angle += 0.0028 + spinVelRef.current;

      // Twinkling starfield
      for (const s of stars) {
        const twinkle = 0.65 + 0.35 * Math.sin(angle * 8 + s.phase);
        ctx.fillStyle = `rgba(${particleColor}, ${(
          s.alpha *
          twinkle *
          (lightMode ? 0.35 : 0.75)
        ).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Left & Right side-margin interactive 3D dotted spheres (desktop only to keep mobile smooth)
      if (width >= 1024) {
        const sphereRadius = Math.min(width * 0.115, 150) * (1 + pulse * 0.08);
        const cy = height * 0.5;

        drawInteractiveSphere(leftSphere, width * 0.11, cy, sphereRadius, angle, particleColor);
        drawInteractiveSphere(rightSphere, width * 0.87, cy, sphereRadius, -angle * 0.9, particleColor);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseleave', onMouseLeave);
      window.removeEventListener('touchstart', onTouchMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onMouseLeave);
    };
  }, [ecoMode]);

  const { r, g, b } = hexToRgb(horizonColor);
  const intensity = glowIntensity / 100;

  return (
    <div
      aria-hidden="true"
      style={{ backgroundColor: bgColor }}
      className="pointer-events-none fixed inset-0 z-0 min-h-[100lvh] overflow-hidden transition-colors duration-500"
    >
      <div
        ref={bloomLayerRef}
        style={{
          background: `radial-gradient(circle at 50% 48%, rgba(${r}, ${g}, ${b}, ${isLight ? 0.14 : 0.22}) 0%, transparent 64%)`,
        }}
        className="absolute inset-0"
      />
      <div
        ref={horizonLayerRef}
        style={{
          opacity: intensity,
          background: `linear-gradient(180deg, rgba(${r}, ${g}, ${b}, 0) 0%, rgba(${r}, ${g}, ${b}, 0.30) 28%, rgba(${r}, ${g}, ${b}, 0.64) 52%, rgba(${Math.min(255, r + 45)}, ${Math.min(255, g + 45)}, ${Math.min(255, b + 45)}, 0.88) 76%, rgba(${Math.min(255, r + 90)}, ${Math.min(255, g + 90)}, ${Math.min(255, b + 90)}, 1) 100%)`,
        }}
        className="absolute -right-[120px] -bottom-[210px] -left-[120px] h-[540px] sm:h-[640px]"
      />
      <div
        ref={ambientLayerRef}
        style={{
          background: `linear-gradient(180deg, ${bgColor} 36%, rgba(${r}, ${g}, ${b}, 0.24) 100%)`,
          filter: 'blur(90px)',
        }}
        className="absolute -top-[90px] left-[12%] h-[78vh] w-[76%] rounded-[1000px]"
      />
      <canvas
        ref={canvasRef}
        style={{
          maskImage: 'linear-gradient(180deg, #000 0%, #000 72%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(180deg, #000 0%, #000 72%, transparent 100%)',
        }}
        className="absolute inset-0 h-full w-full"
      />
    </div>
  );
}

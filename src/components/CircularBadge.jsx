import { ArrowUpRight } from 'lucide-react';

export default function CircularBadge({ onClick, size = 86 }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Proje Başlat"
      style={{ width: size, height: size }}
      className="group relative flex cursor-pointer items-center justify-center rounded-full text-[var(--ink-primary)] transition-transform duration-300 hover:scale-105 active:scale-95"
    >
      <svg
        viewBox="0 0 100 100"
        className="animate-slow-spin h-full w-full overflow-visible"
      >
        <defs>
          <path
            id="koraBadgeCircle"
            d="M 50, 50 m -38, 0 a 38,38 0 1,1 76,0 a 38,38 0 1,1 -76,0"
          />
        </defs>
        <text className="fill-current font-mono text-[9.5px] font-medium tracking-[0.22em] uppercase">
          <textPath href="#koraBadgeCircle" startOffset="0%">
            PROJE BAŞLAT · PROJE BAŞLAT ·
          </textPath>
        </text>
      </svg>

      <span className="absolute flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)] transition-colors group-hover:bg-[var(--ink-primary)] group-hover:text-[var(--bg-primary)]">
        <ArrowUpRight className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}

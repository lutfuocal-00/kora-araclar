import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import ProjectScreenArtwork from './ProjectScreenArtwork';

export default function CaseStudyView({ project, onBack }) {
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const railRef = useRef(null);

  const scrollToScreen = (idx) => {
    setActiveTabIdx(idx);
    if (railRef.current) {
      const child = railRef.current.children[idx];
      if (child) {
        child.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    }
  };

  // Convert vertical mouse wheel into smooth horizontal scrolling across columns
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    const onWheel = (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        rail.scrollLeft += e.deltaY * 1.35;
      }
    };

    const onScroll = () => {
      const children = Array.from(rail.children);
      if (!children.length) return;
      const center = rail.scrollLeft + rail.clientWidth / 2;
      let closestIdx = 0;
      let closestDist = Infinity;
      children.forEach((child, idx) => {
        const childCenter = child.offsetLeft + child.clientWidth / 2;
        const dist = Math.abs(center - childCenter);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = idx;
        }
      });
      setActiveTabIdx(closestIdx);
    };

    rail.addEventListener('wheel', onWheel, { passive: false });
    rail.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      rail.removeEventListener('wheel', onWheel);
      rail.removeEventListener('scroll', onScroll);
    };
  }, [project.slug]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="relative z-10 flex min-h-screen flex-col justify-between overflow-hidden pt-20 pb-6 sm:pt-24"
    >
      {/* Top Bar with Back Button */}
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-5 sm:px-8">
        <button
          type="button"
          onClick={onBack}
          className="font-mono-tech flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 px-4 py-1.5 text-[11px] text-[var(--ink-primary)] backdrop-blur-md transition-colors hover:bg-[var(--ink-primary)] hover:text-[var(--bg-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          GERİ DÖN
        </button>

        <div className="font-mono-tech flex items-center gap-4 text-[10px] text-[var(--ink-muted)] sm:text-[11px]">
          <span className="hidden sm:inline">TEKERLEK İLE YANA KAYDIRIN ↔</span>
          <span className="flex items-center gap-2">
            <span
              style={{ backgroundColor: 'var(--horizon-color, #1153FA)' }}
              className="h-2 w-2 rounded-full shadow-[0_0_8px_var(--horizon-color,#1153FA)]"
            />
            SİSTEM DURUMU: ÇEVRİMİÇİ
          </span>
        </div>
      </div>

      {/* Horizontal Screen Gallery */}
      <div
        ref={railRef}
        className="hide-scrollbar my-5 flex gap-6 overflow-x-auto px-5 py-4 sm:px-12"
      >
        {project.screenTabs.map((tab, idx) => (
          <div
            key={tab}
            onClick={() => scrollToScreen(idx)}
            className={`aspect-[16/10] w-[86vw] max-w-[820px] shrink-0 cursor-pointer overflow-hidden rounded-2xl border shadow-[0_24px_70px_rgba(0,0,0,0.4)] transition-all duration-300 ${
              activeTabIdx === idx
                ? 'border-[var(--ink-primary)]/35 opacity-100'
                : 'border-[var(--border-subtle)] opacity-60 hover:opacity-90'
            }`}
          >
            <ProjectScreenArtwork project={project} tabIndex={idx} />
          </div>
        ))}
      </div>

      {/* Bottom Floating Metadata Card + Screen Tabs */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-col justify-between gap-5 px-5 sm:px-8 lg:flex-row lg:items-end">
        <div className="max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 p-5 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
              {project.title}
            </h1>
            <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
              {project.industry} · {project.year}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
            {project.summary}
          </p>

          <div className="mt-4 grid grid-cols-3 gap-4 border-t border-[var(--border-subtle)] pt-3 text-xs">
            <div>
              <span className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                MÜŞTERİ
              </span>
              <span className="text-[var(--ink-primary)]">{project.client}</span>
            </div>
            <div>
              <span className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                SÜRE
              </span>
              <span className="text-[var(--ink-primary)]">{project.timeline}</span>
            </div>
            <div>
              <span className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                KONUM
              </span>
              <span className="text-[var(--ink-primary)]">{project.location}</span>
            </div>
          </div>
        </div>

        {/* Bottom Screen Tab Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/80 p-1.5 backdrop-blur-xl">
          {project.screenTabs.map((tab, idx) => (
            <button
              key={tab}
              type="button"
              onClick={() => scrollToScreen(idx)}
              className={`font-mono-tech cursor-pointer rounded-full px-3.5 py-1.5 text-[10px] transition-colors ${
                activeTabIdx === idx
                  ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

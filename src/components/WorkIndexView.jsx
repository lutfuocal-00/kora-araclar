import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { PROJECTS } from '../data/mutoscopeData';
import ProjectScreenArtwork from './ProjectScreenArtwork';
import { MutoscopeFooter } from './AboutContactViews';

export default function WorkIndexView({ onOpenProject, onOpenContact }) {
  return (
    <div className="relative z-10 min-h-screen pt-28 sm:pt-36">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
        <div className="max-w-3xl">
          <p className="font-mono-tech text-xs text-[var(--ink-muted)]">
            TÜM İŞLER · 2024 — 2026
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-6xl">
            Sekiz web sitesi, tasarlandı ve geliştirildi.
          </h1>
        </div>

        <div className="mt-14 grid gap-x-8 gap-y-14 md:grid-cols-2">
          {PROJECTS.map((project, idx) => (
            <motion.article
              key={project.slug}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: idx * 0.04 }}
              onClick={() => onOpenProject(project)}
              className="group cursor-pointer"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)]">
                <div className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                  <ProjectScreenArtwork project={project} compact />
                </div>
                <span className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>

              <div className="mt-4 flex items-baseline justify-between gap-4">
                <h2 className="text-xl font-semibold tracking-tight text-[var(--ink-primary)]">
                  {project.title}
                </h2>
                <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                  {project.year}
                </span>
              </div>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                {project.tagline.charAt(0) + project.tagline.slice(1).toLocaleLowerCase('tr-TR')}
              </p>
              <p className="font-mono-tech mt-2 text-[10px] text-[var(--ink-muted)] opacity-75">
                {project.industry} · {project.services}
              </p>
            </motion.article>
          ))}
        </div>
      </div>

      <MutoscopeFooter onOpenContact={onOpenContact} />
    </div>
  );
}

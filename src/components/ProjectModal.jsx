import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowUpRight } from 'lucide-react';

export default function ProjectModal({ project, onClose, onStartProject }) {
  useEffect(() => {
    if (!project) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [project, onClose]);

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={project.title}
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/12 bg-[#111116] p-6 shadow-2xl sm:p-8"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="absolute top-5 right-5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/12 text-[#A1A1B2] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[#8E8E9E]">
              <span>{project.client}</span>
              <span>•</span>
              <span>{project.category}</span>
              <span>•</span>
              <span>{project.year}</span>
            </div>

            <h3 className="mt-3 text-3xl font-semibold tracking-tight text-white">
              {project.title}
            </h3>
            <p className="mt-2 text-base leading-relaxed text-[#B4B4C2]">
              {project.summary}
            </p>

            {/* Metrics */}
            <div className="mt-6 grid grid-cols-3 gap-3">
              {project.metrics.map((m) => (
                <div
                  key={m.label}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
                >
                  <div className="text-xl font-semibold text-white sm:text-2xl">
                    {m.value}
                  </div>
                  <div className="mt-1 text-xs text-[#8E8E9E]">{m.label}</div>
                </div>
              ))}
            </div>

            <div className="mt-6 space-y-4 border-t border-white/10 pt-6 text-sm leading-relaxed">
              <div>
                <h4 className="font-semibold text-white">Zorluk</h4>
                <p className="mt-1 text-[#9A9AA8]">{project.challenge}</p>
              </div>
              <div>
                <h4 className="font-semibold text-white">Çözüm</h4>
                <p className="mt-1 text-[#9A9AA8]">{project.solution}</p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              {project.deliverables.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-white/10 bg-[#181820] px-3 py-1 text-xs text-[#D2D2DC]"
                >
                  {item}
                </span>
              ))}
            </div>

            <div className="mt-8 flex justify-end gap-3 border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartProject();
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#5B7CFA] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6E8BFB]"
              >
                Benzer Bir Proje Başlat
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { motion, AnimatePresence } from 'framer-motion';
import { PROJECTS } from '../data/mutoscopeData';

export default function IntroLoader({ visible }) {
  // 8 orbiting cards arranged in a circle around the "K." script monogram
  const total = PROJECTS.length;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-primary)]"
        >
          <div className="relative flex h-80 w-80 items-center justify-center sm:h-96 sm:w-96">
            {/* Orbiting mini project cards */}
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-0"
            >
              {PROJECTS.map((proj, idx) => {
                const angle = (idx / total) * 2 * Math.PI;
                const radius = 128;
                const x = Math.cos(angle) * radius;
                const y = Math.sin(angle) * radius;
                const deg = (angle * 180) / Math.PI + 90;

                return (
                  <motion.div
                    key={proj.slug}
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: idx * 0.04, duration: 0.4 }}
                    style={{
                      transform: `translate(${x}px, ${y}px) rotate(${deg}deg)`,
                    }}
                    className={`absolute top-1/2 left-1/2 -mt-6 -ml-8 h-12 w-16 overflow-hidden rounded-md border border-white/15 bg-gradient-to-br ${proj.bgGradient} shadow-lg`}
                  >
                    <div
                      style={{ backgroundColor: proj.accent }}
                      className="mt-2 ml-2 h-1.5 w-4 rounded-full opacity-80"
                    />
                  </motion.div>
                );
              })}
            </motion.div>

            {/* Center Script Monogram */}
            <motion.div
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45 }}
              className="relative z-10 text-center"
            >
              <span className="font-script-mark text-5xl font-bold text-[var(--ink-primary)] sm:text-6xl">
                K.
              </span>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

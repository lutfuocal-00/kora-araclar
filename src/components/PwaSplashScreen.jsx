import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export default function PwaSplashScreen({ enabled = false }) {
  const [visible, setVisible] = useState(enabled);

  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => setVisible(false), 1050);
    return () => clearTimeout(timer);
  }, [enabled]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[var(--bg-primary)] px-6 select-none"
        >
          <div
            aria-hidden="true"
            style={{
              background:
                'radial-gradient(circle, var(--horizon-color, #1153FA) 0%, transparent 65%)',
            }}
            className="pointer-events-none absolute h-72 w-72 rounded-full opacity-25 blur-3xl"
          />

          <motion.div
            initial={{ scale: 0.82, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            className="relative flex flex-col items-center text-center"
          >
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] shadow-2xl">
              <img
                src="/kora-logo-192.png"
                alt="Kora Araçlar"
                className="h-12 w-12 object-contain"
              />
            </div>

            <h1 className="mt-5 text-xl font-semibold tracking-tight text-[var(--ink-primary)]">
              Kora Araçlar
            </h1>
            <p className="font-mono-tech mt-1.5 text-[10px] tracking-[0.2em] text-[var(--ink-muted)]">
              REKLAMSIZ · TARAYICI İÇİ STÜDYO
            </p>

            <div className="mt-6 h-1 w-32 overflow-hidden rounded-full bg-[var(--border-subtle)]">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '0%' }}
                transition={{ duration: 0.9, ease: 'easeInOut' }}
                style={{ backgroundColor: 'var(--horizon-color, #1153FA)' }}
                className="h-full w-full rounded-full"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

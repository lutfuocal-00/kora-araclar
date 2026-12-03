import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export default function ToastHost() {
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let timer = null;
    const onToast = (e) => {
      const detail = e?.detail;
      if (!detail?.message) return;
      setToast(detail);
      clearTimeout(timer);
      timer = setTimeout(() => {
        setToast((cur) => (cur?.id === detail.id ? null : cur));
      }, 2200);
    };
    window.addEventListener('kora:toast', onToast);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('kora:toast', onToast);
    };
  }, []);

  if (typeof document === 'undefined') return null;

  const tone = toast?.tone || 'success';
  const Icon = tone === 'error' ? AlertCircle : tone === 'info' ? Info : CheckCircle2;
  const iconCls =
    tone === 'error'
      ? 'text-rose-400'
      : tone === 'info'
      ? 'text-sky-400'
      : 'text-emerald-400';

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-18 z-[140] flex justify-center px-4 sm:top-22">
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="flex max-w-sm items-center gap-2 rounded-full border border-white/20 bg-[#10141E]/85 px-4 py-2 text-xs font-medium text-white shadow-2xl backdrop-blur-xl"
          >
            <Icon className={`h-4 w-4 shrink-0 ${iconCls}`} />
            <span className="truncate">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
}

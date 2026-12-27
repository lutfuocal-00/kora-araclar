import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X, ArrowRight } from 'lucide-react';
import { TOOLS_LIST } from './StudioHeader';
import { getLocalizedTool, useLanguage } from '../utils/i18n.jsx';

export default function CommandPaletteModal({
  open,
  onClose,
  tools = TOOLS_LIST,
  onSelectView,
}) {
  const { lang, L } = useLanguage();
  const inputRef = useRef(null);
  const lastLoggedRef = useRef('');
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (q.length < 2 || q === lastLoggedRef.current) return undefined;
    const t = setTimeout(() => {
      lastLoggedRef.current = q;
      fetch('/api/site-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'search', query: q }),
      }).catch(() => {});
    }, 900);
    return () => clearTimeout(t);
  }, [open, query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const localized = tools.map((t) => getLocalizedTool(t, lang));
    const base = [
      { id: 'drum', name: L('3D Vitrin', '3D Showcase'), tag: L('Ana Ekran', 'Home'), category: L('GÖRÜNÜM', 'VIEW') },
      { id: 'all', name: `${L('Tüm Araçlar', 'All Tools')} (${tools.length})`, tag: L('Izgara', 'Grid'), category: L('GÖRÜNÜM', 'VIEW') },
      ...localized,
    ];
    if (!q) return base;
    return base.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.short || '').toLowerCase().includes(q) ||
        (item.tag || '').toLowerCase().includes(q) ||
        (item.desc || '').toLowerCase().includes(q)
    );
  }, [query, tools, lang, L]);

  const pickFirst = (e) => {
    if (e.key === 'Enter' && results.length > 0) {
      e.preventDefault();
      onSelectView(results[0].id);
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[140] flex items-start justify-center bg-black/65 px-4 pt-20 backdrop-blur-md sm:pt-28"
        >
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/95 text-[var(--ink-primary)] shadow-2xl backdrop-blur-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={pickFirst}
                placeholder={L('Araç ara... (PDF, Döviz, Şifre, QR, EXIF)', 'Search tools... (PDF, Currency, Password, QR, EXIF)')}
                className="flex-1 bg-transparent text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label={L('Aramayı kapat', 'Close search')}
                className="cursor-pointer rounded-full p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {results.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--ink-muted)]">
                  {L('Eşleşen araç bulunamadı.', 'No matching tools found.')}
                </p>
              ) : (
                results.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectView(item.id);
                      onClose();
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-primary)]/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.name}</p>
                      <p className="truncate text-[11px] text-[var(--ink-muted)]">
                        {item.tag}
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

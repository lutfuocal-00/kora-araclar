import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  QrCode,
  ImageDown,
  Palette,
  ShieldAlert,
  Lock,
  Link2,
  EyeOff,
  Search,
  ArrowUpRight,
  ShieldCheck,
  Gauge,
  Lightbulb,
  FileText,
  FileLock2,
  KeyRound,
  Coins,
  StickyNote,
  Shield,
  Star,
  Wifi,
  Headphones,
} from 'lucide-react';
import { TOOLS_LIST } from './StudioHeader';
import { showToast } from '../utils/toast';

const TOOL_ICONS = {
  cyberchef: ShieldAlert,
  hashjwt: Lock,
  phishing: Link2,
  exif: EyeOff,
  stego: FileLock2,
  pdf: FileText,
  secretnote: StickyNote,
  password: KeyRound,
  vault: Shield,
  currency: Coins,
  qr: QrCode,
  image: ImageDown,
  color: Palette,
  speedtest: Gauge,
  drop: Wifi,
  ses: Headphones,
};

export default function ToolsHome({
  tools = TOOLS_LIST,
  recentToolIds = [],
  toolControls = {},
  onSelectTool,
  onOpenSuggestions,
  onOpenPrivacy,
}) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('all'); // 'all' | 'security' | 'daily' | 'other'
  const [favoriteIds, setFavoriteIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('kora-favorite-tools-v1') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const lastLoggedQueryRef = useRef('');

  const toggleFavorite = (e, tool) => {
    e.stopPropagation();
    setFavoriteIds((prev) => {
      const exists = prev.includes(tool.id);
      const next = exists ? prev.filter((id) => id !== tool.id) : [tool.id, ...prev];
      try {
        localStorage.setItem('kora-favorite-tools-v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      showToast(exists ? `${tool.short} favorilerden çıkarıldı` : `${tool.short} favorilere sabitlendi`, 'info');
      return next;
    });
  };

  useEffect(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (q.length < 2 || q === lastLoggedQueryRef.current) return undefined;
    const t = setTimeout(() => {
      lastLoggedQueryRef.current = q;
      fetch('/api/site-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'search', query: q }),
      }).catch(() => {});
    }, 900);
    return () => clearTimeout(t);
  }, [query]);

  const recentTools = recentToolIds
    .map((id) => tools.find((t) => t.id === id))
    .filter(Boolean);

  const filtered = tools
    .filter((t) => {
      const matchesQuery =
        t.name.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR')) ||
        t.desc.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR')) ||
        t.tag.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR'));
      if (!matchesQuery) return false;
      if (cat === 'security') return t.category.includes('GÜVENLİK');
      if (cat === 'daily') return t.category.includes('GÜNLÜK');
      if (cat === 'other') return !t.category.includes('GÜVENLİK') && !t.category.includes('GÜNLÜK');
      return true;
    })
    .sort((a, b) => {
      const aFav = favoriteIds.includes(a.id) ? 0 : 1;
      const bFav = favoriteIds.includes(b.id) ? 0 : 1;
      return aFav - bFav;
    });

  return (
    <section className="relative z-10 mx-auto max-w-6xl px-4 pt-24 pb-24 sm:px-6 sm:pt-32 lg:pb-16">
      {/* Hero */}
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-[var(--bg-secondary)]/90 px-3 py-1 text-[11px] text-[var(--ink-muted)] shadow-[0_0_24px_-8px_rgba(16,185,129,0.45)]">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span>Sunucusuz · Ücretsiz</span>
        </div>

        <h1 className="mt-3 text-2xl leading-[1.1] font-semibold tracking-tight text-[var(--ink-primary)] sm:mt-4 sm:text-4xl">
          Araçlar
        </h1>

        {recentTools.length > 0 && !query && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
              Son kullandıkların:
            </span>
            {recentTools.map((rt) => {
              const RIcon = TOOL_ICONS[rt.id];
              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => onSelectTool(rt.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/80 px-3 py-1 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--ink-primary)]/40"
                >
                  {RIcon && <RIcon className="h-3.5 w-3.5 text-[var(--ink-muted)]" />}
                  <span>{rt.short}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Search Bar */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Araç ara..."
              className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/90 py-2.5 pr-4 pl-11 text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] transition-all focus:border-emerald-400/50 focus:ring-2 focus:ring-emerald-400/20 focus:outline-none sm:py-3"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: `Tümü (${tools.length})` },
            { id: 'security', label: 'Güvenlik' },
            { id: 'daily', label: 'Günlük & Dosya' },
            { id: 'other', label: 'Tasarım & Ağ' },
          ].map((c) => {
            const isActive = cat === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                className={`relative cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'border-transparent text-[var(--bg-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 text-[var(--ink-muted)] hover:border-[var(--ink-primary)]/25 hover:text-[var(--ink-primary)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="tools-cat-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--ink-primary)] shadow-sm"
                  />
                )}
                <span className="relative z-10">{c.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tools Grid (Clean 2-col on mobile, 3-col on desktop) */}
      <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-5 lg:grid-cols-3">
        {filtered.map((tool, idx) => {
          const Icon = TOOL_ICONS[tool.id];
          const ctrl = toolControls[tool.id] || {};
          const isFav = favoriteIds.includes(tool.id);
          return (
            <motion.div
              key={tool.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              whileTap={{ scale: 0.975 }}
              transition={{ duration: 0.24, delay: Math.min(idx, 7) * 0.028, ease: [0.22, 1, 0.36, 1] }}
              className="h-full"
            >
              <div
                role="button"
                tabIndex={0}
                onPointerMove={(e) => {
                  const el = e.currentTarget;
                  const rect = el.getBoundingClientRect();
                  const px = e.clientX - rect.left;
                  const py = e.clientY - rect.top;
                  const dx = px / rect.width - 0.5;
                  const dy = py / rect.height - 0.5;
                  el.style.setProperty('--mx', `${px}px`);
                  el.style.setProperty('--my', `${py}px`);
                  el.style.setProperty('--rx', `${(-dy * 18).toFixed(2)}deg`);
                  el.style.setProperty('--ry', `${(dx * 18).toFixed(2)}deg`);
                  el.style.setProperty('--tz', '-4px');
                  el.style.setProperty('--sc', '1.02');
                }}
                onPointerLeave={(e) => {
                  const el = e.currentTarget;
                  el.style.setProperty('--rx', '0deg');
                  el.style.setProperty('--ry', '0deg');
                  el.style.setProperty('--tz', '0px');
                  el.style.setProperty('--sc', '1');
                }}
                onTouchStart={(e) => {
                  const touch = e.touches?.[0];
                  if (!touch) return;
                  const el = e.currentTarget;
                  const rect = el.getBoundingClientRect();
                  const px = touch.clientX - rect.left;
                  const py = touch.clientY - rect.top;
                  const dx = px / rect.width - 0.5;
                  const dy = py / rect.height - 0.5;
                  el.style.setProperty('--mx', `${px}px`);
                  el.style.setProperty('--my', `${py}px`);
                  el.style.setProperty('--rx', `${(-dy * 14).toFixed(2)}deg`);
                  el.style.setProperty('--ry', `${(dx * 14).toFixed(2)}deg`);
                  el.style.setProperty('--sc', '0.98');
                }}
                onTouchEnd={(e) => {
                  const el = e.currentTarget;
                  el.style.setProperty('--rx', '0deg');
                  el.style.setProperty('--ry', '0deg');
                  el.style.setProperty('--tz', '0px');
                  el.style.setProperty('--sc', '1');
                }}
                onClick={() => onSelectTool(tool.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectTool(tool.id);
                  }
                }}
                style={{
                  transform:
                    'perspective(750px) translateY(var(--tz, 0px)) scale(var(--sc, 1)) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))',
                  transition:
                    'transform 160ms cubic-bezier(0.22, 1, 0.36, 1), border-color 200ms ease, background-color 200ms ease',
                  willChange: 'transform',
                }}
                className={`group relative flex h-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left sm:p-6 ${
                  isFav
                    ? 'border-amber-400/40 bg-[var(--bg-secondary)]/95 hover:border-amber-400/70'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/90 hover:border-emerald-400/40 hover:bg-[var(--bg-secondary)]'
                }`}
              >
              {/* React Bits-style Spotlight Glow (CSS vars, zero re-renders) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                style={{
                  background: isFav
                    ? 'radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgba(251, 191, 36, 0.24), transparent 68%)'
                    : 'radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgba(16, 185, 129, 0.24), transparent 68%)',
                }}
              />
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent ${
                  isFav ? 'via-amber-400/55' : 'via-emerald-400/45'
                } to-transparent opacity-60 transition-opacity group-hover:opacity-100`}
              />
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 text-[var(--ink-primary)] transition-all duration-200 group-hover:scale-105 group-hover:border-emerald-400/45 group-hover:bg-emerald-500/12 group-hover:text-emerald-300 sm:h-10 sm:w-10">
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </span>
                  <div className="flex items-center gap-1">
                    {ctrl.visibility === 'maintenance' && (
                      <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                        Bakımda
                      </span>
                    )}
                    {ctrl.badge && (
                      <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                        {ctrl.badge}
                      </span>
                    )}
                    <span className="font-mono-tech hidden rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[10px] text-[var(--ink-muted)] sm:inline-block">
                      {tool.tag}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => toggleFavorite(e, tool)}
                      aria-label={isFav ? 'Favorilerden çıkar' : 'Favorilere sabitle'}
                      title={isFav ? 'Favorilerden çıkar' : 'Favorilere sabitle'}
                      className={`cursor-pointer rounded-full p-1.5 transition-colors ${
                        isFav
                          ? 'text-amber-400 hover:bg-amber-400/15'
                          : 'text-[var(--ink-muted)] opacity-55 hover:bg-[var(--bg-primary)]/50 hover:text-[var(--ink-primary)] hover:opacity-100'
                      }`}
                    >
                      <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                    </button>
                  </div>
                </div>

                <h2 className="mt-3.5 text-sm font-semibold tracking-tight text-[var(--ink-primary)] sm:mt-4 sm:text-base">
                  {tool.short}
                </h2>
                <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  {tool.tag}
                </p>
              </div>

              <div className="relative z-10 mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-[11px] font-medium text-[var(--ink-primary)] sm:mt-5 sm:pt-3 sm:text-xs">
                <span>Aç</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:h-4 sm:w-4" />
              </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Compact Collapsible FAQ (SEO preserved, zero visual clutter) */}
      <details className="mt-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-4">
        <summary className="cursor-pointer list-none text-xs font-semibold text-[var(--ink-muted)] select-none hover:text-[var(--ink-primary)]">
          Sık Sorulan Sorular &amp; Gizlilik Bilgisi ▾
        </summary>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 p-3.5">
            <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
              Dosyalarım sunucuya yükleniyor mu?
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-muted)]">
              Hayır. Tüm araçlar tarayıcınızda çalışır; verileriniz cihazınızdan çıkmaz.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 p-3.5">
            <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
              Ücretli mi veya üyelik gerekiyor mu?
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-muted)]">
              Tamamen ücretsiz, reklamsız ve kayıt gerektirmez.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 p-3.5">
            <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
              Telefona uygulama gibi kurulur mu?
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-muted)]">
              Evet. Chrome veya Safari menüsünden &ldquo;Ana Ekrana Ekle&rdquo; ile kurulur.
            </p>
          </div>
        </div>
      </details>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-5 text-xs text-[var(--ink-muted)]">
          <span>© {new Date().getFullYear()} Kora Araçlar · Ücretsiz &amp; Reklamsız</span>
          {onOpenPrivacy && (
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="cursor-pointer underline decoration-[var(--border-subtle)] underline-offset-4 transition-colors hover:text-[var(--ink-primary)]"
            >
              Gizlilik, KVKK Aydınlatma &amp; Koşullar
            </button>
          )}
        </div>
    </section>
  );
}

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
  Wifi,
} from 'lucide-react';
import { TOOLS_LIST } from './StudioHeader';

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
  const lastLoggedQueryRef = useRef('');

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

  const filtered = tools.filter((t) => {
    const matchesQuery =
      t.name.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR')) ||
      t.desc.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR')) ||
      t.tag.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR'));
    if (!matchesQuery) return false;
    if (cat === 'security') return t.category.includes('GÜVENLİK');
    if (cat === 'daily') return t.category.includes('GÜNLÜK');
    if (cat === 'other') return !t.category.includes('GÜVENLİK') && !t.category.includes('GÜNLÜK');
    return true;
  });

  return (
    <section className="relative z-10 mx-auto max-w-6xl px-4 pt-24 pb-14 sm:px-6 sm:pt-32 sm:pb-16">
      {/* Hero */}
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1 text-[11px] text-[var(--ink-muted)] sm:text-xs">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          Dosyalar cihazından çıkmaz · Kayıt gerekmez
        </div>

        <h1 className="mt-4 text-3xl leading-[1.08] font-semibold tracking-tight text-[var(--ink-primary)] sm:mt-5 sm:text-5xl">
          İşini gören hızlı araçlar, sıfır kalabalık.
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

        {/* Search Bar + Category Pills */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Araç ara... (ör. PDF, Döviz, Not)"
              className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)] py-2.5 pr-4 pl-11 text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none sm:py-3"
            />
          </div>
          {onOpenSuggestions && (
            <button
              type="button"
              onClick={onOpenSuggestions}
              className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/12 px-4 py-2.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-400/20 sm:px-5 sm:py-3"
            >
              <Lightbulb className="h-4 w-4 text-amber-300" />
              <span>Sonraki Aracı Sen Seç</span>
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: `Tümü (${tools.length})` },
            { id: 'security', label: 'Güvenlik' },
            { id: 'daily', label: 'Günlük & Dosya' },
            { id: 'other', label: 'Tasarım & Ağ' },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                cat === c.id
                  ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tools Grid (Clean 2-col on mobile, 3-col on desktop) */}
      <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-5 lg:grid-cols-3">
        {filtered.map((tool, idx) => {
          const Icon = TOOL_ICONS[tool.id];
          const ctrl = toolControls[tool.id] || {};
          return (
            <motion.button
              key={tool.id}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: Math.min(idx, 5) * 0.025 }}
              onClick={() => onSelectTool(tool.id)}
              className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/90 p-4 text-left transition-colors hover:border-[var(--ink-primary)]/35 hover:bg-[var(--bg-secondary)] sm:p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 text-[var(--ink-primary)] sm:h-10 sm:w-10">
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
                  </div>
                </div>

                <h2 className="mt-3.5 text-sm font-semibold tracking-tight text-[var(--ink-primary)] sm:mt-5 sm:text-lg">
                  {tool.short}
                </h2>
                <p className="mt-1 text-[11px] text-[var(--ink-muted)] sm:hidden">
                  {tool.tag}
                </p>
                <p className="mt-2 hidden text-sm leading-relaxed text-[var(--ink-muted)] sm:block">
                  {tool.desc}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-[11px] font-medium text-[var(--ink-primary)] sm:mt-6 sm:pt-3.5 sm:text-xs">
                <span>Aç</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:h-4 sm:w-4" />
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Sık Sorulan Sorular — SEO & AI-SEO için doğal bilgi bloğu */}
      <div className="mt-14 border-t border-[var(--border-subtle)] pt-10">
        <h2 className="text-lg font-semibold tracking-tight text-[var(--ink-primary)] sm:text-xl">
          Sık Sorulan Sorular
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              Dosyalarım sunucuya yükleniyor mu?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
              Hayır. PDF sayfa silme, AES-256 dosya kasası, EXIF silme, görsel sıkıştırma ve QR kod üretimi tamamen tarayıcınızda çalışır; verileriniz cihazınızdan çıkmaz.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              Ücretli mi veya üyelik gerekiyor mu?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
              Tüm araçlar ücretsiz ve reklamsızdır. Kayıt olmadan doğrudan kullanabilir, topluluk oylamasıyla eklenecek yeni araçları önerebilirsiniz.
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
              Telefona uygulama gibi kurulur mu?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
              Evet. Android&apos;de Chrome menüsünden &ldquo;Uygulamayı Yükle&rdquo;, iOS&apos;ta Safari Paylaş menüsünden &ldquo;Ana Ekrana Ekle&rdquo; diyerek mobil uygulama olarak kullanabilirsiniz.
            </p>
          </div>
        </div>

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
      </div>
    </section>
  );
}

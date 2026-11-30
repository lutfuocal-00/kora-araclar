import { useState } from 'react';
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
};

export default function ToolsHome({ tools = TOOLS_LIST, toolControls = {}, onSelectTool, onOpenSuggestions }) {
  const [query, setQuery] = useState('');

  const filtered = tools.filter(
    (t) =>
      t.name.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR')) ||
      t.desc.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR')) ||
      t.tag.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR'))
  );

  return (
    <section className="relative z-10 mx-auto max-w-6xl px-4 pt-26 pb-14 sm:px-6 sm:pt-32 sm:pb-16">
      {/* Hero */}
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 px-3.5 py-1 text-xs text-[var(--ink-muted)] backdrop-blur-md">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          Sıfır reklam · Sıfır sunucu yüklemesi · Verileriniz cihazınızda kalır
        </div>

        <h1 className="mt-5 text-4xl leading-[1.06] font-semibold tracking-tight text-[var(--ink-primary)] sm:text-6xl">
          Günlük işleriniz için hızlı ve reklamsız stüdyo.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--ink-muted)]">
          Siber Şef, Hash &amp; JWT, şüpheli URL inceleme, QR kod, görsel
          sıkıştırma ve renk kontrastı araçları tek bir temiz arayüzde.
        </p>

        {/* Search Bar + Suggestion CTA */}
        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Araç ara... (ör. Siber Şef, JWT, QR, görsel)"
              className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 py-3 pr-4 pl-11 text-sm text-[var(--ink-primary)] placeholder-[var(--ink-muted)] backdrop-blur-md focus:border-[var(--ink-primary)] focus:outline-none"
            />
          </div>
          {onOpenSuggestions && (
            <button
              type="button"
              onClick={onOpenSuggestions}
              className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/12 px-5 py-3 text-xs font-semibold text-amber-200 backdrop-blur-md transition-colors hover:bg-amber-400/20"
            >
              <Lightbulb className="h-4 w-4 text-amber-300" />
              <span>Sonraki Aracı Sen Seç</span>
            </button>
          )}
        </div>
      </div>

      {/* Tools Grid */}
      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((tool, idx) => {
          const Icon = TOOL_ICONS[tool.id];
          const ctrl = toolControls[tool.id] || {};
          return (
            <motion.button
              key={tool.id}
              type="button"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.04 }}
              onClick={() => onSelectTool(tool.id)}
              className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-6 text-left backdrop-blur-xl transition-all hover:border-[var(--ink-primary)]/35 hover:bg-[var(--bg-secondary)]/90"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 text-[var(--ink-primary)]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="flex items-center gap-1.5">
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
                    <span className="font-mono-tech rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                      {tool.tag}
                    </span>
                  </div>
                </div>

                <h2 className="mt-5 text-lg font-semibold tracking-tight text-[var(--ink-primary)]">
                  {tool.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                  {tool.desc}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5 text-xs font-medium text-[var(--ink-primary)]">
                <span>Aracı Aç</span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}

import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';

export const THEME_PRESETS = [
  {
    id: 'atmos-cobalt',
    name: 'Atmos Kobalt',
    bgColor: '#0A0B10',
    horizonColor: '#1153FA',
    inkColor: '#F4F4F3',
    glowIntensity: 85,
    isLight: false,
  },
  {
    id: 'aurora-emerald',
    name: 'Kuzey Zümrüt',
    bgColor: '#070E0C',
    horizonColor: '#10B981',
    inkColor: '#F2F7F5',
    glowIntensity: 80,
    isLight: false,
  },
  {
    id: 'cosmic-violet',
    name: 'Kozmik Mor',
    bgColor: '#0B0812',
    horizonColor: '#8B5CF6',
    inkColor: '#F6F4FA',
    glowIntensity: 85,
    isLight: false,
  },
  {
    id: 'solar-amber',
    name: 'Güneş Kehribar',
    bgColor: '#100B08',
    horizonColor: '#F97316',
    inkColor: '#FAF5F0',
    glowIntensity: 78,
    isLight: false,
  },
  {
    id: 'editorial-light',
    name: 'Editoryal Açık',
    bgColor: '#F0F0EE',
    horizonColor: '#5B7CFA',
    inkColor: '#121212',
    glowIntensity: 45,
    isLight: true,
  },
];

export default function ThemeCustomizer({
  open,
  onClose,
  themeConfig,
  onChangeThemeConfig,
  onReset,
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          role="dialog"
          aria-label="Tema ve Renk Ayarları"
          className="fixed top-18 right-3 left-3 z-50 max-h-[82dvh] overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/95 p-5 text-[var(--ink-primary)] shadow-2xl backdrop-blur-xl sm:top-20 sm:right-8 sm:left-auto sm:w-[310px]"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <span className="font-mono-tech text-[11px] font-medium">
              TEMA &amp; RENK STÜDYOSU
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onReset}
                title="Varsayılana dön"
                aria-label="Varsayılana dön"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-white/10 hover:text-[var(--ink-primary)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Paneli kapat"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-white/10 hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Color Mode: Per-Card Dynamic vs Fixed */}
          <div className="mt-4">
            <p className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
              ARKA PLAN RENK MODU
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-1">
              {[
                { id: true, label: 'Kartlara Göre' },
                { id: false, label: 'Sabit Renk' },
              ].map((opt) => {
                const active = (themeConfig.dynamicAccent !== false) === opt.id;
                return (
                  <button
                    key={String(opt.id)}
                    type="button"
                    onClick={() =>
                      onChangeThemeConfig({
                        ...themeConfig,
                        dynamicAccent: opt.id,
                      })
                    }
                    className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)] shadow-sm'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Presets */}
          <div className="mt-4">
            <p className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
              HAZIR ATMOSFERLER
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {THEME_PRESETS.map((preset) => {
                const isSelected =
                  themeConfig.bgColor.toLowerCase() === preset.bgColor.toLowerCase() &&
                  themeConfig.horizonColor.toLowerCase() === preset.horizonColor.toLowerCase();

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onChangeThemeConfig({
                        ...preset,
                        dynamicAccent: themeConfig.dynamicAccent ?? true,
                      })
                    }
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)]/10 font-medium'
                        : 'border-[var(--border-subtle)] hover:bg-[var(--ink-primary)]/5'
                    }`}
                  >
                    <span
                      style={{
                        background: `linear-gradient(135deg, ${preset.bgColor} 45%, ${preset.horizonColor} 100%)`,
                      }}
                      className="h-4 w-4 shrink-0 rounded-full border border-white/20"
                    />
                    <span className="truncate">{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Color Pickers */}
          <div className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-4">
            <p className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
              ÖZEL RENK AYARLARI
            </p>

            <label className="flex cursor-pointer items-center justify-between text-xs">
              <span>Arka Plan Rengi</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-[var(--ink-muted)] uppercase">
                  {themeConfig.bgColor}
                </span>
                <input
                  type="color"
                  value={themeConfig.bgColor}
                  onChange={(e) =>
                    onChangeThemeConfig({
                      ...themeConfig,
                      bgColor: e.target.value,
                    })
                  }
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </div>
            </label>

            <label className="flex cursor-pointer items-center justify-between text-xs">
              <span>Ufuk / Atmosfer Işığı</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-[var(--ink-muted)] uppercase">
                  {themeConfig.horizonColor}
                </span>
                <input
                  type="color"
                  value={themeConfig.horizonColor}
                  onChange={(e) =>
                    onChangeThemeConfig({
                      ...themeConfig,
                      horizonColor: e.target.value,
                    })
                  }
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </div>
            </label>

            <label className="flex cursor-pointer items-center justify-between text-xs">
              <span>Yazı Rengi</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-[var(--ink-muted)] uppercase">
                  {themeConfig.inkColor}
                </span>
                <input
                  type="color"
                  value={themeConfig.inkColor}
                  onChange={(e) =>
                    onChangeThemeConfig({
                      ...themeConfig,
                      inkColor: e.target.value,
                    })
                  }
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                />
              </div>
            </label>

            <div className="pt-1">
              <div className="flex items-center justify-between text-xs">
                <span>Ufuk Parlaklığı</span>
                <span className="font-mono text-[10px] text-[var(--ink-muted)]">
                  %{themeConfig.glowIntensity}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={themeConfig.glowIntensity}
                onChange={(e) =>
                  onChangeThemeConfig({
                    ...themeConfig,
                    glowIntensity: Number(e.target.value),
                  })
                }
                className="mt-1.5 w-full cursor-pointer accent-[var(--ink-primary)]"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

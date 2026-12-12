import { AnimatePresence, motion } from 'framer-motion';
import {
  Bug,
  Download,
  Globe,
  Layers,
  LayoutGrid,
  Lightbulb,
  Moon,
  Palette,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { showToast } from '../utils/toast';
import { useLanguage } from '../utils/i18n.jsx';

export default function SettingsModal({
  open,
  onClose,
  theme = 'dark',
  onToggleTheme,
  ecoMode = false,
  onToggleEcoMode,
  onOpenCustomizer,
  onOpenDrumCustomizer,
  onOpenDockCustomizer,
  onOpenSearch,
  onOpenSuggestions,
  onOpenPrivacy,
  onOpenSeal,
  onOpenFeedback,
  onSelectView,
  isStandalone = false,
  onInstallApp,
}) {
  const { lang, setLang, L } = useLanguage();
  if (!open) return null;

  const isDark = theme === 'dark';

  const runAndClose = (fn) => {
    onClose?.();
    fn?.();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={L('Uygulama Ayarları', 'App Settings')}
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.98 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className={`flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border p-5 shadow-2xl backdrop-blur-2xl ${
            isDark
              ? 'border-white/15 bg-[#10141E]/95 text-white'
              : 'border-black/10 bg-white/95 text-[#121212]'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3.5">
            <h2 className="text-base font-semibold tracking-tight">{L('Ayarlar', 'Settings')}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={L('Kapat', 'Close')}
              className="cursor-pointer rounded-full border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 space-y-4 overflow-y-auto pr-1">
            {/* Dil / Language */}
            <div className="space-y-1.5">
              <p className="px-1 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {L('Dil / Language', 'Language / Dil')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLang('tr');
                    showToast('Dil Türkçe olarak ayarlandı', 'info');
                  }}
                  className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                    lang === 'tr'
                      ? 'border-emerald-400/55 bg-emerald-500/15 text-emerald-300'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 hover:border-[var(--ink-primary)]/35'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Türkçe (TR)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLang('en');
                    showToast('Language set to English', 'info');
                  }}
                  className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                    lang === 'en'
                      ? 'border-emerald-400/55 bg-emerald-500/15 text-emerald-300'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 hover:border-[var(--ink-primary)]/35'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>English (EN)</span>
                </button>
              </div>
            </div>

            {/* Görünüm */}
            <div className="space-y-1.5">
              <p className="px-1 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {L('Görünüm', 'Appearance')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-3 text-left text-xs font-medium transition-colors hover:border-[var(--ink-primary)]/35"
                >
                  {isDark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-sky-500" />}
                  <span>{isDark ? L('Açık Tema', 'Light Theme') : L('Koyu Tema', 'Dark Theme')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(onOpenCustomizer)}
                  className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-3 text-left text-xs font-medium transition-colors hover:border-[var(--ink-primary)]/35"
                >
                  <Palette className="h-4 w-4 text-sky-400" />
                  <span>{L('Renkler', 'Colors')}</span>
                </button>
              </div>
              {onToggleEcoMode && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !ecoMode;
                    onToggleEcoMode();
                    showToast(
                      next
                        ? L('Saf Sade (Pil Dostu) Mod açıldı', 'Eco / Battery-Saver Mode enabled')
                        : L('Saf Sade Mod kapatıldı', 'Eco Mode disabled'),
                      'info'
                    );
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border px-3.5 py-3 text-left text-xs font-medium transition-colors ${
                    ecoMode
                      ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-200'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 hover:border-[var(--ink-primary)]/35'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Zap className={`h-4 w-4 ${ecoMode ? 'text-emerald-400' : 'text-[var(--ink-muted)]'}`} />
                    <span>{L('Saf Sade / Pil Dostu Mod', 'Eco / Battery-Saver Mode')}</span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      ecoMode
                        ? 'bg-emerald-500 text-white'
                        : 'border border-[var(--border-subtle)] text-[var(--ink-muted)]'
                    }`}
                  >
                    {ecoMode ? L('Açık', 'On') : L('Kapalı', 'Off')}
                  </span>
                </button>
              )}
            </div>

            {/* Özelleştirme */}
            <div className="space-y-1.5">
              <p className="px-1 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {L('Özelleştirme', 'Customization')}
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => runAndClose(onOpenDrumCustomizer)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-3 text-left text-xs font-medium transition-colors hover:border-[var(--ink-primary)]/35"
                >
                  <span className="flex items-center gap-2.5">
                    <Layers className="h-4 w-4 text-emerald-400" />
                    <span>{L('3D Vitrin Kartlarını Özelleştir', 'Customize 3D Showcase Cards')}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(onOpenDockCustomizer)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-3 text-left text-xs font-medium transition-colors hover:border-[var(--ink-primary)]/35 lg:hidden"
                >
                  <span className="flex items-center gap-2.5">
                    <SlidersHorizontal className="h-4 w-4 text-sky-400" />
                    <span>{L('Alt Barı Özelleştir', 'Customize Bottom Bar')}</span>
                  </span>
                </button>
              </div>
            </div>

            {/* Gezinme & Diğer */}
            <div className="space-y-1.5">
              <p className="px-1 text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {L('Uygulama', 'Application')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => runAndClose(() => onSelectView?.('drum'))}
                  className="hidden cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-3 text-left text-xs font-medium transition-colors hover:border-[var(--ink-primary)]/35 lg:flex"
                >
                  <Layers className="h-4 w-4 text-[var(--ink-muted)]" />
                  <span>{L('3D Vitrin', '3D Showcase')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(() => onSelectView?.('all'))}
                  className="hidden cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-3 text-left text-xs font-medium transition-colors hover:border-[var(--ink-primary)]/35 lg:flex"
                >
                  <LayoutGrid className="h-4 w-4 text-[var(--ink-muted)]" />
                  <span>{L('Tüm Araçlar', 'All Tools')}</span>
                </button>
                {onOpenSearch && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenSearch)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-3 text-left text-xs font-medium transition-colors hover:border-[var(--ink-primary)]/35"
                  >
                    <Search className="h-4 w-4 text-[var(--ink-muted)]" />
                    <span>{L('Hızlı Ara', 'Quick Search')}</span>
                  </button>
                )}
                {onOpenSuggestions && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenSuggestions)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-3 text-left text-xs font-medium text-amber-200 transition-colors hover:bg-amber-400/20"
                  >
                    <Lightbulb className="h-4 w-4 text-amber-300" />
                    <span>{L('Araç Öner', 'Suggest Tool')}</span>
                  </button>
                )}
                {!isStandalone && onInstallApp && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onInstallApp)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-3 text-left text-xs font-medium transition-colors hover:border-[var(--ink-primary)]/35"
                  >
                    <Download className="h-4 w-4 text-emerald-400" />
                    <span>{L('Uygulamayı Yükle', 'Install App')}</span>
                  </button>
                )}
                {onOpenPrivacy && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenPrivacy)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-3 text-left text-xs font-medium transition-colors hover:border-[var(--ink-primary)]/35"
                  >
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    <span>{L('Gizlilik & KVKK', 'Privacy & Terms')}</span>
                  </button>
                )}
                {onOpenSeal && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenSeal)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-3 text-left text-xs font-medium transition-colors hover:border-[var(--ink-primary)]/35"
                  >
                    <Sparkles className="h-4 w-4 text-sky-400" />
                    <span>{L('Kora Mührü', 'Kora Seal')}</span>
                  </button>
                )}
                {onOpenFeedback && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenFeedback)}
                    className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-3 text-left text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/20"
                  >
                    <Bug className="h-4 w-4 text-rose-300" />
                    <span>{L('Hata / Fikir Bildir', 'Report Bug / Idea')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

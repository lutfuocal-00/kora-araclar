import { useState } from 'react';
import { Moon, Sun, Volume2, VolumeX, Menu, X, Palette } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function MutoscopeNavbar({
  activeView,
  onNavigate,
  theme,
  onToggleTheme,
  soundOn,
  onToggleSound,
  customizerOpen,
  onToggleCustomizer,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { id: 'work', label: 'İŞLER' },
    { id: 'about', label: 'HAKKIMIZDA' },
    { id: 'contact', label: 'İLETİŞİM' },
  ];

  const handleNav = (id) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 px-5 py-4 sm:px-8 sm:py-5">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between">
          {/* Left Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            className="font-mono-tech cursor-pointer text-xs font-medium tracking-[0.14em] text-[var(--ink-primary)] transition-opacity hover:opacity-70 sm:text-[13px]"
          >
            KORA STÜDYO
          </button>

          {/* Right Controls */}
          <div className="flex items-center gap-5 sm:gap-7">
            <nav className="hidden items-center gap-6 md:flex">
              {navItems.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`font-mono-tech cursor-pointer text-xs transition-opacity ${
                      isActive
                        ? 'text-[var(--ink-primary)] underline underline-offset-4'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Theme, Customizer & Sound Toggles */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleCustomizer}
                aria-label="Tema ve renkleri özelleştir"
                title="Tema ve renkleri özelleştir"
                className={`flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[10px] font-mono tracking-wider uppercase backdrop-blur-md transition-colors ${
                  customizerOpen
                    ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--nav-glass)] text-[var(--ink-primary)] hover:bg-[var(--bg-secondary)]'
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">RENKLER</span>
              </button>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
                title={theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--nav-glass)] text-[var(--ink-primary)] backdrop-blur-md transition-colors hover:bg-[var(--bg-secondary)]"
              >
                {theme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                aria-label={soundOn ? 'Sesi kapat' : 'Sesi aç'}
                title={soundOn ? 'Sesi kapat' : 'Sesi aç'}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--nav-glass)] text-[var(--ink-primary)] backdrop-blur-md transition-colors hover:bg-[var(--bg-secondary)]"
              >
                {soundOn ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 opacity-60" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                className="font-mono-tech flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--nav-glass)] px-3 text-[11px] text-[var(--ink-primary)] backdrop-blur-md md:hidden"
              >
                {mobileOpen ? <X className="h-3.5 w-3.5" /> : <Menu className="h-3.5 w-3.5" />}
                MENÜ
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed inset-x-4 top-16 z-30 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5 shadow-2xl md:hidden"
          >
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => handleNav('home')}
                className="font-mono-tech cursor-pointer py-1.5 text-left text-sm text-[var(--ink-primary)]"
              >
                VİTRİN (3D)
              </button>
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className="font-mono-tech cursor-pointer py-1.5 text-left text-sm text-[var(--ink-primary)]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

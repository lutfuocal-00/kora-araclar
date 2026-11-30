import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpRight, Menu, X } from 'lucide-react';

const NAV_LINKS = [
  { label: 'Seçili İşler', href: '#isler' },
  { label: 'Yetenekler', href: '#yetenekler' },
  { label: 'Yaklaşım', href: '#yaklasim' },
];

export default function Navbar({ onOpenContact }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [istanbulTime, setIstanbulTime] = useState('');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setIstanbulTime(
        now.toLocaleTimeString('tr-TR', {
          timeZone: 'Europe/Istanbul',
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 px-4 pt-4 sm:px-6">
        <div
          className={`mx-auto flex max-w-6xl items-center justify-between rounded-full border px-4 py-2.5 transition-all duration-300 sm:px-6 ${
            scrolled
              ? 'border-white/12 bg-[#101014]/85 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl'
              : 'border-white/6 bg-[#101014]/50 backdrop-blur-md'
          }`}
        >
          {/* Brand */}
          <a href="#" className="group flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#5B7CFA] text-xs font-bold text-white transition-transform duration-300 group-hover:scale-105">
              K
            </span>
            <span className="text-sm font-semibold tracking-tight text-white">
              Kora Stüdyo
            </span>
          </a>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-7 md:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm text-[#9A9AA8] transition-colors hover:text-white"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 text-xs text-[#8E8E9E] lg:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              İstanbul {istanbulTime || '18:00'}
            </span>

            <button
              type="button"
              onClick={onOpenContact}
              className="hidden cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#070709] transition-all hover:bg-[#E4E7F5] active:scale-[0.98] sm:inline-flex"
            >
              Proje Başlat
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Menüyü aç"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 text-white md:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-x-4 top-20 z-30 rounded-2xl border border-white/12 bg-[#121218]/95 p-5 shadow-2xl backdrop-blur-xl md:hidden"
          >
            <div className="flex flex-col gap-4">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="text-base font-medium text-[#D2D2DC] hover:text-white"
                >
                  {link.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenContact();
                }}
                className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#5B7CFA] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Proje Başlat
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

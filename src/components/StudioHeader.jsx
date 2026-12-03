import { useEffect, useRef, useState } from 'react';
import { Moon, Sun, Palette, Menu, X, Download, Lightbulb, ChevronDown, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const TOOLS_LIST = [
  {
    id: 'cyberchef',
    slug: '/siber-sef',
    name: 'Siber Şef (CyberChef)',
    short: 'Siber Şef',
    category: 'SİBER GÜVENLİK',
    tag: 'Tarif Zinciri',
    accent: '#2563EB',
    desc: 'Base32, Base64, Hex, XOR, ROT13, URL ve IP/URL ayıklama adımlarını zincirleyerek veri çözümleyin.',
  },
  {
    id: 'hashjwt',
    slug: '/hash-jwt',
    name: 'Hash & JWT Çözümleyici',
    short: 'Hash & JWT',
    category: 'SİBER GÜVENLİK',
    tag: 'SHA-256 / JWT',
    accent: '#4F46E5',
    desc: 'Web Crypto ile SHA-256/512 özet üretin; JWT başlık ve veri içeriğini çift yönlü düzenleyin.',
  },
  {
    id: 'phishing',
    slug: '/url-inceleme',
    name: 'Şüpheli URL / Phishing İnceleyici',
    short: 'URL İncele',
    category: 'SİBER GÜVENLİK',
    tag: 'Canlı DNS / RDAP',
    accent: '#E11D48',
    desc: 'Punycode, "@" tuzağı, canlı DNS/RDAP domain yaşı ve gizli yönlendirmeleri analiz edin.',
  },
  {
    id: 'exif',
    slug: '/exif-silici',
    name: 'Görsel EXIF & Gizli Veri Silici',
    short: 'EXIF Silici',
    category: 'GİZLİLİK & GÜVENLİK',
    tag: 'GPS / Meta Veri',
    accent: '#0891B2',
    desc: 'Fotoğraflardaki gizli GPS konumu, cihaz ve EXIF bilgilerini okuyup tek tıkla temizleyin.',
  },
  {
    id: 'stego',
    slug: '/steganografi',
    name: 'Görsel İçi Gizli Mesaj (Steganografi)',
    short: 'Steganografi',
    category: 'GİZLİLİK & GÜVENLİK',
    tag: 'AES-256 / PNG',
    accent: '#7C3AED',
    desc: 'PNG görsellerinin piksellerine şifreli gizli metin gömün veya görseldeki gizli mesajı okuyun.',
  },
  {
    id: 'pdf',
    slug: '/pdf-araci',
    name: 'PDF Birleştir / Böl / Sayfa Sil',
    short: 'PDF Aracı',
    category: 'GÜNLÜK ARAÇ',
    tag: 'Tarayıcı İçi PDF',
    accent: '#EA580C',
    desc: 'PDF dosyalarını sunucuya yüklemeden cihazınızda birleştirin, bölün veya istemediğiniz sayfaları silin.',
  },
  {
    id: 'secretnote',
    slug: '/sifreli-not',
    name: 'Link İçi Şifreli Not (Fotoğraf Destekli)',
    short: 'Şifreli Not',
    category: 'GİZLİLİK & GÜVENLİK',
    tag: 'AES-256 / URL #',
    accent: '#0D9488',
    desc: 'Not ve fotoğrafı tarayıcıda AES-256 ile şifreleyip sunucusuz paylaşılabilir link üretin.',
  },
  {
    id: 'password',
    slug: '/parola-araci',
    name: 'Parola Üretici & Sızıntı Kontrolü',
    short: 'Parola & Sızıntı',
    category: 'SİBER GÜVENLİK',
    tag: 'k-Anonymity / HIBP',
    accent: '#DC2626',
    desc: 'Güçlü parola veya kelime öbeği üretin; kırılma süresini ve sızıntı durumunu güvenle ölçün.',
  },
  {
    id: 'vault',
    slug: '/dosya-kasasi',
    name: 'AES-256 Dosya Şifreleme Kasası',
    short: 'Dosya Kasası',
    category: 'GİZLİLİK & GÜVENLİK',
    tag: 'AES-256-GCM / .kora',
    accent: '#10B981',
    desc: 'PDF, ZIP veya fotoğrafları paylaşmadan önce cihazınızda parola ile kilitleyin ve çözün.',
  },
  {
    id: 'currency',
    slug: '/doviz-altin',
    name: 'Canlı Döviz, Altın & Hesaplayıcı',
    short: 'Döviz & Altın',
    category: 'FİNANS & GÜNLÜK',
    tag: 'Canlı Kur / Sepet',
    accent: '#D97706',
    desc: 'Dolar, Euro, Gram, Çeyrek ve Tam Altın kurlarını canlı takip edip çoklu sepet hesaplayın.',
  },
  {
    id: 'qr',
    slug: '/qr-kod',
    name: 'QR Kod Üretici',
    short: 'QR Kod',
    category: 'GÜNLÜK ARAÇ',
    tag: 'PNG / SVG',
    accent: '#0284C7',
    desc: 'Bağlantı, metin veya Wi-Fi için özelleştirilebilir yüksek çözünürlüklü QR kod oluşturun.',
  },
  {
    id: 'image',
    slug: '/gorsel-sikistirici',
    name: 'Görsel Sıkıştırıcı',
    short: 'Görsel',
    category: 'GÜNLÜK ARAÇ',
    tag: 'WebP / JPG',
    accent: '#DB2777',
    desc: 'Görselleri kaliteden ödün vermeden tarayıcınızda sıkıştırın ve yeniden boyutlandırın.',
  },
  {
    id: 'color',
    slug: '/renk-paleti',
    name: 'Renk & Kontrast',
    short: 'Renk',
    category: 'TASARIM',
    tag: 'Palet / WCAG',
    accent: '#8B5CF6',
    desc: 'Otomatik renk paleti üretin ve WCAG AA/AAA erişilebilirlik kontrastını ölçün.',
  },
  {
    id: 'speedtest',
    slug: '/hiz-testi',
    name: 'İnternet Hız Testi',
    short: 'Hız Testi',
    category: 'AĞ & BAĞLANTI',
    tag: 'Ping / Mbps',
    accent: '#06B6D4',
    desc: 'Ping, jitter, indirme ve yükleme hızınızı tek ekranda reklamsız olarak ölçün.',
  },
  {
    id: 'drop',
    slug: '/kora-drop',
    name: 'Kora Drop (P2P Aktarım)',
    short: 'Kora Drop',
    category: 'AĞ & BAĞLANTI',
    tag: 'WebRTC P2P',
    accent: '#10B981',
    desc: 'Aynı Wi-Fi veya 4 haneli kodla fotoğraf, 4K video ve dosyaları sunucuya yüklemeden orijinal kalitede cihazdan cihaza gönderin.',
  },
];

export default function StudioHeader({
  tools = TOOLS_LIST,
  activeView,
  onSelectView,
  theme,
  onToggleTheme,
  customizerOpen,
  onToggleCustomizer,
  onOpenSeal,
  onOpenSuggestions,
  onOpenSearch,
  specialBadge = '',
  specialAccent = null,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const toolsMenuRef = useRef(null);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showInstallHint, setShowInstallHint] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    setIsStandalone(standalone);

    const onBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setShowInstallHint(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      setMobileOpen(false);
      return;
    }
    setShowInstallHint((prev) => !prev);
  };

  const handleSelect = (view) => {
    setMobileOpen(false);
    setToolsMenuOpen(false);
    onSelectView(view);
  };

  useEffect(() => {
    if (!toolsMenuOpen) return;
    const onPointerDown = (e) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target)) {
        setToolsMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setToolsMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [toolsMenuOpen]);

  const activeTool = tools.find((t) => t.id === activeView);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:pt-5">
      {/* Outer Floating Liquid Glass Pill */}
      <nav
        aria-label="Ana araç çubuğu"
        className={`pointer-events-auto mx-auto flex max-w-[1160px] items-center justify-between gap-2 rounded-full border px-2.5 py-2 backdrop-blur-xl transition-all duration-300 sm:gap-3 sm:px-3 sm:pl-4 ${
          theme === 'dark'
            ? 'border-white/15 bg-[#11141C]/55 shadow-[0_12px_40px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.16)]'
            : 'border-black/10 bg-white/65 shadow-[0_12px_36px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.85)]'
        }`}
      >
        {/* Left: Brand Mark */}
        <button
          type="button"
          onClick={() => handleSelect('drum')}
          className="flex min-w-0 shrink-0 cursor-pointer items-center gap-2 text-left"
        >
          <img
            src="/kora-logo.png"
            alt="Kora Araçlar"
            className="h-7 w-7 shrink-0 object-contain drop-shadow-[0_0_10px_rgba(255,255,255,0.22)] sm:h-8 sm:w-8"
          />
          <span className="truncate text-xs font-semibold tracking-tight text-[var(--ink-primary)] sm:text-sm">
            Kora Araçlar
          </span>
          {specialBadge && (
            <span
              style={
                specialAccent
                  ? {
                      borderColor: `${specialAccent}66`,
                      backgroundColor: `${specialAccent}22`,
                      color: specialAccent,
                    }
                  : undefined
              }
              className="hidden rounded-full border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold tracking-tight sm:inline-block"
            >
              {specialBadge}
            </span>
          )}
        </button>

        {/* Center: Compact Aesthetic Pill + Tools Popover */}
        <div ref={toolsMenuRef} className="relative hidden lg:block">
          <div
            className={`flex items-center gap-1 rounded-full border p-1 ${
              theme === 'dark'
                ? 'border-white/15 bg-white/[0.08]'
                : 'border-black/10 bg-black/[0.05]'
            }`}
          >
            <button
              type="button"
              onClick={() => handleSelect('drum')}
              className={`cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                activeView === 'drum'
                  ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : 'text-[var(--ink-primary)]/80 hover:bg-white/15 hover:text-[var(--ink-primary)]'
              }`}
            >
              3D Vitrin
            </button>
            <button
              type="button"
              onClick={() => handleSelect('all')}
              className={`cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                activeView === 'all'
                  ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : 'text-[var(--ink-primary)]/80 hover:bg-white/15 hover:text-[var(--ink-primary)]'
              }`}
            >
              Tümü ({tools.length})
            </button>
            <button
              type="button"
              onClick={() => setToolsMenuOpen((o) => !o)}
              aria-expanded={toolsMenuOpen}
              className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                activeTool
                  ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : toolsMenuOpen
                    ? 'bg-white/20 text-[var(--ink-primary)]'
                    : 'text-[var(--ink-primary)]/85 hover:bg-white/15 hover:text-[var(--ink-primary)]'
              }`}
            >
              <span>{activeTool ? activeTool.short : 'Araçlar'}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  toolsMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          <AnimatePresence>
            {toolsMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className={`absolute top-full left-1/2 mt-3 w-[540px] -translate-x-1/2 rounded-3xl border p-3.5 backdrop-blur-2xl shadow-2xl ${
                  theme === 'dark'
                    ? 'border-white/15 bg-[#11141C]/92 text-white'
                    : 'border-black/10 bg-white/92 text-[#121212]'
                }`}
              >
                <div className="mb-2.5 flex items-center justify-between px-1.5">
                  <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                    Tüm Stüdyo Araçları ({tools.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelect('all')}
                    className="cursor-pointer text-[11px] font-medium text-[var(--ink-primary)] underline underline-offset-4"
                  >
                    Hepsini Gör ↗
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {tools.map((tool) => {
                    const isCurrent = activeView === tool.id;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => handleSelect(tool.id)}
                        className={`flex cursor-pointer flex-col items-start rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                          isCurrent
                            ? 'border-[var(--ink-primary)]/40 bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                            : theme === 'dark'
                              ? 'border-white/8 bg-white/[0.04] hover:bg-white/[0.1]'
                              : 'border-black/8 bg-black/[0.03] hover:bg-black/[0.07]'
                        }`}
                      >
                        <span className="text-xs font-semibold">{tool.short}</span>
                        <span
                          className={`mt-0.5 text-[10px] ${
                            isCurrent ? 'opacity-80' : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {tool.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right: Solid CTA Pill + Theme, Seal & Mobile Menu */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Hızlı Ara (Ctrl+K)"
              title="Hızlı Ara (Ctrl+K)"
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                theme === 'dark'
                  ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                  : 'border-black/10 bg-black/5 text-[#121212] hover:bg-black/10'
              }`}
            >
              <Search className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSuggestions}
            aria-label="Sonraki Aracı Sen Seç"
            title="Sonraki Aracı Sen Seç / Öneri Kutusu"
            className={`hidden h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors sm:flex ${
              theme === 'dark'
                ? 'border-amber-400/30 bg-amber-400/12 text-amber-200 hover:bg-amber-400/20'
                : 'border-amber-600/25 bg-amber-500/12 text-amber-800 hover:bg-amber-500/20'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5 shrink-0" />
            <span>Öner</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç'}
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors ${
              theme === 'dark'
                ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                : 'border-black/10 bg-black/5 text-[#121212] hover:bg-black/10'
            }`}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {!isStandalone && (
            <button
              type="button"
              onClick={handleInstallClick}
              aria-label="Uygulama olarak yükle"
              title="Uygulama olarak yükle"
              className={`hidden h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors sm:flex ${
                theme === 'dark'
                  ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                  : 'border-black/10 bg-black/5 text-[#121212] hover:bg-black/10'
              }`}
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Yükle</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleCustomizer}
            aria-label="Tema ve renkleri özelleştir"
            className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-all sm:px-4 ${
              customizerOpen
                ? 'bg-[#5B7CFA] text-white'
                : 'bg-[var(--ink-primary)] text-[var(--bg-primary)] hover:opacity-90'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Renkler</span>
          </button>

          <button
            type="button"
            onClick={onOpenSeal}
            title="Mührü İncele"
            aria-label="Mührü İncele"
            style={{
              borderColor: 'color-mix(in srgb, var(--horizon-color, #1153FA) 42%, transparent)',
              backgroundColor: 'color-mix(in srgb, var(--horizon-color, #1153FA) 16%, transparent)',
            }}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border font-serif text-sm text-[var(--ink-primary)] italic backdrop-blur-md transition-transform hover:scale-105"
          >
            L
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label={mobileOpen ? 'Menüyü kapat' : 'Menüyü aç'}
            aria-expanded={mobileOpen}
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border lg:hidden ${
              theme === 'dark'
                ? 'border-white/15 bg-white/12 text-white'
                : 'border-black/10 bg-black/8 text-[#121212]'
            }`}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Liquid Glass Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            className={`pointer-events-auto mx-auto mt-2.5 max-h-[75dvh] max-w-[1160px] overflow-y-auto rounded-3xl border p-4 backdrop-blur-xl lg:hidden ${
              theme === 'dark'
                ? 'border-white/15 bg-[#11141C]/85 text-white'
                : 'border-black/10 bg-white/85 text-[#121212]'
            }`}
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => handleSelect('drum')}
                className={`cursor-pointer rounded-2xl px-3.5 py-2.5 text-left text-xs font-medium ${
                  activeView === 'drum'
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                    : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                3D Vitrin
              </button>
              <button
                type="button"
                onClick={() => handleSelect('all')}
                className={`cursor-pointer rounded-2xl px-3.5 py-2.5 text-left text-xs font-medium ${
                  activeView === 'all'
                    ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                    : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                Tümü ({tools.length})
              </button>
              {tools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => handleSelect(tool.id)}
                  className={`cursor-pointer rounded-2xl px-3.5 py-2.5 text-left text-xs font-medium ${
                    activeView === tool.id
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                      : 'bg-white/5 hover:bg-white/10'
                  }`}
                >
                  {tool.short}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenSuggestions?.();
              }}
              className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-amber-400/30 bg-amber-400/12 px-4 py-2.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-400/20"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Sonraki Aracı Sen Seç / Öneri Kutusu</span>
            </button>

            {!isStandalone && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-semibold transition-colors hover:bg-white/15"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Uygulama Olarak Yükle</span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Install instructions fallback banner (iOS Safari / browsers without prompt) */}
      <AnimatePresence>
        {showInstallHint && !isStandalone && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className={`pointer-events-auto mx-auto mt-2.5 flex max-w-md items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs backdrop-blur-xl ${
              theme === 'dark'
                ? 'border-white/15 bg-[#11141C]/90 text-white shadow-xl'
                : 'border-black/10 bg-white/90 text-[#121212] shadow-xl'
            }`}
          >
            <p className="leading-relaxed">
              Telefonuna uygulama olarak eklemek için tarayıcı menüsünden{' '}
              <strong className="font-semibold">Paylaş → Ana Ekrana Ekle</strong> (veya{' '}
              <strong className="font-semibold">Uygulamayı Yükle</strong>) seçeneğine dokun.
            </p>
            <button
              type="button"
              onClick={() => setShowInstallHint(false)}
              aria-label="Bilgiyi kapat"
              className="shrink-0 cursor-pointer rounded-full p-1 opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

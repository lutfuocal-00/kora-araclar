import { Search, Settings } from 'lucide-react';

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
  activeView,
  onSelectView,
  theme,
  onOpenSettings,
  onOpenSearch,
  specialBadge = '',
  specialAccent = null,
}) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:pt-5">
      {/* Outer Floating Liquid Glass Pill: Mobile (Search right) / Desktop (Tümü left + Search & Settings right) */}
      <nav
        aria-label="Ana araç çubuğu"
        className={`pointer-events-auto mx-auto grid max-w-[1160px] grid-cols-[1fr_auto_1fr] items-center rounded-full border px-2.5 py-2 backdrop-blur-xl transition-all duration-300 sm:px-3.5 ${
          theme === 'dark'
            ? 'border-white/15 bg-[#11141C]/55 shadow-[0_12px_40px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.16)]'
            : 'border-black/10 bg-white/65 shadow-[0_12px_36px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.85)]'
        }`}
      >
        {/* Left: Spacer on mobile, Tümü pill on desktop */}
        <div className="flex items-center justify-start">
          <button
            type="button"
            onClick={() => onSelectView(activeView === 'all' ? 'drum' : 'all')}
            className={`hidden h-9 cursor-pointer items-center rounded-full border px-4 text-xs font-medium transition-colors lg:inline-flex ${
              activeView === 'all'
                ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                : theme === 'dark'
                  ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                  : 'border-black/10 bg-black/5 text-[#121212] hover:bg-black/10'
            }`}
          >
            Tümü
          </button>
        </div>

        {/* Center: Logo + Kora Araçlar */}
        <button
          type="button"
          onClick={() => onSelectView('drum')}
          className="mx-auto flex min-w-0 cursor-pointer items-center justify-center gap-2 text-center"
        >
          <img
            src="/kora-logo.png"
            alt="Kora Araçlar"
            className="h-7 w-7 shrink-0 object-contain drop-shadow-[0_0_10px_rgba(255,255,255,0.22)] sm:h-8 sm:w-8"
          />
          <span className="truncate text-sm font-semibold tracking-tight text-[var(--ink-primary)] sm:text-base">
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

        {/* Right: Search (always) + Settings (desktop only, since mobile has Settings in bottom bar) */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Ara (Ctrl+K)"
              title="Ara (Ctrl+K)"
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
            onClick={onOpenSettings}
            aria-label="Ayarlar"
            title="Ayarlar"
            className={`hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full border transition-colors lg:flex ${
              theme === 'dark'
                ? 'border-white/15 bg-white/10 text-white hover:bg-white/20'
                : 'border-black/10 bg-black/5 text-[#121212] hover:bg-black/10'
            }`}
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </nav>
    </header>
  );
}

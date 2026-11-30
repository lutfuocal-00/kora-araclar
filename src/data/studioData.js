export const PARTNER_BRANDS = [
  'Nori Finans',
  'Veloce Mobilite',
  'Solis Enerji',
  'ModaLab',
  'Kinetik AI',
  'Arka Plan',
  'Mavrik Tech',
  'Zeytin & Co.',
];

export const PROJECTS = [
  {
    id: 'nori-finans',
    title: 'Nori Finans',
    subtitle: 'Yeni nesil hazine ve nakit akışı yönetim platformu',
    category: 'Ürün Tasarımı & Framer',
    year: '2026',
    client: 'Nori Teknoloji A.Ş.',
    accent: '#5B7CFA',
    gradient: 'from-[#172042] via-[#0F1322] to-[#0B0C10]',
    summary:
      'B2B finans ekiplerinin karmaşık nakit akışı verilerini saniyeler içinde okuyabilmesi için sıfırdan tasarlanan arayüz sistemi ve etkileşimli web deneyimi.',
    challenge:
      'Geleneksel kurumsal finans panelleri yoğun tablolar arasında kullanıcıyı boğuyordu. Nori, hem güven veren hem de modern bir SaaS hızına sahip bir kimlik arıyordu.',
    solution:
      'Modüler bir tasarım sistemi, gerçek zamanlı veri görselleştirme bileşenleri ve Framer üzerinde mikro-etkileşimlerle desteklenen yüksek dönüşümlü bir tanıtım sitesi kurguladık.',
    metrics: [
      { label: 'Demo Talebi Artışı', value: '%142' },
      { label: 'Ortalama Oturum', value: '4.6 dk' },
      { label: 'Sayfa Hızı Skoru', value: '99/100' },
    ],
    deliverables: ['Marka Kimliği', 'Tasarım Sistemi', 'Framer Geliştirme', '3D İkonografi'],
    mockupType: 'fintech',
  },
  {
    id: 'veloce-mobilite',
    title: 'Veloce Mobilite',
    subtitle: 'Elektrikli mikromobilite için akıllı sürüş ekosistemi',
    category: 'Marka & Web Deneyimi',
    year: '2026',
    client: 'Veloce Urban',
    accent: '#38BDF8',
    gradient: 'from-[#0F2634] via-[#0B1720] to-[#090B0E]',
    summary:
      'Avrupa ve İstanbul sokakları için geliştirilen elektrikli araçların lansman kampanyası, rezervasyon akışı ve sürücü uygulaması arayüzü.',
    challenge:
      'Donanım kalitesini ve sürüş hissiyatını dijital ekranda somutlaştırmak, ön sipariş sürecini sürtünmesiz hale getirmek.',
    solution:
      'Kaydırmaya duyarlı sinematik ürün sahneleri, koyu yüzeylerde keskin tipografik kontrast ve 3 adımlı hızlı ön sipariş deneyimi tasarladık.',
    metrics: [
      { label: 'İlk Hafta Ön Sipariş', value: '3.200+' },
      { label: 'Dönüşüm Oranı', value: '%8.4' },
      { label: 'Tasarım Ödülü', value: 'Awwwards HM' },
    ],
    deliverables: ['Lansman Sitesi', 'Mobil Uygulama UI', 'Hareketli Tasarım', 'Ön Sipariş Akışı'],
    mockupType: 'mobility',
  },
  {
    id: 'kinetik-ai',
    title: 'Kinetik AI',
    subtitle: 'Üretken yapay zeka destekli video kurgu stüdyosu',
    category: 'SaaS & Etkileşim',
    year: '2025',
    client: 'Kinetik Labs',
    accent: '#A78BFA',
    gradient: 'from-[#24183D] via-[#131021] to-[#0A0A0E]',
    summary:
      'İçerik üreticileri için tarayıcı tabanlı yapay zeka video düzenleme aracının ürün konumlandırması ve etkileşimli ürün turu.',
    challenge:
      'Yapay zeka özelliklerini soyut vaatler yerine doğrudan ziyaretçinin deneyimleyebileceği canlı bir arayüzle anlatmak.',
    solution:
      'Ana sayfaya gömülü etkileşimli zaman çizelgesi simülatörü, akıcı Framer geçişleri ve geliştirici dostu dokümantasyon arayüzü oluşturduk.',
    metrics: [
      { label: 'Aktif Bekleme Listesi', value: '28B+' },
      { label: 'Kayıt Tamamlama', value: '%64' },
      { label: 'Yatırım Turu', value: '$4.2M' },
    ],
    deliverables: ['Ürün Stratejisi', 'Etkileşimli Demo', 'React & Framer Motion', 'Tipografi Sistemi'],
    mockupType: 'ai',
  },
  {
    id: 'solis-enerji',
    title: 'Solis Enerji',
    subtitle: 'Sürdürülebilir güneş enerjisi ve şebeke zekası',
    category: 'Kurumsal Kimlik & Web',
    year: '2025',
    client: 'Solis Yenilenebilir',
    accent: '#34D399',
    gradient: 'from-[#0E2921] via-[#0B1815] to-[#090C0B]',
    summary:
      'Endüstriyel tesisler için temiz enerji dönüşümü sunan Solis’in tüm dijital varlıklarının ve karbon etki hesaplayıcısının yeniden tasarımı.',
    challenge:
      'Teknik mühendislik verilerini karar vericiler için anlaşılır, prestijli ve ikna edici bir dijital anlatıya dönüştürmek.',
    solution:
      'Editoryal tipografi, gerçek zamanlı enerji tasarrufu hesaplayıcısı ve sade veri kartlarıyla kurumun yeni yüzünü inşa ettik.',
    metrics: [
      { label: 'Kurumsal Teklif', value: '+%88' },
      { label: 'Hesaplayıcı Kullanımı', value: '14B+' },
      { label: 'Erişilebilirlik', value: 'WCAG AA' },
    ],
    deliverables: ['Kurumsal Kimlik', 'Etki Hesaplayıcı', 'Web Tasarımı', 'İçerik Mimarisi'],
    mockupType: 'energy',
  },
];

export const CAPABILITIES = [
  {
    id: 'brand',
    title: 'Marka Kimliği & Konumlandırma',
    summary:
      'Ürününüzün pazardaki sesini, görsel dilini ve tipografik karakterini tek bir tutarlı sistemde topluyoruz.',
    tags: ['Görsel Kimlik', 'Tipografi Sistemi', 'Marka Rehberi', 'Sanat Yönetimi'],
  },
  {
    id: 'web',
    title: 'Web & Etkileşim Tasarımı',
    summary:
      'Ziyaretçiyi ilk saniyede yakalayan, hikaye anlatımı güçlü ve yüksek dönüşüm odaklı web deneyimleri kurguluyoruz.',
    tags: ['UI / UX Tasarım', 'Tasarım Sistemleri', 'Prototipleme', 'Dönüşüm Optimizasyonu'],
  },
  {
    id: 'framer',
    title: 'Framer & React Geliştirme',
    summary:
      'Tasarım masasında hayal edilen her mikro-etkileşimi piksel hassasiyetiyle canlı, hızlı ve ölçeklenebilir koda dönüştürüyoruz.',
    tags: ['Framer Sites', 'React & Vite', 'Framer Motion', 'Performans (99+ Lighthouse)'],
  },
  {
    id: 'motion',
    title: 'Hareketli Grafik & Ürün Filmleri',
    summary:
      'Karmaşık yazılım özelliklerini saniyeler içinde anlatan akıcı ürün animasyonları ve lansman görselleri üretiyoruz.',
    tags: ['Mikro Etkileşimler', 'Lansman Görselleri', 'Arayüz Animasyonu', '3D Soyut Sahneler'],
  },
];

export const STUDIO_METRICS = [
  { value: '42+', label: 'Yayına Alınan Dijital Ürün' },
  { value: '14', label: 'Uluslararası Tasarım Seçkisi' },
  { value: '%96', label: 'Müşteri Devamlılık Oranı' },
];

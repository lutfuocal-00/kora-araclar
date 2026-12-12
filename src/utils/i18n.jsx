import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const LANG_STORAGE_KEY = 'kora-lang-v1';

const LanguageContext = createContext({
  lang: 'tr',
  isEn: false,
  setLang: () => {},
  toggleLang: () => {},
  L: (tr) => tr,
});

function readInitialLang() {
  if (typeof window === 'undefined') return 'tr';
  try {
    const params = new URLSearchParams(window.location.search);
    const qLang = params.get('lang');
    if (qLang === 'en' || qLang === 'tr') return qLang;
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'tr') return saved;
  } catch {
    // ignore storage errors
  }
  return 'tr';
}

export const TOOL_EN_META = {
  cyberchef: {
    name: 'CyberChef (Recipe Chain)',
    short: 'CyberChef',
    category: 'CYBERSECURITY',
    tag: 'Recipe Chain',
    desc: 'Chain Base32, Base64, Hex, XOR, ROT13, URL, and IP/URL extraction steps to decode and transform data.',
  },
  hashjwt: {
    name: 'Hash & JWT Inspector',
    short: 'Hash & JWT',
    category: 'CYBERSECURITY',
    tag: 'SHA-256 / JWT',
    desc: 'Generate SHA-256/512 digests with Web Crypto; inspect and edit JWT headers and payloads bidirectionally.',
  },
  phishing: {
    name: 'Suspicious URL / Phishing Analyzer',
    short: 'URL Analyzer',
    category: 'CYBERSECURITY',
    tag: 'Live DNS / RDAP',
    desc: 'Analyze Punycode, "@" credential traps, live DNS/RDAP domain age, and hidden redirects.',
  },
  exif: {
    name: 'Image EXIF & Metadata Cleaner',
    short: 'EXIF Cleaner',
    category: 'PRIVACY & SECURITY',
    tag: 'GPS / Metadata',
    desc: 'Inspect hidden GPS coordinates, camera, and EXIF metadata in photos and strip them in one click.',
  },
  stego: {
    name: 'Hidden Image Message (Steganography)',
    short: 'Steganography',
    category: 'PRIVACY & SECURITY',
    tag: 'AES-256 / PNG',
    desc: 'Embed AES-256 encrypted secret text inside PNG pixels or extract hidden messages from images.',
  },
  pdf: {
    name: 'PDF Merge / Split / Remove Pages',
    short: 'PDF Studio',
    category: 'DAILY UTILITY',
    tag: 'In-Browser PDF',
    desc: 'Merge, split, reorder, or delete PDF pages right on your device without uploading anything.',
  },
  secretnote: {
    name: 'Encrypted Link Note (With Photos)',
    short: 'Secret Note',
    category: 'PRIVACY & SECURITY',
    tag: 'AES-256 / URL #',
    desc: 'Encrypt notes and photos with AES-256 in the browser and generate a serverless shareable link.',
  },
  password: {
    name: 'Password Generator & Breach Check',
    short: 'Password & Leak',
    category: 'CYBERSECURITY',
    tag: 'k-Anonymity / HIBP',
    desc: 'Generate strong passwords or passphrases; safely estimate crack time and check data breaches.',
  },
  vault: {
    name: 'AES-256 File Encryption Vault',
    short: 'File Vault',
    category: 'PRIVACY & SECURITY',
    tag: 'AES-256-GCM / .kora',
    desc: 'Lock and unlock PDFs, ZIPs, or photos on your device with a password before sharing.',
  },
  currency: {
    name: 'Live Currency, Gold & Calculator',
    short: 'Currency & Gold',
    category: 'FINANCE & DAILY',
    tag: 'Live Rates / Basket',
    desc: 'Track USD, EUR, Gram, Quarter, and Full Gold rates live and calculate multi-asset baskets.',
  },
  qr: {
    name: 'QR Code Generator',
    short: 'QR Code',
    category: 'DAILY UTILITY',
    tag: 'PNG / SVG',
    desc: 'Create customizable high-resolution QR codes for links, text, or Wi-Fi networks.',
  },
  image: {
    name: 'Image Compressor',
    short: 'Image',
    category: 'DAILY UTILITY',
    tag: 'WebP / JPG',
    desc: 'Compress and resize images in your browser without sacrificing visual quality.',
  },
  color: {
    name: 'Color & Contrast Studio',
    short: 'Colors',
    category: 'DESIGN',
    tag: 'Palette / WCAG',
    desc: 'Generate harmonious color palettes and measure WCAG AA/AAA accessibility contrast.',
  },
  speedtest: {
    name: 'Internet Speed Test',
    short: 'Speed Test',
    category: 'NETWORK & CONNECTION',
    tag: 'Ping / Mbps',
    desc: 'Measure ping, jitter, download, and upload speed on a clean ad-free screen.',
  },
  drop: {
    name: 'Kora Drop (P2P Transfer)',
    short: 'Kora Drop',
    category: 'NETWORK & CONNECTION',
    tag: 'WebRTC P2P',
    desc: 'Send photos, 4K videos, and files device-to-device in original quality over Wi-Fi or a 4-digit code.',
  },
  ses: {
    name: 'Kora Ses (Instant Voice Room & Chat)',
    short: 'Kora Ses',
    category: 'NETWORK & CONNECTION',
    tag: 'WebRTC Voice',
    desc: 'Create a room with just your name—no sign-up needed. Noise-suppressed voice chat and encrypted P2P messaging.',
  },
};

export function getLocalizedTool(tool, lang) {
  if (!tool || lang !== 'en') return tool;
  const en = TOOL_EN_META[tool.id];
  return en ? { ...tool, ...en } : tool;
}

// Tüm araç ve modallar için kapsamlı TR -> EN UI sözlüğü
const EN_PHRASES = {
  'YENİ': 'NEW',
  '● Hazır': '● Ready',
  'Cihaz İçi': 'On-Device',
  'Anında': 'Instant',
  'Telefon': 'Phone',
  // Genel / Modallar
  'Kapat': 'Close',
  'Kaydet': 'Save',
  'İptal': 'Cancel',
  'Sil': 'Delete',
  'Kopyala': 'Copy',
  'Kopyalandı': 'Copied',
  'İndir': 'Download',
  'Temizle': 'Clear',
  'Gönder': 'Send',
  'Yenile': 'Refresh',
  'Geri': 'Back',
  'İleri': 'Forward',
  'Ara': 'Search',
  'Sıfırla': 'Reset',
  'Uygula': 'Apply',
  'Hazır': 'Ready',
  'Yükleniyor...': 'Loading...',
  'Bekle...': 'Please wait...',
  'Açık': 'On',
  'Kapalı': 'Off',
  'Evet': 'Yes',
  'Hayır': 'No',
  'Tamam': 'OK',
  'Anladım': 'Got it',
  'Tarayıcı İçi': 'In-Browser',
  'Ücretsiz': 'Free',
  'Reklamsız': 'Ad-Free',
  'Hata / Fikir Bildir': 'Report Bug / Idea',
  'Araç Öner': 'Suggest Tool',
  'Kora Mührü': 'Kora Seal',
  'Renkler & Tema': 'Colors & Theme',

  // Hesap & Arkadaşlar (AccountDrawer)
  'Giriş Yap': 'Sign In',
  'Hesap Oluştur': 'Create Account',
  'Çıkış Yap': 'Sign Out',
  'Kullanıcı Adı': 'Username',
  'Şifre': 'Password',
  'Profil': 'Profile',
  'Arkadaşlar': 'Friends',
  'Arkadaş Ekle': 'Add Friend',
  'Arkadaşlık İstekleri': 'Friend Requests',
  'Özel ID Kopyala': 'Copy Friend ID',
  'Mesaj Gönder': 'Send Message',
  'Sese Davet Et': 'Invite to Voice',
  'Profil Fotoğrafı': 'Profile Photo',
  'Arka Plan Rengi': 'Background Color',
  'Durumumu Gizle': 'Hide My Status',
  'Çevrimiçi': 'Online',
  'Seste': 'In Voice',
  'Şifreyi Güncelle': 'Update Password',
  'Eski Şifre': 'Current Password',
  'Yeni Şifre': 'New Password',
  'Giriş yapmak isteğe bağlıdır; tüm araçları ve ses odalarını misafir olarak da kullanabilirsin.':
    'Signing in is optional; you can use all tools and voice rooms as a guest.',

  // Kora Drop
  'Sunucusuz · DTLS': 'Serverless · DTLS',
  '1. GÖNDERİLECEKLER': '1. FILES TO SEND',
  '2. CİHAZ SEÇ': '2. SELECT DEVICE',
  'Galeri (Foto / Video)': 'Gallery (Photo / Video)',
  'Dosya Seç': 'Choose Files',
  'Hızlı metin / link...': 'Quick text / link...',
  'Farklı Ağda mısın? Oda Kodu / Link': 'Different Network? Room Code / Link',
  'Arkadaş Davet Et': 'Invite Friend',
  'Orijinal Kalite': 'Original Quality',
  'Cihaz Aranıyor...': 'Searching for Devices...',

  // Kora Ses
  'Yeni Oda Kur': 'Create New Room',
  'Odaya Katıl': 'Join Room',
  'Oda Kodu': 'Room Code',
  'Adın': 'Your Name',
  'Mikrofon İzni Ver': 'Enable Microphone',
  'Mikrofonu Aç': 'Unmute Mic',
  'Mikrofonu Kapat': 'Mute Mic',
  'Kulaklık': 'Deafen',
  'Bas-Konuş (Boşluk)': 'Push-to-Talk (Space)',
  'Görüntü': 'Video',
  'Ekran': 'Screen',
  'Efekt': 'Effects',
  'Müzik': 'Music',
  'Popup': 'Popup',
  'Çık': 'Leave',
  'Ses & Oda': 'Audio & Room',
  'Ses Tahtası': 'Soundboard',
  '+ Ses Ekle': '+ Add Sound',
  'Anlık Sohbet': 'Live Chat',
  'Mesaj veya link yaz...': 'Type a message or link...',
  'Davet': 'Invite',
  'Gürültü Azalt': 'Noise Suppression',
  'Yankı Önle': 'Echo Cancellation',
  'Oto Denge': 'Auto Gain',
  'Genel Çıkış Ses': 'Master Output Volume',
  'Mikrofon Kazancı': 'Mic Gain',

  // Araçlar içi ortak başlıklar & butonlar
  'Girdi': 'Input',
  'Çıktı': 'Output',
  'İşlem': 'Process',
  'Analiz Et': 'Analyze',
  'Oluştur': 'Generate',
  'Şifrele': 'Encrypt',
  'Çöz': 'Decrypt',
  'Sıkıştır': 'Compress',
  'Birleştir': 'Merge',
  'Böl': 'Split',
  'Testi Başlat': 'Start Test',
  'İndirme': 'Download',
  'Yükleme': 'Upload',
  'Gecikme (Ping)': 'Latency (Ping)',
  'Parola Üret': 'Generate Password',
  'Sızıntı Kontrolü': 'Breach Check',
  'Meta Verileri Temizle': 'Clean Metadata',
  'Dosya Seç veya Sürükle': 'Select or Drop File',
  'Fotoğraf Seç': 'Select Photo',
  'PDF Seç': 'Select PDF',
  'QR Kod Oluştur': 'Generate QR Code',
  'Döviz & Altın': 'Currency & Gold',
};

const origTextMap = new WeakMap();
const origAttrMap = new WeakMap();
const translatedTextNodes = new WeakSet();
const translatedAttrEls = new WeakSet();
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'NOSCRIPT']);

function translateTextValue(raw, lang) {
  if (!raw || typeof raw !== 'string') return raw;
  const trimmed = raw.trim();
  if (!trimmed) return raw;
  if (lang === 'en') {
    const mapped = EN_PHRASES[trimmed];
    if (mapped) {
      return raw.replace(trimmed, mapped);
    }
  }
  return raw;
}

function applyDomTranslation(root, lang) {
  if (!root || typeof document === 'undefined') return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  let node = walker.nextNode();
  while (node) {
    const parent = node.parentElement;
    if (parent && !SKIP_TAGS.has(parent.tagName) && !parent.closest('[data-no-translate]')) {
      if (lang === 'tr') {
        if (translatedTextNodes.has(node) && origTextMap.has(node)) {
          const orig = origTextMap.get(node);
          if (node.nodeValue !== orig) node.nodeValue = orig;
          translatedTextNodes.delete(node);
        }
      } else {
        const cur = node.nodeValue;
        const nextVal = translateTextValue(cur, 'en');
        if (nextVal !== cur) {
          if (!origTextMap.has(node)) origTextMap.set(node, cur);
          node.nodeValue = nextVal;
          translatedTextNodes.add(node);
        }
      }
    }
    node = walker.nextNode();
  }

  const els = root.querySelectorAll ? root.querySelectorAll('[placeholder],[title],[aria-label]') : [];
  for (const el of els) {
    if (el.closest('[data-no-translate]')) continue;
    if (lang === 'tr') {
      if (translatedAttrEls.has(el) && origAttrMap.has(el)) {
        const orig = origAttrMap.get(el);
        for (const [key, attr] of [
          ['placeholder', 'placeholder'],
          ['title', 'title'],
          ['ariaLabel', 'aria-label'],
        ]) {
          if (orig[key] && el.getAttribute(attr) !== orig[key]) {
            el.setAttribute(attr, orig[key]);
          }
        }
        translatedAttrEls.delete(el);
      }
    } else {
      for (const [key, attr] of [
        ['placeholder', 'placeholder'],
        ['title', 'title'],
        ['ariaLabel', 'aria-label'],
      ]) {
        const cur = el.getAttribute(attr);
        if (!cur) continue;
        const nextVal = translateTextValue(cur, 'en');
        if (nextVal !== cur) {
          const prevOrig = origAttrMap.get(el) || {};
          if (!prevOrig[key]) {
            origAttrMap.set(el, { ...prevOrig, [key]: cur });
          }
          el.setAttribute(attr, nextVal);
          translatedAttrEls.add(el);
        }
      }
    }
  }
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(readInitialLang);

  const setLang = useCallback((next) => {
    const valid = next === 'en' ? 'en' : 'tr';
    setLangState(valid);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, valid);
    } catch {
      // ignore
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLang(lang === 'en' ? 'tr' : 'en');
  }, [lang, setLang]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    document.documentElement.lang = lang;

    applyDomTranslation(document.body, lang);
    if (lang !== 'en') return undefined;

    let rafId = 0;
    const observer = new MutationObserver(() => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        applyDomTranslation(document.body, 'en');
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [lang]);

  const L = useCallback((trText, enText) => (lang === 'en' ? enText : trText), [lang]);

  const value = useMemo(
    () => ({ lang, isEn: lang === 'en', setLang, toggleLang, L }),
    [lang, setLang, toggleLang, L]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

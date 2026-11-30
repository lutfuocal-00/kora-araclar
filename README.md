# Kora Araçlar

**Reklamsız, hızlı ve gizlilik odaklı tarayıcı içi dijital araçlar atölyesi.**

Canlı Site: **[kora-araclar.vercel.app](https://kora-araclar.vercel.app)**

---

## Özellikler & Araçlar

Tüm araçlar doğrudan tarayıcında çalışır; dosyaların ve verilerin sunucuya yüklenmez.

| Araç | Açıklama | Doğrudan Bağlantı |
| :--- | :--- | :--- |
| **Siber Şef** | Base64, URL, Hex, ROT13, AES ve zincirleme veri dönüştürme | [Aç](https://kora-araclar.vercel.app/siber-sef) |
| **Hash & JWT** | SHA-256/512, MD5, HMAC üretimi ve JWT çözümleme | [Aç](https://kora-araclar.vercel.app/hash-jwt) |
| **URL İnceleme** | Şüpheli link, Punycode, yönlendirme ve parametre analizi | [Aç](https://kora-araclar.vercel.app/url-inceleme) |
| **EXIF Silici** | Fotoğraflardan konum (GPS), cihaz ve kamera meta verilerini temizleme | [Aç](https://kora-araclar.vercel.app/exif-silici) |
| **QR Kod** | Özelleştirilebilir, reklamsız yüksek çözünürlüklü QR kod üretici | [Aç](https://kora-araclar.vercel.app/qr-kod) |
| **Görsel Sıkıştırıcı** | Kalite kaybını kontrol ederek tarayıcı içinde görsel küçültme | [Aç](https://kora-araclar.vercel.app/gorsel-sikistirici) |
| **Renk Paleti** | HEX, RGB, HSL dönüşümü, kontrast ve palet çıkarımı | [Aç](https://kora-araclar.vercel.app/renk-paleti) |
| **Hız Testi** | Anlık indirme, gecikme (ping) ve bağlantı hızı ölçümü | [Aç](https://kora-araclar.vercel.app/hiz-testi) |

---

## Neden Açık Kaynak?

Gizlilik araçlarında güven şeffaflıkla başlar. Bu deponun açık kaynak olması sayesinde her aracın gerçekten tarayıcı içinde (client-side) çalıştığını ve verilerinin üçüncü taraflara gönderilmediğini doğrudan kaynak kodundan doğrulayabilirsin.

## Teknolojiler

- **Frontend:** React, Vite, Tailwind CSS
- **Dağıtım & API:** Vercel Serverless Functions
- **Mobil / PWA:** Manifest + Service Worker desteği

## Yerelde Çalıştırma

```bash
npm install
npm run dev
```

Üretim derlemesi için:

```bash
npm run build
```

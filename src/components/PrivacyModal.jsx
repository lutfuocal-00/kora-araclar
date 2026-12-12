import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, X } from 'lucide-react';
import { useLanguage } from '../utils/i18n.jsx';

export default function PrivacyModal({ open, onClose }) {
  const { L } = useLanguage();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="privacy-modal-title"
            className="relative max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-6 text-[var(--ink-primary)] shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <h2 id="privacy-modal-title" className="text-base font-semibold sm:text-lg">
                    {L('Gizlilik & KVKK Aydınlatma Metni', 'Privacy Policy & Data Transparency')}
                  </h2>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {L('Kora Araçlar — Şeffaf Veri ve Kullanım Koşulları', 'Kora Tools — Transparent Data & Terms of Use')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={L('Kapat', 'Close')}
                className="cursor-pointer rounded-full border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-xs leading-relaxed text-[var(--ink-muted)] sm:text-[13px]">
              <section>
                <h3 className="font-semibold text-[var(--ink-primary)]">
                  {L('1. Tarayıcı İçi (İstemci Taraflı) Çalışma', '1. Client-Side (In-Browser) Processing')}
                </h3>
                <p className="mt-1">
                  {L(
                    'PDF düzenleme, AES-256 dosya şifreleme, görsel sıkıştırma, EXIF silme, steganografi ve QR kod üretimi gibi araçların tamamı doğrudan cihazınızın tarayıcısında çalışır; seçtiğiniz dosya veya görseller sunucularımıza yüklenmez. Kora Drop (P2P) aracında ise gönderdiğiniz fotoğraf, 4K video ve dosyalar sunucuya hiç uğramadan WebRTC (DTLS) ile doğrudan cihazdan cihaza orijinal kalitede aktarılır; sunucu yalnızca iki cihazı tanıştıran birkaç KB\'lık bağlantı sinyalini taşır.',
                    'Tools such as PDF editing, AES-256 file encryption, image compression, EXIF removal, steganography, and QR code generation run entirely in your browser; your files are never uploaded to our servers. With Kora Drop (P2P), photos, 4K videos, and files are transferred directly device-to-device via WebRTC (DTLS) in original quality; the server only relays lightweight signaling packets to pair devices.'
                  )}
                </p>
              </section>

              <section>
                <h3 className="font-semibold text-[var(--ink-primary)]">
                  {L('2. İşlenen Teknik ve Anonim Veriler (6698 Sayılı KVKK)', '2. Technical & Anonymous Data')}
                </h3>
                <p className="mt-1">
                  {L(
                    'Sitemizdeki araçları üyelik açmadan kullanabilirsiniz. İsteğe bağlı olarak hesap oluşturduğunuzda ise kullanıcı adı, özel arkadaşlık ID\'si, profil görseli ve çevrimiçi durumu yalnızca arkadaşlık/davet ve platform güvenliği amacıyla işlenir; şifreler tek yönlü kriptografik özet (scrypt hash) ile saklanır. Sesli görüşmeler sunucu tarafından kaydedilmez veya dinlenmez; özel mesaj (DM) içerikleri yöneticiler tarafından görüntülenmez. Ziyaretçi ve arama istatistikleri kimliksiz anonim sayaçlar olarak tutulur.',
                    'All tools can be used without an account. If you optionally create an account, your username, friend ID, avatar, and online status are used solely for friend invites and platform security; passwords are stored as one-way scrypt hashes. Voice calls are never recorded or monitored, and private DMs are not readable by admins. Analytics rely on anonymous counters.'
                  )}
                </p>
              </section>

              <section>
                <h3 className="font-semibold text-[var(--ink-primary)]">
                  {L('3. Yerel Yazı Tipleri ve Üçüncü Parti İstekler', '3. Local Fonts & Third-Party Requests')}
                </h3>
                <p className="mt-1">
                  {L(
                    'Yazı tipleri doğrudan kendi sunucumuzdan sunulur; sayfa açılışında harici font CDN\'lerine istek gönderilmez. Parola Sızıntı Kontrolü (yalnızca SHA-1 özetinin ilk 5 karakteri), Şüpheli URL İnceleme (DNS/RDAP) ve Hız Testi araçları ise yalnızca siz çalıştırdığınızda ilgili teknik sorguyu gerçekleştirir.',
                    'Fonts are self-hosted with zero external font CDN calls on load. Password Breach Check (k-Anonymity SHA-1 prefix only), URL Analyzer (DNS/RDAP), and Speed Test only perform network queries when you explicitly run them.'
                  )}
                </p>
              </section>

              <section>
                <h3 className="font-semibold text-[var(--ink-primary)]">
                  {L('4. Bilgilendirme ve Sorumluluk Reddi', '4. Disclaimer')}
                </h3>
                <p className="mt-1">
                  {L(
                    'Canlı döviz ve altın hesaplayıcı verileri yalnızca bilgilendirme amaçlıdır, yatırım tavsiyesi niteliği taşımaz. Öneri panosuna gönderilen içerikler moderasyon onayından sonra yayınlanır. Gizlilik veya içerik kaldırma talepleriniz için araç ekranlarındaki "Hata / Fikir Bildir" veya üst menüdeki "Öner" alanını kullanabilirsiniz.',
                    'Live currency and gold rates are for informational purposes only and do not constitute financial advice. For privacy or content removal requests, use "Report Bug / Idea" or the suggestion board.'
                  )}
                </p>
              </section>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-full bg-[var(--ink-primary)] px-5 py-2 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90"
              >
                {L('Anladım', 'Got it')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

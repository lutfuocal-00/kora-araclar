import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, X } from 'lucide-react';

export default function PrivacyModal({ open, onClose }) {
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
                    Gizlilik &amp; KVKK Aydınlatma Metni
                  </h2>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Kora Araçlar — Şeffaf Veri ve Kullanım Koşulları
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="cursor-pointer rounded-full border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-xs leading-relaxed text-[var(--ink-muted)] sm:text-[13px]">
              <section>
                <h3 className="font-semibold text-[var(--ink-primary)]">
                  1. Tarayıcı İçi (İstemci Taraflı) Çalışma
                </h3>
                <p className="mt-1">
                  PDF düzenleme, AES-256 dosya şifreleme, görsel sıkıştırma, EXIF silme, steganografi ve QR kod üretimi gibi araçların tamamı doğrudan cihazınızın tarayıcısında çalışır; seçtiğiniz dosya veya görseller sunucularımıza yüklenmez. <strong>Kora Drop (P2P)</strong> aracında ise gönderdiğiniz fotoğraf, 4K video ve dosyalar sunucuya hiç uğramadan WebRTC (DTLS) ile doğrudan cihazdan cihaza orijinal kalitede aktarılır; sunucu yalnızca iki cihazı tanıştıran birkaç KB&apos;lık bağlantı sinyalini taşır.
                </p>
              </section>

              <section>
                <h3 className="font-semibold text-[var(--ink-primary)]">
                  2. İşlenen Teknik ve Anonim Veriler (6698 Sayılı KVKK)
                </h3>
                <p className="mt-1">
                  Sitemizdeki araçları üyelik açmadan kullanabilirsiniz. İsteğe bağlı olarak hesap oluşturduğunuzda ise kullanıcı adı, özel arkadaşlık ID&apos;si, profil görseli ve çevrimiçi durumu yalnızca arkadaşlık/davet ve platform güvenliği amacıyla işlenir; şifreler tek yönlü kriptografik özet (scrypt hash) ile saklanır. Sesli görüşmeler sunucu tarafından kaydedilmez veya dinlenmez; özel mesaj (DM) içerikleri yöneticiler tarafından görüntülenmez. Ziyaretçi ve arama istatistikleri kimliksiz anonim sayaçlar olarak tutulur.
                </p>
              </section>

              <section>
                <h3 className="font-semibold text-[var(--ink-primary)]">
                  3. Yerel Yazı Tipleri ve Üçüncü Parti İstekler
                </h3>
                <p className="mt-1">
                  Yazı tipleri doğrudan kendi sunucumuzdan sunulur; sayfa açılışında harici font CDN&apos;lerine istek gönderilmez. Parola Sızıntı Kontrolü (yalnızca SHA-1 özetinin ilk 5 karakteri), Şüpheli URL İnceleme (DNS/RDAP) ve Hız Testi araçları ise yalnızca siz çalıştırdığınızda ilgili teknik sorguyu gerçekleştirir.
                </p>
              </section>

              <section>
                <h3 className="font-semibold text-[var(--ink-primary)]">
                  4. Bilgilendirme ve Sorumluluk Reddi
                </h3>
                <p className="mt-1">
                  Canlı döviz ve altın hesaplayıcı verileri yalnızca bilgilendirme amaçlıdır, yatırım tavsiyesi niteliği taşımaz. Öneri panosuna gönderilen içerikler moderasyon onayından sonra yayınlanır. Gizlilik veya içerik kaldırma talepleriniz için araç ekranlarındaki &ldquo;Hata / Fikir Bildir&rdquo; veya üst menüdeki &ldquo;Öner&rdquo; alanını kullanabilirsiniz.
                </p>
              </section>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-full bg-[var(--ink-primary)] px-5 py-2 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90"
              >
                Anladım
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

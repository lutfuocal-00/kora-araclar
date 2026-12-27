import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, X } from 'lucide-react';

const PROJECT_TYPES = [
  'Web & Framer Sitesi',
  'Marka Kimliği',
  'SaaS Ürün Tasarımı',
  'Tasarım Sistemi',
];

const BUDGETS = ['₺75B – ₺150B', '₺150B – ₺300B', '₺300B+'];

export default function ContactModal({ open, onClose }) {
  const [selectedType, setSelectedType] = useState(PROJECT_TYPES[0]);
  const [selectedBudget, setSelectedBudget] = useState(BUDGETS[1]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  const resetAndClose = () => {
    setSubmitted(false);
    setName('');
    setEmail('');
    setNotes('');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={resetAndClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Proje Teklifi Formu"
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 16 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg rounded-3xl border border-white/12 bg-[#111116] p-6 shadow-2xl sm:p-8"
          >
            <button
              type="button"
              onClick={resetAndClose}
              aria-label="Kapat"
              className="absolute top-5 right-5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/12 text-[#A1A1B2] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            {submitted ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
                <h3 className="mt-4 text-2xl font-semibold text-white">
                  Talebiniz Alındı
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#9A9AA8]">
                  Teşekkürler {name || 'değerli iş ortağımız'}. Ekibimiz{' '}
                  <span className="text-white">{selectedType}</span> kapsamını
                  inceleyip 24 saat içinde sizinle iletişime geçecek.
                </p>
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="mt-6 cursor-pointer rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#070709]"
                >
                  Tamam
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <h3 className="text-2xl font-semibold tracking-tight text-white">
                    Projenizi Anlatın
                  </h3>
                  <p className="mt-1 text-sm text-[#9A9AA8]">
                    Kısa ön görüşme için temel bilgileri paylaşmanız yeterli.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B4B4C2]">
                    Proje Kapsamı
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {PROJECT_TYPES.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setSelectedType(type)}
                        className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          selectedType === type
                            ? 'border-[#5B7CFA] bg-[#5B7CFA]/20 text-white'
                            : 'border-white/10 bg-white/[0.03] text-[#9A9AA8] hover:text-white'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B4B4C2]">
                    Tahmini Bütçe
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {BUDGETS.map((budget) => (
                      <button
                        key={budget}
                        type="button"
                        onClick={() => setSelectedBudget(budget)}
                        className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          selectedBudget === budget
                            ? 'border-[#5B7CFA] bg-[#5B7CFA]/20 text-white'
                            : 'border-white/10 bg-white/[0.03] text-[#9A9AA8] hover:text-white'
                        }`}
                      >
                        {budget}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#B4B4C2]">
                      Ad Soyad
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Deniz Yılmaz"
                      className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-white placeholder-[#5B5B6B] focus:border-[#5B7CFA] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#B4B4C2]">
                      E-posta
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="deniz@marka.com"
                      className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-white placeholder-[#5B5B6B] focus:border-[#5B7CFA] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B4B4C2]">
                    Kısa Not
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Hedefleriniz, zaman planınız veya ilham aldığınız örnekler..."
                    className="mt-1.5 w-full resize-none rounded-xl border border-white/12 bg-[#0A0A0E] px-3.5 py-2.5 text-sm text-white placeholder-[#5B5B6B] focus:border-[#5B7CFA] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full cursor-pointer rounded-full bg-[#5B7CFA] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#6E8BFB]"
                >
                  Görüşme Talebi Gönder
                </button>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { ArrowUpRight } from 'lucide-react';

export default function Footer({ onOpenContact }) {
  return (
    <footer className="border-t border-white/10 bg-[#08080B]">
      {/* High-Impact CTA Banner */}
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="relative overflow-hidden rounded-3xl border border-white/12 bg-gradient-to-br from-[#161B2E] via-[#101016] to-[#0B0B0F] p-8 sm:p-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#5B7CFA]/20 blur-3xl"
          />
          <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div>
              <p className="text-sm font-medium text-[#8EA6FF]">
                Yeni Proje Başlatın
              </p>
              <h2 className="mt-3 max-w-2xl font-sans text-3xl font-semibold tracking-tight text-white sm:text-5xl">
                Bir sonraki büyük fikrinizi birlikte inşa edelim.
              </h2>
            </div>

            <button
              type="button"
              onClick={onOpenContact}
              className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-[#070709] transition-all hover:bg-[#E4E7F5] active:scale-[0.98]"
            >
              Tanışma Toplantısı Ayarla
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Footer Bottom Grid */}
        <div className="mt-16 grid gap-10 border-t border-white/8 pt-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#5B7CFA] text-xs font-bold text-white">
                K
              </span>
              <span className="text-sm font-semibold text-white">Kora Stüdyo</span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#8E8E9E]">
              Kemankeş Karamustafapaşa Mah. Mumhane Cad. No: 42, Karaköy, İstanbul
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-white uppercase">
              Bağlantılar
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#8E8E9E]">
              <li>
                <a href="#isler" className="hover:text-white">
                  Seçili İşler
                </a>
              </li>
              <li>
                <a href="#yetenekler" className="hover:text-white">
                  Yetenekler
                </a>
              </li>
              <li>
                <a href="#yaklasim" className="hover:text-white">
                  Yaklaşım
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-white uppercase">
              İletişim
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[#8E8E9E]">
              <li>
                <a href="mailto:merhaba@kora.studio" className="hover:text-white">
                  merhaba@kora.studio
                </a>
              </li>
              <li>
                <a
                  href="https://instagram.com"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white"
                >
                  Instagram
                </a>
              </li>
              <li>
                <a
                  href="https://x.com"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white"
                >
                  X (Twitter)
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-4 border-t border-white/8 pt-6 text-xs text-[#6F6F80] sm:flex-row">
          <span>© 2026 Kora Stüdyo. Tüm hakları saklıdır.</span>
          <span>Framer estetiğiyle İstanbul’da tasarlandı.</span>
        </div>
      </div>
    </footer>
  );
}

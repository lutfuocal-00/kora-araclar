import { PARTNER_BRANDS } from '../data/studioData';

export default function ClientsMarquee() {
  const repeated = [...PARTNER_BRANDS, ...PARTNER_BRANDS];

  return (
    <section className="border-y border-white/8 bg-[#0A0A0D] py-8">
      <div className="mx-auto mb-5 max-w-6xl px-4 sm:px-6">
        <p className="text-xs font-medium tracking-wide text-[#7E7E8F]">
          Birlikte çalıştığımız yenilikçi ekiplerden bazıları
        </p>
      </div>

      <div className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-gradient-to-r from-[#0A0A0D] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 bg-gradient-to-l from-[#0A0A0D] to-transparent"
        />

        <div className="animate-marquee flex items-center gap-12 px-6">
          {repeated.map((brand, idx) => (
            <span
              key={`${brand}-${idx}`}
              className="shrink-0 text-lg font-semibold tracking-tight text-white/40 transition-colors hover:text-white/80 sm:text-xl"
            >
              {brand}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

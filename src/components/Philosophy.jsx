import { STUDIO_METRICS } from '../data/studioData';

export default function Philosophy() {
  return (
    <section id="yaklasim" className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
      <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <p className="text-sm font-medium text-[#8EA6FF]">Stüdyo Yaklaşımı</p>
          <h2 className="mt-3 font-serif text-3xl leading-snug font-normal text-white sm:text-5xl">
            “İyi tasarım sadece nasıl göründüğü değil, kullanıcının kendini
            nasıl hissettiğidir.”
          </h2>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#A1A1B2]">
            Karaköy’deki stüdyomuzda kalabalık ajans hiyerarşileri yerine küçük,
            kıdemli ekiplerle çalışıyoruz. Her marka için şablonlardan uzak,
            amaca özel tipografi, hareket dili ve yüksek performanslı dijital
            ürünler geliştiriyoruz.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
          {STUDIO_METRICS.map((metric) => (
            <div
              key={metric.label}
              className="rounded-2xl border border-white/10 bg-[#101015] p-6"
            >
              <div className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                {metric.value}
              </div>
              <div className="mt-1 text-sm text-[#9A9AA8]">{metric.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

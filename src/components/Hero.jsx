import { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowDownRight, Layers, Sparkles, Zap } from 'lucide-react';

const CANVAS_TABS = [
  {
    id: 'system',
    label: 'Tasarım Sistemi',
    icon: Layers,
    metric: '128 Bileşen · Sıfır Tutarsızlık',
    headline: 'Ölçeklenebilir Arayüz Mimarisi',
    description:
      'Her ekran boyutunda aynı görsel keskinliği koruyan modüler token ve bileşen kütüphaneleri.',
    bars: [88, 64, 96, 72],
  },
  {
    id: 'motion',
    label: 'Etkileşim Fiziği',
    icon: Sparkles,
    metric: '60 FPS · Yay Dinamiği',
    headline: 'Doğal Hisseden Geçişler',
    description:
      'Kullanıcının dokunuşuna anında yanıt veren, Framer tabanlı akıcı mikro-etkileşimler.',
    bars: [76, 94, 82, 91],
  },
  {
    id: 'speed',
    label: 'Canlı Performans',
    icon: Zap,
    metric: '99 Lighthouse · <0.8s LCP',
    headline: 'Hızdan Ödün Vermeyen Estetik',
    description:
      'Sinematik görselleri ve animasyonları milisaniyeler içinde yükleyen temiz üretim kodu.',
    bars: [99, 97, 98, 95],
  },
];

export default function Hero({ onOpenContact }) {
  const stageRef = useRef(null);
  const [activeTab, setActiveTab] = useState(CANVAS_TABS[0]);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start end', 'end start'],
  });

  const scale = useTransform(scrollYProgress, [0, 0.45], [0.94, 1]);
  const rotateX = useTransform(scrollYProgress, [0, 0.45], [6, 0]);

  return (
    <section className="relative overflow-hidden pt-32 pb-20 sm:pt-40 sm:pb-28">
      {/* Ambient Radial Studio Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -z-10 h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(91,124,250,0.20)_0%,rgba(91,124,250,0.05)_45%,transparent_72%)] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="studio-grain pointer-events-none absolute inset-0 -z-10 opacity-45"
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Top Availability Pill */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mb-8 inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs text-[#C7C7D4]"
        >
          <span className="h-2 w-2 rounded-full bg-[#5B7CFA] shadow-[0_0_10px_#5B7CFA]" />
          2026 Q4 için 2 yeni proje kontenjanı açık
        </motion.div>

        {/* Display Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-4xl font-sans text-4xl leading-[1.05] font-semibold tracking-[-0.035em] text-white sm:text-6xl lg:text-[4.5rem]"
        >
          Dijital dünyada iz bırakan deneyimler tasarlıyoruz.
        </motion.h1>

        {/* Subheadline & Actions */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
          className="mt-8 flex flex-col justify-between gap-8 border-t border-white/10 pt-8 lg:flex-row lg:items-end"
        >
          <p className="max-w-xl text-base leading-relaxed text-[#A1A1B2] sm:text-lg">
            Kora Stüdyo; teknoloji girişimleri ve cesur markalar için Framer
            akıcılığında web siteleri, tasarım sistemleri ve yüksek dönüşümlü
            dijital ürünler inşa eden bağımsız tasarım stüdyosudur.
          </p>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <a
              href="#isler"
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#5B7CFA] px-6 py-3 text-sm font-semibold text-white shadow-[0_0_30px_rgba(91,124,250,0.35)] transition-all hover:bg-[#6E8BFB] active:scale-[0.98]"
            >
              Seçili İşleri Gör
              <ArrowDownRight className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={onOpenContact}
              className="shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-white/14 bg-white/[0.03] px-6 py-3 text-sm font-medium text-white transition-colors hover:border-white/25 hover:bg-white/[0.08]"
            >
              Ücretsiz Ön Görüşme
            </button>
          </div>
        </motion.div>

        {/* Interactive Framer-Style Studio Stage */}
        <div ref={stageRef} className="mt-16 [perspective:1200px] sm:mt-20">
          <motion.div
            style={{ scale, rotateX }}
            className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#101015] p-4 shadow-[0_30px_90px_rgba(0,0,0,0.65)] sm:p-6"
          >
            {/* Stage Window Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="ml-2 text-xs text-[#7F7F90]">
                  kora-studio-canvas.framer
                </span>
              </div>

              {/* Interactive Tab Switcher */}
              <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-white/8 bg-[#0A0A0E] p-1">
                {CANVAS_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab.id === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`relative flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        isActive ? 'text-white' : 'text-[#8E8E9E] hover:text-white'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="heroCanvasTab"
                          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                          className="absolute inset-0 rounded-full bg-[#1F2437]"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5 text-[#8EA6FF]" />
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stage Content */}
            <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6 lg:p-4">
                <span className="inline-block rounded-md bg-[#5B7CFA]/15 px-2.5 py-1 text-xs font-medium text-[#8EA6FF]">
                  {activeTab.metric}
                </span>
                <h2 className="mt-4 font-serif text-3xl leading-tight font-normal text-white sm:text-4xl">
                  {activeTab.headline}
                </h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-[#9A9AA8] sm:text-base">
                  {activeTab.description}
                </p>
              </div>

              {/* Live Animated UI Mockup */}
              <div className="lg:col-span-6">
                <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#161926] via-[#111218] to-[#0B0B0F] p-5">
                  <div className="flex items-center justify-between text-xs text-[#8E8E9E]">
                    <span>Stüdyo Kalite Endeksi</span>
                    <span className="font-semibold text-white">Canlı Önizleme</span>
                  </div>

                  <div className="mt-6 space-y-3.5">
                    {activeTab.bars.map((val, idx) => (
                      <div key={activeTab.id + idx} className="space-y-1.5">
                        <div className="flex justify-between text-xs text-[#A1A1B2]">
                          <span>
                            {['Görsel Hiyerarşi', 'Tepki Süresi', 'Etkileşim Akışı', 'Kod Temizliği'][idx]}
                          </span>
                          <span className="font-medium text-white">%{val}</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-white/6">
                          <motion.div
                            key={`${activeTab.id}-${idx}`}
                            initial={{ width: 0 }}
                            animate={{ width: `${val}%` }}
                            transition={{
                              duration: 0.6,
                              delay: idx * 0.07,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="h-full rounded-full bg-gradient-to-r from-[#5B7CFA] to-[#94AEFF]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

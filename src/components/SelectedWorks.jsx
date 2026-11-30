import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { PROJECTS } from '../data/studioData';

function ProjectVisual({ type, accent }) {
  if (type === 'fintech') {
    return (
      <div className="relative flex h-full w-full items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-2xl border border-white/12 bg-[#0E111B]/90 p-5 shadow-2xl">
          <div className="flex items-center justify-between text-xs text-[#8E8E9E]">
            <span>Hazine Akışı</span>
            <span className="rounded-full bg-[#5B7CFA]/20 px-2 py-0.5 text-[11px] text-[#8EA6FF]">
              +24.8%
            </span>
          </div>
          <div className="mt-3 text-2xl font-semibold tracking-tight text-white">
            ₺14.820.400
          </div>
          <div className="mt-5 flex items-end gap-2 h-20">
            {[42, 65, 52, 78, 60, 92, 85].map((h, i) => (
              <div
                key={i}
                style={{ height: `${h}%` }}
                className={`flex-1 rounded-t-md ${
                  i === 5 ? 'bg-[#5B7CFA]' : 'bg-white/12'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (type === 'mobility') {
    return (
      <div className="relative flex h-full w-full items-center justify-center p-6">
        <div className="relative w-full max-w-sm rounded-2xl border border-white/12 bg-[#0B141C]/90 p-5 shadow-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#8E8E9E]">Veloce S1 · Menzil</span>
            <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-semibold text-white">118 km</span>
            <span className="text-xs text-[#38BDF8]">Eko Modu</span>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {['Şarj %92', '0-45 km/s', 'GPS Aktif'].map((item) => (
              <div
                key={item}
                className="whitespace-nowrap rounded-lg border border-white/8 bg-white/[0.03] px-2 py-2 text-center text-[11px] text-[#C7C7D4]"
              >
                {item}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (type === 'ai') {
    return (
      <div className="relative flex h-full w-full items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-2xl border border-white/12 bg-[#141022]/90 p-5 shadow-2xl">
          <div className="flex items-center justify-between text-xs text-[#A1A1B2]">
            <span>Zaman Çizelgesi · AI Kurgu</span>
            <span className="text-[#A78BFA]">00:14:22</span>
          </div>
          <div className="mt-4 space-y-2.5">
            <div className="flex gap-1.5">
              <div className="h-7 w-2/5 rounded-md bg-[#A78BFA]/35 border border-[#A78BFA]/50" />
              <div className="h-7 w-3/5 rounded-md bg-white/10" />
            </div>
            <div className="flex gap-1.5">
              <div className="h-5 w-1/4 rounded-md bg-white/10" />
              <div className="h-5 w-2/4 rounded-md bg-[#A78BFA]/20 border border-[#A78BFA]/40" />
              <div className="h-5 w-1/4 rounded-md bg-white/10" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-white/12 bg-[#0B1714]/90 p-5 shadow-2xl">
        <div className="flex items-center justify-between text-xs text-[#8E8E9E]">
          <span>Yıllık Karbon Azaltımı</span>
          <span style={{ color: accent }} className="font-medium">
            Canlı Şebeke
          </span>
        </div>
        <div className="mt-3 text-3xl font-semibold text-white">4.280 Ton</div>
        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-4/5 rounded-full bg-[#34D399]" />
        </div>
        <div className="mt-3 flex justify-between text-[11px] text-[#8E8E9E]">
          <span>Güneş Verimi: %94</span>
          <span>12 Tesis Aktif</span>
        </div>
      </div>
    </div>
  );
}

export default function SelectedWorks({ onSelectProject }) {
  return (
    <section id="isler" className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="text-sm font-medium text-[#8EA6FF]">Seçili İşler</p>
          <h2 className="mt-2 font-sans text-3xl font-semibold tracking-tight text-white sm:text-5xl">
            Fikirden yayına, ölçülebilir etki.
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-[#9A9AA8] sm:text-base">
          Her proje; marka stratejisi, özgün tipografi ve akıcı mühendislik
          disiplininin birleşimiyle sıfırdan üretilir.
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {PROJECTS.map((project, index) => (
          <motion.article
            key={project.id}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5, delay: index * 0.06 }}
            onClick={() => onSelectProject(project)}
            className="group cursor-pointer overflow-hidden rounded-3xl border border-white/10 bg-[#101015] transition-colors hover:border-white/20"
          >
            {/* Visual Canvas */}
            <div
              className={`relative h-64 overflow-hidden bg-gradient-to-br ${project.gradient} sm:h-72`}
            >
              <div className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                <ProjectVisual type={project.mockupType} accent={project.accent} />
              </div>

              <div className="absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white opacity-80 backdrop-blur-md transition-all group-hover:scale-105 group-hover:bg-white group-hover:text-black">
                <ArrowUpRight className="h-4 w-4" />
              </div>
            </div>

            {/* Card Meta */}
            <div className="p-6 sm:p-7">
              <div className="flex items-center justify-between text-xs text-[#8E8E9E]">
                <span>{project.category}</span>
                <span>{project.year}</span>
              </div>
              <h3 className="mt-2.5 text-2xl font-semibold tracking-tight text-white">
                {project.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#A1A1B2]">
                {project.subtitle}
              </p>
            </div>
          </motion.article>
        ))}
      </div>
    </section>
  );
}

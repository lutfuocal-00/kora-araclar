import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Minus } from 'lucide-react';
import { CAPABILITIES } from '../data/studioData';

export default function Capabilities() {
  const [openId, setOpenId] = useState(CAPABILITIES[0].id);

  return (
    <section
      id="yetenekler"
      className="border-y border-white/8 bg-[#0B0B0E] py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-[#8EA6FF]">Yeteneklerimiz</p>
            <h2 className="mt-2 font-sans text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Stratejiden canlı koda tek çatı altında.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#9A9AA8] sm:text-base">
              Tasarım ve geliştirme ekiplerini ayırmıyoruz. Aynı masada üretiyor,
              her detayı Framer hızında test edip yayına alıyoruz.
            </p>
          </div>

          <div className="divide-y divide-white/10 border-y border-white/10 lg:col-span-7">
            {CAPABILITIES.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id} className="py-5">
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 text-left"
                  >
                    <span className="text-lg font-medium text-white sm:text-xl">
                      {item.title}
                    </span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 text-[#C7C7D4]">
                      {isOpen ? (
                        <Minus className="h-4 w-4" />
                      ) : (
                        <Plus className="h-4 w-4" />
                      )}
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#9A9AA8]">
                          {item.summary}
                        </p>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {item.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-[#D2D2DC]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

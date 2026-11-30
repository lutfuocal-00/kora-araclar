import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ABOUT_FACTS, ABOUT_PROCESS } from '../data/mutoscopeData';
import CircularBadge from './CircularBadge';

export function MutoscopeFooter({ onOpenContact }) {
  const istanbulTime = new Date().toLocaleTimeString('tr-TR', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <footer className="mt-24 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50">
      <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 sm:py-20">
        <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div className="flex items-center gap-6">
            <CircularBadge onClick={onOpenContact} size={82} />
            <div>
              <p className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                YENİ BİR WEB SİTESİ Mİ PLANLIYORSUNUZ?
              </p>
              <button
                type="button"
                onClick={onOpenContact}
                className="mt-1 cursor-pointer text-left text-2xl font-semibold tracking-tight text-[var(--ink-primary)] hover:underline sm:text-3xl"
              >
                Projenizden bahsedin.
              </button>
            </div>
          </div>

          <div className="space-y-1 text-sm text-[var(--ink-muted)] md:text-right">
            <a
              href="mailto:merhaba@kora.studio"
              className="block font-medium text-[var(--ink-primary)] hover:underline"
            >
              merhaba@kora.studio
            </a>
            <div className="flex gap-4 md:justify-end">
              <a href="https://linkedin.com" target="_blank" rel="noreferrer" className="hover:text-[var(--ink-primary)]">
                LinkedIn
              </a>
              <a href="https://dribbble.com" target="_blank" rel="noreferrer" className="hover:text-[var(--ink-primary)]">
                Dribbble
              </a>
              <a href="https://instagram.com" target="_blank" rel="noreferrer" className="hover:text-[var(--ink-primary)]">
                Instagram
              </a>
            </div>
          </div>
        </div>

        <div className="font-mono-tech mt-12 flex flex-col justify-between gap-3 border-t border-[var(--border-subtle)] pt-6 text-[10px] text-[var(--ink-muted)] sm:flex-row">
          <span>İSTANBUL, TÜRKİYE · YEREL SAAT {istanbulTime}</span>
          <span>© 2026 KORA STÜDYO. TÜM HAKLARI SAKLIDIR.</span>
        </div>
      </div>
    </footer>
  );
}

export function AboutView({ onOpenContact }) {
  return (
    <div className="relative z-10 min-h-screen pt-28 sm:pt-36">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="font-mono-tech text-xs text-[var(--ink-muted)]">
              HAKKIMIZDA · KORA STÜDYO
            </p>
            <h1 className="mt-4 text-4xl leading-[1.08] font-semibold tracking-tight text-[var(--ink-primary)] sm:text-6xl">
              Siteyi tasarlıyor ve bizzat kodluyoruz.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              Kora Stüdyo, teknoloji odaklı markalar için dijital ürünler ve yüksek
              etkili web vitrinleri üreten bağımsız bir tasarım stüdyosudur.
              Kalabalık ajans katmanları olmadan, fikrin sahibinden doğrudan yayına
              uzanan hızlı ve şeffaf bir süreç yürütüyoruz.
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 px-6">
              {ABOUT_FACTS.map((fact) => (
                <div key={fact.label} className="flex justify-between gap-4 py-4 text-sm">
                  <span className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                    {fact.label}
                  </span>
                  <span className="text-right font-medium text-[var(--ink-primary)]">
                    {fact.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Process Steps */}
        <div className="mt-20 border-t border-[var(--border-subtle)] pt-14">
          <p className="font-mono-tech text-xs text-[var(--ink-muted)]">ÇALIŞMA SÜRECİ</p>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {ABOUT_PROCESS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 p-6"
              >
                <span className="font-mono-tech text-xs text-[var(--ink-muted)]">
                  {item.step}
                </span>
                <h2 className="mt-3 text-xl font-semibold text-[var(--ink-primary)]">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <MutoscopeFooter onOpenContact={onOpenContact} />
    </div>
  );
}

export function ContactView() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <div className="relative z-10 min-h-screen pt-28 sm:pt-36">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <p className="font-mono-tech text-xs text-[var(--ink-muted)]">
          İLETİŞİM · İSTANBUL
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[var(--ink-primary)] sm:text-6xl">
          Web sitenizden bahsedin.
        </h1>
        <p className="mt-4 text-base text-[var(--ink-muted)]">
          Doğrudan{' '}
          <a
            href="mailto:merhaba@kora.studio"
            className="text-[var(--ink-primary)] underline underline-offset-4"
          >
            merhaba@kora.studio
          </a>{' '}
          adresine yazabilir veya aşağıdaki formu doldurabilirsiniz.
        </p>

        {sent ? (
          <div className="mt-12 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
            <h2 className="mt-4 text-2xl font-semibold text-[var(--ink-primary)]">
              Mesajınız İletildi
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              Teşekkürler {name}. En geç 24 saat içinde dönüş yapacağız.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-12 space-y-6 pb-24">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="font-mono-tech block text-[11px] text-[var(--ink-muted)]">
                  AD SOYAD
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Deniz Kaya"
                  className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 px-4 py-3 text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
                />
              </div>
              <div>
                <label className="font-mono-tech block text-[11px] text-[var(--ink-muted)]">
                  E-POSTA
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="deniz@sirket.com"
                  className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 px-4 py-3 text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="font-mono-tech block text-[11px] text-[var(--ink-muted)]">
                PROJE DETAYLARI
              </label>
              <textarea
                rows={5}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ne inşa etmek istiyorsunuz? Hedef tarih ve tahmini bütçeniz..."
                className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 px-4 py-3 text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="font-mono-tech cursor-pointer rounded-full bg-[var(--ink-primary)] px-8 py-3.5 text-xs font-medium text-[var(--bg-primary)] transition-opacity hover:opacity-85"
            >
              TALEBİ GÖNDER
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

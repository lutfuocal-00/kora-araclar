export default function ProjectSceneGraphic({ slug, tabIndex = 0 }) {
  const accent = 'var(--horizon-color, #1153FA)';

  switch (slug) {
    case 'pelagraf':
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-3">
          <svg viewBox="0 0 240 160" className="h-full w-full">
            {[28, 48, 68, 88].map((r, i) => (
              <circle
                key={r}
                cx="120"
                cy="80"
                r={r}
                fill="none"
                stroke={i === 1 ? accent : 'currentColor'}
                strokeOpacity={i === 1 ? 0.85 : 0.16}
                strokeDasharray={i === 2 ? '4 4' : undefined}
                strokeWidth="1.2"
              />
            ))}
            <path
              d="M10 120 Q 65 85, 120 105 T 230 92"
              fill="none"
              stroke={accent}
              strokeWidth="1.6"
              strokeOpacity="0.8"
            />
            <path
              d="M10 135 Q 80 105, 145 122 T 230 112"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeOpacity="0.22"
            />
            <circle cx="120" cy="80" r="3.5" fill={accent} />
            <circle cx={148 + tabIndex * 6} cy={64} r="2.5" fill="currentColor" fillOpacity="0.8" />
          </svg>
          <span className="font-mono absolute bottom-2 left-3 text-[9px] text-[var(--ink-muted)] uppercase">
            SONAR · -2.420M
          </span>
        </div>
      );

    case 'kuzey-dis-giyim':
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-3.5">
          <div className="flex items-center justify-between font-mono text-[9px] text-[var(--ink-muted)] uppercase">
            <span>3L GORE-SHELL</span>
            <span style={{ color: accent }}>28.000 MM</span>
          </div>
          <div className="my-2 grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex h-16 flex-col justify-end rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 p-2"
              >
                <div
                  style={{
                    width: `${65 + ((i + tabIndex) % 3) * 12}%`,
                    backgroundColor: i === tabIndex % 3 ? accent : 'currentColor',
                    opacity: i === tabIndex % 3 ? 0.9 : 0.2,
                  }}
                  className="h-1 rounded-full"
                />
                <span className="mt-1.5 font-mono text-[8px] text-[var(--ink-muted)]">
                  {['SİYAH', 'ANTRASİT', 'KUM'][i]}
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)]">
            <span>Su Geçirmezlik</span>
            <span className="font-medium text-[var(--ink-primary)]">%99.4</span>
          </div>
        </div>
      );

    case 'silvanin':
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-3">
          <svg viewBox="0 0 240 160" className="h-full w-full">
            <polygon
              points="120,18 190,56 175,130 65,130 50,56"
              fill={accent}
              fillOpacity="0.10"
              stroke={accent}
              strokeWidth="1.4"
              strokeOpacity="0.75"
            />
            <polygon
              points="120,42 162,68 152,114 88,114 78,68"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeOpacity="0.22"
              strokeDasharray="3 3"
            />
            {[
              [120, 18],
              [190, 56],
              [175, 130],
              [65, 130],
              [50, 56],
            ].map(([cx, cy], idx) => (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r="3"
                fill={idx === tabIndex % 5 ? accent : 'currentColor'}
                fillOpacity={idx === tabIndex % 5 ? 1 : 0.45}
              />
            ))}
          </svg>
          <span className="font-mono absolute bottom-2 left-3 text-[9px] text-[var(--ink-muted)] uppercase">
            PARSEL #408 · DOĞRULANDI
          </span>
        </div>
      );

    case 'kanat-atlas':
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-3">
          <svg viewBox="0 0 240 160" className="h-full w-full">
            <path
              d="M25 125 C 70 40, 145 110, 215 35"
              fill="none"
              stroke={accent}
              strokeWidth="1.8"
              strokeDasharray="5 4"
            />
            <path
              d="M35 135 C 95 95, 145 125, 205 70"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeOpacity="0.24"
            />
            <circle cx="25" cy="125" r="4" fill="currentColor" fillOpacity="0.6" />
            <circle cx="118" cy="80" r="4.5" fill={accent} />
            <circle cx="215" cy="35" r="4" fill="currentColor" fillOpacity="0.8" />
          </svg>
          <span className="font-mono absolute bottom-2 left-3 text-[9px] text-[var(--ink-muted)] uppercase">
            ROTA · 1.480 KM GÖÇ HATTI
          </span>
        </div>
      );

    case 'derin-yanki':
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-3.5">
          <div className="flex items-center justify-between font-mono text-[9px] text-[var(--ink-muted)] uppercase">
            <span>SES MOTORU · 48KHZ</span>
            <span style={{ color: accent }}>CANLI</span>
          </div>
          <div className="my-auto flex h-20 items-center justify-center gap-1.5">
            {[26, 48, 72, 92, 60, 84, 42, 66, 96, 54, 38, 70, 44].map((h, i) => (
              <div
                key={i}
                style={{
                  height: `${((h + tabIndex * 15) % 75) + 20}%`,
                  backgroundColor: i % 3 === 0 ? accent : 'currentColor',
                  opacity: i % 3 === 0 ? 0.9 : 0.25,
                }}
                className="w-1.5 rounded-full transition-all duration-300"
              />
            ))}
          </div>
          <span className="font-mono text-[9px] text-[var(--ink-muted)] uppercase">
            BÖLÜM 0{tabIndex + 1} · SU ALTI YANKISI
          </span>
        </div>
      );

    case 'okada-mimarlik':
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-3">
          <svg viewBox="0 0 240 160" className="h-full w-full">
            <rect
              x="36"
              y="26"
              width="168"
              height="108"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.25"
              strokeWidth="1"
            />
            <line x1="120" y1="26" x2="120" y2="134" stroke="currentColor" strokeOpacity="0.18" />
            <line x1="36" y1="80" x2="204" y2="80" stroke="currentColor" strokeOpacity="0.18" />
            <path
              d="M72 134 V 66 A 48 48 0 0 1 168 66 V 134"
              fill={accent}
              fillOpacity="0.08"
              stroke={accent}
              strokeWidth="1.5"
            />
          </svg>
          <span className="font-mono absolute bottom-2 left-3 text-[9px] text-[var(--ink-muted)] uppercase">
            KESİT A-A · 1:50 ÖLÇEK
          </span>
        </div>
      );

    case 'han-otel':
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-3.5">
          <div className="flex items-center justify-between font-mono text-[9px] text-[var(--ink-muted)] uppercase">
            <span>KARAKÖY · SÜİT 04</span>
            <span style={{ color: accent }}>MÜSAİT</span>
          </div>
          <div className="my-2 grid grid-cols-7 gap-1">
            {Array.from({ length: 14 }, (_, i) => {
              const active = i >= 3 + tabIndex && i <= 6 + tabIndex;
              return (
                <div
                  key={i}
                  style={active ? { backgroundColor: accent } : undefined}
                  className={`flex h-6 items-center justify-center rounded text-[9px] font-mono ${
                    active
                      ? 'font-semibold text-white'
                      : 'border border-[var(--border-subtle)] text-[var(--ink-muted)]'
                  }`}
                >
                  {12 + i}
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] text-[var(--ink-muted)]">
            <span>Boğaz Teras</span>
            <span className="font-medium text-[var(--ink-primary)]">28 Oda</span>
          </div>
        </div>
      );

    case 'tuz-analitik':
    default:
      return (
        <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-3">
          <div className="flex items-center justify-between font-mono text-[9px] text-[var(--ink-muted)] uppercase">
            <span>TALEP TAHMİNİ</span>
            <span style={{ color: accent }}>+%31 VERİM</span>
          </div>
          <svg viewBox="0 0 240 100" className="my-auto h-24 w-full">
            <defs>
              <linearGradient id="tuzGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={accent} stopOpacity="0.35" />
                <stop offset="100%" stopColor={accent} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M10 80 C 50 75, 75 45, 115 52 C 155 58, 180 22, 230 18 L 230 96 L 10 96 Z"
              fill="url(#tuzGrad)"
            />
            <path
              d="M10 80 C 50 75, 75 45, 115 52 C 155 58, 180 22, 230 18"
              fill="none"
              stroke={accent}
              strokeWidth="2"
            />
            <circle cx="115" cy="52" r="3.5" fill={accent} />
            <circle cx="230" cy="18" r="3.5" fill="currentColor" />
          </svg>
        </div>
      );
  }
}

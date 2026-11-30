import ProjectSceneGraphic from './ProjectSceneGraphic';

export default function ProjectScreenArtwork({
  project,
  tabIndex = 0,
  compact = false,
}) {
  const activeTab =
    project.screenTabs?.[tabIndex] || project.screenTabs?.[0] || 'Genel Bakış';
  const sentenceTagline =
    project.tagline.charAt(0) + project.tagline.slice(1).toLocaleLowerCase('tr-TR');

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-[var(--bg-secondary)] text-[var(--ink-primary)] backdrop-blur-2xl select-none ${
        compact ? 'p-4 sm:p-6' : 'p-6 sm:p-9'
      }`}
    >
      {/* Subtle Theme-Synced Horizon Glow inside the card */}
      <div
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse at 80% 100%, var(--horizon-color, #1153FA) 0%, transparent 65%)',
        }}
        className="pointer-events-none absolute inset-0 opacity-20 transition-opacity duration-500"
      />

      {/* Fine Orbital Grid Hairline Accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--border-subtle)_1px,transparent_1px),linear-gradient(to_bottom,var(--border-subtle)_1px,transparent_1px)] bg-[size:64px_64px] opacity-25"
      />

      {/* Top Editorial Chrome */}
      <div className="relative z-10 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-2.5 font-mono text-[10px] tracking-[0.14em] text-[var(--ink-primary)] uppercase">
          <span
            style={{ backgroundColor: 'var(--horizon-color, #1153FA)' }}
            className="h-1.5 w-1.5 rounded-full shadow-[0_0_8px_var(--horizon-color,#1153FA)]"
          />
          <span>{project.title}</span>
        </div>

        <div className="hidden items-center gap-4 font-mono text-[10px] tracking-wider uppercase sm:flex">
          {project.screenTabs.slice(0, 4).map((t, i) => (
            <span
              key={t}
              className={
                i === tabIndex
                  ? 'font-medium text-[var(--ink-primary)]'
                  : 'text-[var(--ink-muted)] opacity-60'
              }
            >
              {t}
            </span>
          ))}
        </div>

        <span className="font-mono text-[10px] text-[var(--ink-muted)]">
          {project.year}
        </span>
      </div>

      {/* Main Editorial Content + Bespoke Visual Scene */}
      <div
        className={`relative z-10 my-auto grid items-center gap-5 sm:grid-cols-12 ${
          compact ? 'py-2' : 'py-4'
        }`}
      >
        <div className="sm:col-span-7">
          <div className="font-mono text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
            {project.industry} · {activeTab}
          </div>
          <h4
            className={`mt-2 leading-[1.08] font-semibold tracking-tight text-[var(--ink-primary)] ${
              compact ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'
            }`}
          >
            {sentenceTagline}
          </h4>

          <div className="mt-3 flex flex-wrap gap-2">
            {(compact ? project.metrics.slice(0, 2) : project.metrics).map((m) => (
              <div
                key={m.label}
                className="flex items-baseline gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-2.5 py-1 backdrop-blur-md"
              >
                <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-[var(--ink-primary)]">
                  {m.value}
                </span>
                <span className="font-mono text-[9px] text-[var(--ink-muted)] uppercase">
                  {m.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Bespoke Project-Specific SVG / UI Scene */}
        <div className="hidden h-36 sm:col-span-5 sm:block lg:h-44">
          <ProjectSceneGraphic slug={project.slug} tabIndex={tabIndex} />
        </div>
      </div>

      {/* Bottom Editorial Footer */}
      <div className="relative z-10 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 font-mono text-[10px] tracking-[0.1em] text-[var(--ink-muted)] uppercase">
        <span>{project.client}</span>
        <span>{project.location}</span>
      </div>
    </div>
  );
}

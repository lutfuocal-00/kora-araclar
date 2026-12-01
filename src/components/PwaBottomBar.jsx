import { Coins, Layers, LayoutGrid, Lightbulb, Lock } from 'lucide-react';

export default function PwaBottomBar({
  activeView,
  onSelectView,
  onOpenSuggestions,
  theme = 'dark',
}) {
  const items = [
    { id: 'drum', label: 'Vitrin', icon: Layers, action: () => onSelectView('drum') },
    { id: 'all', label: 'Tümü', icon: LayoutGrid, action: () => onSelectView('all') },
    { id: 'secretnote', label: 'Not', icon: Lock, action: () => onSelectView('secretnote') },
    { id: 'currency', label: 'Döviz', icon: Coins, action: () => onSelectView('currency') },
    { id: 'suggest', label: 'Öner', icon: Lightbulb, action: onOpenSuggestions },
  ];

  return (
    <nav
      aria-label="Uygulama alt menüsü"
      className={`fixed inset-x-0 bottom-0 z-40 border-t px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-2xl lg:hidden ${
        theme === 'dark'
          ? 'border-white/12 bg-[#0D1017]/88 text-white'
          : 'border-black/10 bg-white/88 text-[#121212]'
      }`}
    >
      <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.action}
              className={`flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-medium transition-colors ${
                active
                  ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : 'text-[var(--ink-muted)] active:scale-95'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

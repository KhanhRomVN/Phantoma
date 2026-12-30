import type { LucideIcon } from 'lucide-react';

interface TabEmptyStateProps {
  icon: LucideIcon;
  chips: [string, string, string];
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
}

const CHIP_STYLES = [
  { tone: 'bg-sky-500/10 text-sky-400', pos: '-left-10 top-4', delay: '0s' },
  { tone: 'bg-amber-500/10 text-amber-400', pos: '-right-10 top-10', delay: '1.2s' },
  { tone: 'bg-violet-500/10 text-violet-400', pos: '-left-8 bottom-4', delay: '2.4s' },
];

const LINES = ['w-24', 'ml-4 w-32', 'ml-4 w-20', 'w-28'];

const CSS = `
.tes-float { animation: tes-float 4.5s ease-in-out infinite; }
@keyframes tes-float { 50% { transform: translateY(-7px); } }
@media (prefers-reduced-motion: reduce) { .tes-float { animation: none; } }
`;

export function TabEmptyState({
  icon: Icon,
  chips,
  title,
  description,
  action,
}: TabEmptyStateProps) {
  return (
    <div className="w-full h-full flex overflow-auto bg-background p-8">
      <style>{CSS}</style>
      <div className="m-auto flex flex-col items-center text-center">
        <div className="relative mb-8">
          <div className="absolute inset-4 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative w-56 rounded-2xl border border-border bg-card-background/80 shadow-2xl">
            <div className="flex items-center justify-center border-b border-border py-4">
              <Icon className="w-9 h-9 text-primary" strokeWidth={1.5} />
            </div>
            <div className="px-4 py-3 space-y-2.5">
              {LINES.map((line) => (
                <div key={line} className={`h-1.5 rounded-full bg-text-secondary/25 ${line}`} />
              ))}
            </div>
          </div>
          {chips.map((label, i) => (
            <span
              key={label}
              className={`tes-float absolute ${CHIP_STYLES[i].pos} ${CHIP_STYLES[i].tone} rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold backdrop-blur-md`}
              style={{ animationDelay: CHIP_STYLES[i].delay }}
            >
              {label}
            </span>
          ))}
        </div>
        <h1 className="text-base font-semibold tracking-tight text-text-primary mb-1.5">{title}</h1>
        <p className="max-w-[320px] text-[12.5px] leading-relaxed text-text-secondary">
          {description}
        </p>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="mt-5 rounded-lg border-none bg-primary/10 px-4 py-2 text-sm text-primary cursor-pointer hover:bg-primary/20 transition-colors"
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
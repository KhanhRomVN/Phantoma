import type { LucideIcon } from 'lucide-react';

interface OpenProjectEmptyProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
  horizontal?: boolean;
  hideArt?: boolean;
  children?: React.ReactNode;
}

const CHIPS = [
  { label: 'TS', tone: 'bg-primary/10 text-primary', pos: '-left-7 top-5', delay: '0s' },
  { label: 'JS', tone: 'bg-primary/10 text-primary', pos: '-right-7 top-2', delay: '1.2s' },
  { label: 'git', tone: 'bg-primary/10 text-primary', pos: '-right-8 bottom-4', delay: '2.4s' },
];

const LINES = [
  'w-20 bg-primary/60',
  'ml-4 w-28 bg-text-secondary/25',
  'ml-4 w-16 bg-primary/50',
  'w-24 bg-text-secondary/25',
];

const CSS = `
.ope-float { animation: ope-float 4.5s ease-in-out infinite; }
@keyframes ope-float { 50% { transform: translateY(-6px); } }
@media (prefers-reduced-motion: reduce) { .ope-float { animation: none; } }
`;

export function OpenProjectEmpty({
  icon: Icon,
  title,
  description,
  action,
  horizontal,
  hideArt,
  children,
}: OpenProjectEmptyProps) {
  return (
    <div className="h-full flex overflow-auto p-6">
      <style>{CSS}</style>
      <div
        className={
          horizontal
            ? 'm-auto flex flex-wrap items-center justify-center gap-x-16 gap-y-8 text-left'
            : 'm-auto flex flex-col items-center text-center'
        }
      >
        <div className={hideArt ? 'hidden' : horizontal ? 'relative mx-8' : 'relative mb-7'}>
          <div className="w-52 rounded-lg border border-border bg-card-background">
            <div className="flex justify-center py-4 border-b border-border">
              <Icon className="w-8 h-8 text-primary" strokeWidth={1.5} />
            </div>
            <div className="px-4 py-3 space-y-2.5">
              {LINES.map((line) => (
                <div key={line} className={`h-1.5 rounded-full ${line}`} />
              ))}
            </div>
          </div>
          {CHIPS.map((chip) => (
            <span
              key={chip.label}
              className={`ope-float absolute ${chip.pos} ${chip.tone} rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold`}
              style={{ animationDelay: chip.delay }}
            >
              {chip.label}
            </span>
          ))}
        </div>
        <div
          className={horizontal ? 'flex w-80 flex-col items-start' : 'flex flex-col items-center'}
        >
          <h3 className="mb-1.5 text-base font-semibold text-text-primary">{title}</h3>
          <p className="max-w-[300px] text-[12.5px] leading-relaxed text-text-secondary">
            {description}
          </p>
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              className="mt-5 rounded-md bg-primary/10 px-4 py-2 text-[13px] font-medium text-primary hover:bg-primary/20"
            >
              {action.label}
            </button>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

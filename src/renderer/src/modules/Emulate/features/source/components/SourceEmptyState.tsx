import { Braces, FileCode2 } from 'lucide-react';

const CHIPS = [
  { label: 'JS', tone: 'bg-amber-500/10 text-amber-400', pos: '-left-6 top-4', delay: '0s' },
  { label: 'CSS', tone: 'bg-violet-500/10 text-violet-400', pos: '-right-7 top-10', delay: '1.2s' },
  { label: 'HTML', tone: 'bg-orange-500/10 text-orange-400', pos: '-left-8 bottom-4', delay: '2.4s' },
];

const LINES = ['w-24', 'ml-4 w-32', 'ml-8 w-20', 'ml-8 w-28', 'ml-4 w-16', 'w-10'];

const CSS = `
.ses-float { animation: ses-float 4.5s ease-in-out infinite; }
.ses-scan { animation: ses-scan 3.2s ease-in-out infinite alternate; }
@keyframes ses-float { 50% { transform: translateY(-7px); } }
@keyframes ses-scan { from { top: 8px; } to { top: calc(100% - 32px); } }
@media (prefers-reduced-motion: reduce) { .ses-float, .ses-scan { animation: none; } }
`;

export function SourceEmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="w-full h-full flex overflow-auto bg-background p-8">
      <style>{CSS}</style>
      <div className="m-auto flex flex-col items-center text-center">
        <div className="relative mb-8">
          <div className="absolute inset-4 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative w-56 h-40 -rotate-3 overflow-hidden rounded-2xl border border-border bg-card-background/80 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-3 py-2 text-text-secondary">
              <FileCode2 className="w-3.5 h-3.5" />
              <Braces className="w-3.5 h-3.5" />
            </div>
            <div className="relative h-[calc(100%-31px)] px-4 py-3 space-y-2.5">
              {LINES.map((line) => (
                <div key={line} className={`h-1.5 rounded-full bg-text-secondary/25 ${line}`} />
              ))}
              <div className="ses-scan absolute inset-x-0 h-6 border-b border-primary/70 bg-gradient-to-b from-transparent to-primary/20" />
            </div>
          </div>
          {CHIPS.map((chip) => (
            <span
              key={chip.label}
              className={`ses-float absolute ${chip.pos} rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold backdrop-blur-md ${chip.tone}`}
              style={{ animationDelay: chip.delay }}
            >
              {chip.label}
            </span>
          ))}
        </div>
        <h1 className="text-base font-semibold tracking-tight text-text-primary mb-1.5">{title}</h1>
        <p className="max-w-[320px] text-[12.5px] leading-relaxed text-text-secondary">
          {description}
        </p>
      </div>
    </div>
  );
}
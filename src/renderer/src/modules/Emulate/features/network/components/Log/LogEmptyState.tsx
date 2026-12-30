import { Terminal } from 'lucide-react';

const CHIPS = [
  { label: 'INFO', tone: 'bg-sky-500/10 text-sky-400', pos: '-left-8 top-6', delay: '0s' },
  { label: 'WARN', tone: 'bg-amber-500/10 text-amber-400', pos: '-right-7 top-2', delay: '.9s' },
  { label: 'DEBUG', tone: 'bg-violet-500/10 text-violet-400', pos: '-left-6 bottom-3', delay: '1.8s' },
  { label: 'ERROR', tone: 'bg-red-500/10 text-red-400', pos: '-right-9 bottom-8', delay: '2.7s' },
];

const LINES = [
  ['bg-sky-400/70', 'w-32'],
  ['bg-sky-400/70', 'w-24'],
  ['bg-amber-400/70', 'w-36'],
  ['bg-violet-400/70', 'w-20'],
  ['bg-red-400/70', 'w-28'],
];

const CSS = `
.les-float { animation: les-float 4.5s ease-in-out infinite; }
.les-line { transform-origin: left; animation: les-type 4.8s ease-out infinite both; }
.les-caret { animation: les-blink 1s steps(1) infinite; }
@keyframes les-float { 50% { transform: translateY(-7px); } }
@keyframes les-type { 0% { transform: scaleX(0); opacity: 0; } 18%, 88% { transform: scaleX(1); opacity: 1; } 100% { transform: scaleX(1); opacity: 0; } }
@keyframes les-blink { 50% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .les-float, .les-line, .les-caret { animation: none; } }
`;

export function LogEmptyState() {
  return (
    <div className="w-full h-full flex overflow-auto bg-background p-8">
      <style>{CSS}</style>
      <div className="m-auto flex flex-col items-center text-center">
        <div className="relative mb-8">
          <div className="absolute inset-4 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative w-72 rounded-2xl border border-border bg-card-background/80 shadow-2xl">
            <div className="flex items-center gap-1.5 border-b border-border px-3 py-2">
              <span className="w-2 h-2 rounded-full bg-red-400/60" />
              <span className="w-2 h-2 rounded-full bg-amber-400/60" />
              <span className="w-2 h-2 rounded-full bg-emerald-400/60" />
              <Terminal className="ml-auto w-3.5 h-3.5 text-text-secondary" />
            </div>
            <div className="h-32 space-y-3 p-3.5">
              {LINES.map(([dot, width], i) => (
                <div
                  key={i}
                  className="les-line flex items-center gap-2"
                  style={{ animationDelay: `${i * 0.35}s` }}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
                  <span className="w-8 h-1.5 rounded-full bg-text-secondary/20" />
                  <span className={`h-1.5 rounded-full bg-text-secondary/35 ${width}`} />
                </div>
              ))}
              <span className="les-caret block w-1.5 h-3 bg-primary" />
            </div>
          </div>
          {CHIPS.map((chip) => (
            <span
              key={chip.label}
              className={`les-float absolute ${chip.pos} rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold backdrop-blur-md ${chip.tone}`}
              style={{ animationDelay: chip.delay }}
            >
              {chip.label}
            </span>
          ))}
        </div>

        <h1 className="text-lg font-semibold tracking-tight text-text-primary mb-1.5">
          Log viewer is on the way
        </h1>
        <p className="max-w-[360px] text-[12.5px] leading-relaxed text-text-secondary">
          Session logs will appear here once this feature is ready.
        </p>
      </div>
    </div>
  );
}
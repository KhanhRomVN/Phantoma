import { FileCode2, Folder, FolderOpen } from 'lucide-react';

const CHIPS = [
  { label: 'TS', tone: 'bg-sky-500/10 text-sky-400', pos: '-left-7 top-6', delay: '0s' },
  { label: 'JS', tone: 'bg-amber-500/10 text-amber-400', pos: '-right-6 top-2', delay: '.9s' },
  { label: '{ }', tone: 'bg-emerald-500/10 text-emerald-400', pos: '-left-5 bottom-3', delay: '1.8s' },
  { label: 'CSS', tone: 'bg-pink-500/10 text-pink-400', pos: '-right-8 bottom-8', delay: '2.7s' },
];


const LINES = [
  ['w-10 bg-violet-400/70', 'w-20 bg-text-secondary/30'],
  ['ml-4 w-14 bg-sky-400/60', 'w-12 bg-amber-400/60'],
  ['ml-4 w-24 bg-text-secondary/25', 'w-8 bg-emerald-400/60'],
  ['ml-8 w-16 bg-pink-400/50', 'w-14 bg-text-secondary/25'],
  ['w-6 bg-violet-400/70'],
];

const CSS = `
.ces-float { animation: ces-float 4.5s ease-in-out infinite; }
.ces-line { transform-origin: left; animation: ces-type 4.8s ease-out infinite both; }
@keyframes ces-float { 50% { transform: translateY(-7px); } }
@keyframes ces-type { 0% { transform: scaleX(0); opacity: 0; } 18%, 88% { transform: scaleX(1); opacity: 1; } 100% { transform: scaleX(1); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .ces-float, .ces-line { animation: none; } }
`;

export function CodeEmptyState({ onSelectFolder }: { onSelectFolder: () => void }) {
  return (
    <div className="w-full h-full flex overflow-auto bg-background p-8">
      <style>{CSS}</style>
      <div className="m-auto flex flex-col items-center text-center">
        <div className="relative mb-8">
          <div className="absolute inset-4 rounded-full bg-primary/20 blur-3xl" />
          <button
            type="button"
            onClick={onSelectFolder}
            aria-label="Select folder"
            className="group relative block w-72 rounded-2xl border border-border bg-card-background/80 text-left shadow-2xl transition-all duration-300 hover:-translate-y-1 hover:border-primary/50"
          >
            <div className="flex items-center gap-1.5 border-b border-border px-3 py-2">
              <span className="w-2 h-2 rounded-full bg-red-400/60" />
              <span className="w-2 h-2 rounded-full bg-amber-400/60" />
              <span className="w-2 h-2 rounded-full bg-emerald-400/60" />
              <FileCode2 className="ml-auto w-3.5 h-3.5 text-text-secondary" />
            </div>
            <div className="flex h-32">
              <div className="w-20 space-y-2.5 border-r border-border p-3 text-text-secondary/60">
                <FolderOpen className="w-3.5 h-3.5 text-primary transition-transform group-hover:scale-125" />
                <Folder className="ml-2 w-3.5 h-3.5" />
                <Folder className="ml-2 w-3.5 h-3.5" />
                <FileCode2 className="ml-2 w-3.5 h-3.5" />
              </div>
              <div className="flex-1 space-y-3 p-3.5">
                {LINES.map((line, i) => (
                  <div
                    key={i}
                    className="ces-line flex gap-2"
                    style={{ animationDelay: `${i * 0.25}s` }}
                  >
                    {line.map((tone) => (
                      <span key={tone} className={`h-1.5 rounded-full ${tone}`} />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </button>
          {CHIPS.map((chip) => (
            <span
              key={chip.label}
              className={`ces-float absolute ${chip.pos} rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold backdrop-blur-md ${chip.tone}`}
              style={{ animationDelay: chip.delay }}
            >
              {chip.label}
            </span>
          ))}
        </div>

        <h1 className="text-lg font-semibold tracking-tight text-text-primary mb-1.5">
          Open a folder to explore its code
        </h1>
        <p className="max-w-[360px] text-[12.5px] leading-relaxed text-text-secondary mb-5">
          Browse files and read their content right next to your captured traffic.
        </p>
        <button
          type="button"
          onClick={onSelectFolder}
          className="flex items-center gap-2 rounded-lg bg-primary/15 px-4 py-2 text-[13px] font-medium text-primary transition-colors hover:bg-primary/25 active:bg-primary/30"
        >
          <FolderOpen size={16} />
          Select Folder
        </button>

      </div>
    </div>
  );
}
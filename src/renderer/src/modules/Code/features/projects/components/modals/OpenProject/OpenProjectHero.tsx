import { type ReactNode } from 'react';
import { deriveFolderName } from '../../../utils/open-project.util';

interface OpenProjectHeroProps {
  url: string;
  onBrowse: () => void;
  onFocusUrl: () => void;
  children: ReactNode;
}

const CSS = `
.oph-flow { stroke-dasharray: 4 8; animation: oph-flow 1.2s linear infinite; }
.oph-ping { transform-box: fill-box; transform-origin: center; animation: oph-ping 2.4s ease-out infinite; }
.oph-caret { animation: oph-caret 1s steps(1) infinite; }
@keyframes oph-flow { to { stroke-dashoffset: -24; } }
@keyframes oph-ping { from { transform: scale(1); opacity: .8; } to { transform: scale(2); opacity: 0; } }
@keyframes oph-caret { 50% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .oph-flow, .oph-ping, .oph-caret { animation: none; } }
`;

const NODE =
  'cursor-pointer outline-none [&:hover>circle]:fill-current [&:focus-visible>circle]:fill-current';

export function OpenProjectHero({ url, onBrowse, onFocusUrl, children }: OpenProjectHeroProps) {
  const repo = url.trim();
  const name = deriveFolderName(repo);

  const node = (x: number, label: string, onClick: () => void, tone: string) => (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
      className={`${NODE} ${tone}`}
    >
      <circle cx={x} cy="50" r="16" className="oph-ping" fill="none" stroke="currentColor" />
      <circle
        cx={x}
        cy="50"
        r="16"
        className="fill-background"
        stroke="currentColor"
        strokeWidth="2"
      />
      <text x={x} y="18" textAnchor="middle" className="fill-current font-mono text-[11px]">
        {label}
      </text>
    </g>
  );

  return (
    <div className="h-full flex">
      <style>{CSS}</style>
      <div className="flex w-[46%] shrink-0 flex-col border-r border-border">
        <div className="flex-1 min-h-0 flex items-center justify-center p-6">
          <svg viewBox="0 0 300 240" className="w-full max-w-[320px] overflow-visible">
            <g fill="none" strokeWidth="2">
              <path d="M70 66 C70 140 150 110 150 184" className="oph-flow stroke-primary" />
              <path
                d="M230 66 C230 140 150 110 150 184"
                className={`oph-flow ${repo ? 'stroke-secondary' : 'stroke-border'}`}
              />
            </g>
            {node(70, 'local', onBrowse, 'text-primary')}
            {node(230, 'remote', onFocusUrl, 'text-secondary')}
            <rect
              x="134"
              y="168"
              width="32"
              height="32"
              rx="6"
              transform="rotate(45 150 184)"
              className="fill-primary/15 stroke-primary"
              strokeWidth="2"
            />
            <text
              x="150"
              y="232"
              textAnchor="middle"
              className="fill-text-primary font-mono text-[12px]"
            >
              {name || 'your-project'}
            </text>
          </svg>
        </div>
        <div className="shrink-0 border-t border-border px-5 py-3 text-left font-mono text-[11px] text-text-secondary break-all">
          <span className="text-primary">$ </span>
          {repo ? `git clone ${repo} ${name}` : 'open ./your-project'}
          <span className="oph-caret text-primary">▍</span>
        </div>
      </div>

      <div className="flex-1 min-w-0 overflow-y-auto custom-scrollbar flex">
        <div className="m-auto w-full max-w-[340px] p-6 text-left">
          <h3 className="text-2xl font-semibold tracking-tight text-text-primary">
            Start from <span className="text-primary">here</span> or{' '}
            <span className="text-secondary">there</span>
          </h3>
          <p className="mt-2 text-[12.5px] text-text-secondary">
            Pick a folder on this machine, or pull one from a remote.
          </p>
          <button
            type="button"
            onClick={onBrowse}
            className="mt-6 w-full h-10 px-3 rounded-md flex items-center justify-center bg-text-secondary/10 text-[13px] font-medium text-text-secondary transition-colors hover:bg-primary/10 hover:text-primary"
          >
            Browse folder
          </button>
          <div className="my-4 flex items-center gap-3 text-[11px] text-text-secondary">
            <span className="h-px flex-1 bg-border" />
            or clone
            <span className="h-px flex-1 bg-border" />
          </div>
          <div data-clone>{children}</div>
        </div>
      </div>
    </div>
  );
}

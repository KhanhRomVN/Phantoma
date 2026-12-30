import { useEffect, useState } from 'react';
import { ipcService } from '@renderer/services/ipc.service';
import { Tooltip } from '@renderer/components/ui/Tooltip/Tooltip';
import { cn } from '@renderer/utils/cn';

// ASSUMED: ids match the Connection tab in Setting and the activeModule ids
const SERVICES = [
  { id: 'gateway', name: 'Gateway' },
  { id: 'code', name: 'Code' },
  { id: 'emulate', name: 'Emulate' },
  { id: 'kitsu', name: 'Kitsu' },
  { id: 'proxy', name: 'Proxy' },
  { id: 'profile', name: 'Profile' },
  { id: 'recon', name: 'Recon' },
  { id: 'aiweb2api', name: 'AIWeb2API' },
];

const portOf = (url?: string) => (url ? `:${new URL(url).port}` : 'offline');

export function useServices() {
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    const update = (next: Record<string, string>) =>
      setUrls((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    const load = () =>
      ipcService.runtime
        .getServices()
        .then(update)
        .catch(() => update({}));
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, []);

  return urls;
}

function TreeNode({ name, url, current }: { name: string; url?: string; current: boolean }) {
  return (
    <div
      className={cn(
        'flex h-11 w-44 flex-col justify-center rounded-md bg-card-hover px-3 transition-transform',
        current && 'bg-primary/15',
        !url && !current && 'opacity-60',
      )}
    >
      <div className="flex items-center gap-2 text-xs font-semibold">
        <span className="relative flex h-1.5 w-1.5">
          {url && <span className="absolute inset-0 animate-ping rounded-full bg-success" />}
          <span
            className={cn(
              'relative h-1.5 w-1.5 rounded-full',
              url ? 'bg-success' : 'bg-text-secondary/40',
            )}
          />
        </span>
        {name}
      </div>
      <div className="truncate font-mono text-[10px] text-text-secondary">{url ?? 'offline'}</div>
    </div>
  );
}

function ConnectionMap({ urls, activeId }: { urls: Record<string, string>; activeId: string }) {
  // ASSUMED: modules without their own service fall back to Gateway
  const currentId = SERVICES.some((s) => s.id === activeId) ? activeId : SERVICES[0].id;
  const [root, ...nodes] = SERVICES;
  const half = Math.ceil(nodes.length / 2);
  const placed = nodes.map((s, i) => {
    const left = i < half;
    const y = left ? 28 + i * 72 : 52 + (i - half) * 84;
    return { ...s, left, y };
  });

  return (
    <div className="relative m-3 h-[272px] w-[624px] text-left">
      <svg width="624" height="272" className="absolute inset-0">
        {placed.map((s) => {
          const from = s.left ? 224 : 400;
          const to = s.left ? 176 : 448;
          const live = !!urls[s.id] && !!urls[root.id];
          const current = s.id === currentId;
          return (
            <path
              key={s.id}
              d={`M${from} 136C${(from + to) / 2} 136 ${(from + to) / 2} ${s.y} ${to} ${s.y}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={current ? 2.5 : 1.5}
              strokeDasharray="5 4"
              className={
                current ? 'text-primary' : live ? 'text-success' : 'text-text-secondary/50'
              }
            >
              {(live || current) && (
                <animate
                  attributeName="stroke-dashoffset"
                  from={s.left ? '0' : '18'}
                  to={s.left ? '18' : '0'}
                  dur="0.8s"
                  repeatCount="indefinite"
                />
              )}
            </path>
          );
        })}
      </svg>
      {placed.map((s) => (
        <div key={s.id} className="absolute" style={{ left: s.left ? 0 : 448, top: s.y - 22 }}>
          <TreeNode name={s.name} url={urls[s.id]} current={s.id === currentId} />
        </div>
      ))}
      <div className="absolute left-[224px] top-[114px]">
        <TreeNode name={root.name} url={urls[root.id]} current={currentId === root.id} />
      </div>
      <svg
        width="624"
        height="272"
        className="pointer-events-none absolute inset-0 overflow-visible"
      >
        {placed.map((s) => (
          <g
            key={s.id}
            className={
              s.id === currentId
                ? 'text-primary'
                : urls[s.id]
                  ? 'text-success'
                  : 'text-text-secondary'
            }
          >
            {[
              [s.left ? 176 : 448, s.y],
              [s.left ? 224 : 400, 136],
            ].map(([cx, cy]) => (
              <circle
                key={cx}
                cx={cx}
                cy={cy}
                r="4"
                className="fill-dropdown-background"
                stroke="currentColor"
                strokeWidth="2"
              />
            ))}
          </g>
        ))}
        {[...placed, { id: root.id, left: false, y: 136 }].map((s) => {
          if (s.id !== currentId) return null;
          const hub = s.id === root.id;
          return (
            <rect
              key={s.id}
              x={hub ? 224 : s.left ? 0 : 448}
              y={s.y - 22}
              width="176"
              height="44"
              rx="6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="8 6"
              className="text-primary"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="28"
                to="0"
                dur="0.9s"
                repeatCount="indefinite"
              />
            </rect>
          );
        })}
      </svg>
    </div>
  );
}

export function ConnectionSummary({
  urls,
  activeId,
}: {
  urls: Record<string, string>;
  activeId: string;
}) {
  return (
    <Tooltip
      side="bottom"
      contentClassName="max-w-none !bg-dropdown-background border border-border !rounded-lg"
      content={<ConnectionMap urls={urls} activeId={activeId} />}
    >
      <div className="relative flex h-7 items-center rounded-md bg-text-secondary/10 px-1.5">
        <span className="absolute inset-x-3 top-1/2 h-px bg-border" />
        {SERVICES.map((s) => {
          const up = !!urls[s.id];
          const active = s.id === activeId;
          return (
            <span
              key={s.id}
              className="group relative flex h-7 min-w-4 items-center justify-center"
            >
              {active ? (
                <span
                  className={cn(
                    'mx-1 flex h-5 items-center gap-1.5 whitespace-nowrap rounded-[4px] border border-dashed bg-panel-background px-2 text-[10px] font-semibold text-text-primary',
                    up ? 'border-success/60' : 'border-error/60',
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      up ? 'animate-pulse bg-success' : 'bg-error',
                    )}
                  />
                  {s.name}
                  <span className="font-mono text-text-secondary">{portOf(urls[s.id])}</span>
                </span>
              ) : (
                <span
                  className={cn(
                    'h-2 w-2 transition-transform group-hover:scale-150',
                    s.id === 'gateway' ? 'rotate-45 rounded-[2px]' : 'rounded-full',
                    up ? 'bg-success' : 'border border-text-secondary/50 bg-panel-background',
                  )}
                />
              )}
            </span>
          );
        })}
      </div>
    </Tooltip>
  );
}

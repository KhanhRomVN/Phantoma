import { ipcService } from '@renderer/services/ipc.service';
import { fetchServiceUrls } from '@renderer/utils/resolve-service-base-url';
import { cn } from '@renderer/utils/cn';
import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Bot, Check, Code, Copy, Crosshair, Globe, Loader2, Play, Radio, Server, UserRound } from 'lucide-react';
import { BAR, Badge, BORDER, GLOW, PageHeader, TEXT, TONE, type Tone } from '../shared';

interface Node {
  id: string;
  name: string;
  description: string;
  tone: Tone;
  Icon: typeof Server;
  x: number;
  y: number;
  start?: () => Promise<unknown>;
}

const HUB: Node = { id: 'gateway', name: 'Gateway', description: 'Required. Service registry', tone: 'blue', Icon: Server, x: 50, y: 50 };

const NODES: Node[] = [
  { id: 'code', name: 'Code', description: 'Editor and projects', tone: 'info', Icon: Code, x: 50, y: 11, start: () => ipcService.runtime.startService('code') },
  { id: 'emulate', name: 'Emulate', description: 'Device emulation', tone: 'teal', Icon: Radio, x: 81, y: 26, start: () => ipcService.runtime.startService('emulate') },
  { id: 'kitsu', name: 'Kitsu', description: 'Projects and chapters', tone: 'violet', Icon: BookOpen, x: 88, y: 59, start: () => ipcService.runtime.startService('kitsu') },
  { id: 'proxy', name: 'Proxy', description: 'Proxy and VPN', tone: 'warn', Icon: Globe, x: 67, y: 85, start: () => ipcService.runtime.startService('proxy') },
  { id: 'profile', name: 'Profile', description: 'Browser profiles', tone: 'pink', Icon: UserRound, x: 33, y: 85, start: () => ipcService.runtime.startService('profile') },
  { id: 'recon', name: 'Recon', description: 'Target scanning', tone: 'purple', Icon: Crosshair, x: 12, y: 59, start: () => ipcService.runtime.startService('recon') },
  { id: 'aiweb2api', name: 'AIWeb2API', description: 'AI provider backend (run manually)', tone: 'success', Icon: Bot, x: 19, y: 26 },
];

const ALL = [HUB, ...NODES];

const portOf = (url?: string) => (url ? `:${new URL(url).port}` : 'offline');

const Connection: React.FC = () => {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [selectedId, setSelectedId] = useState(HUB.id);
  const [starting, setStarting] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(
    () =>
      fetchServiceUrls()
        .then(setUrls)
        .catch(() => setUrls({})),
    [],
  );

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [load]);

  const selected = ALL.find((n) => n.id === selectedId) ?? HUB;
  const url = urls[selected.id];
  const online = ALL.filter((n) => urls[n.id]).length;

  const start = async (node: Node) => {
    setStarting(node.id);
    setError(null);
    try {
      await node.start?.();
      await load();
    } catch (e) {
      setError({ id: node.id, message: e instanceof Error ? e.message : String(e) });
    } finally {
      setStarting(null);
    }
  };

  const copy = (value: string) => {
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    });
  };

  const renderNode = (node: Node) => {
    const up = Boolean(urls[node.id]);
    const hub = node.id === HUB.id;
    const active = node.id === selectedId;
    return (
      <button
        key={node.id}
        type="button"
        onClick={() => setSelectedId(node.id)}
        style={{ left: `${node.x}%`, top: `${node.y}%` }}
        className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 outline-none"
      >
        <span className="relative flex items-center justify-center">
          {up && <span className={cn('absolute -inset-3 rounded-full blur-xl', GLOW[node.tone])} />}
          {hub && up && <span className={cn('absolute -inset-2 animate-ping rounded-full border', BORDER[node.tone])} />}
          <span
            className={cn(
              'relative flex items-center justify-center rounded-2xl border bg-panel-background transition-transform group-hover:scale-110',
              hub ? 'h-24 w-24 rounded-full' : 'h-16 w-16',
              up ? BORDER[node.tone] : 'border-dashed border-border opacity-60',
              active && 'scale-110 border-2',
            )}
          >
            <span className={cn('flex items-center justify-center rounded-xl', hub ? 'h-14 w-14' : 'h-10 w-10', TONE[up ? node.tone : 'muted'])}>
              {starting === node.id ? <Loader2 className="h-5 w-5 animate-spin" /> : <node.Icon className={hub ? 'h-7 w-7' : 'h-5 w-5'} />}
            </span>
            <span className={cn('absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-panel-background', BAR[up ? 'success' : 'muted'])} />
          </span>
        </span>
        <span className={cn('text-[12.5px] font-semibold', active ? TEXT[node.tone] : 'text-text-primary')}>{node.name}</span>
        <span className="font-mono text-[11px] text-text-secondary">{portOf(urls[node.id])}</span>
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Connection" description={`${online}/${ALL.length} services connected through Gateway.`} />

      <div className="relative h-[600px] overflow-hidden rounded-2xl border border-border bg-panel-background">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          {[20, 39].map((r) => (
            <ellipse key={r} cx="50" cy="50" rx={r} ry={r} fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke" strokeDasharray="2 6" className="text-text-secondary/20" />
          ))}
          {NODES.map((n) => {
            const up = Boolean(urls[n.id] && urls[HUB.id]);
            const d = `M ${HUB.x} ${HUB.y} C ${(HUB.x + n.x) / 2} ${HUB.y}, ${(HUB.x + n.x) / 2} ${n.y}, ${n.x} ${n.y}`;
            return (
              <g key={n.id} className={up ? TEXT[n.tone] : 'text-text-secondary/30'}>
                <path d={d} fill="none" stroke="currentColor" strokeWidth={n.id === selectedId ? 3 : 1.5} strokeOpacity={up ? 0.35 : 1} strokeDasharray={up ? undefined : '4 6'} vectorEffect="non-scaling-stroke" />
                {up && (
                  <path d={d} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeDasharray="3 18" vectorEffect="non-scaling-stroke">
                    <animate attributeName="stroke-dashoffset" from="42" to="0" dur="1.4s" repeatCount="indefinite" />
                  </path>
                )}
              </g>
            );
          })}
        </svg>
        {ALL.map(renderNode)}
      </div>

      <div className={cn('mt-4 flex flex-wrap items-center gap-3 rounded-xl border bg-panel-background p-4', BORDER[selected.tone])}>
        <span className={cn('flex h-10 w-10 items-center justify-center rounded-lg', TONE[selected.tone])}>
          <selected.Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-text-primary">
            {selected.name}
            <Badge tone={url ? 'success' : 'muted'}>{url ? 'Online' : 'Offline'}</Badge>
          </div>
          <div className="truncate text-[11.5px] text-text-secondary">{selected.description}</div>
          {error?.id === selected.id && <div className="text-[11.5px] text-error">{error.message}</div>}
        </div>
        {url ? (
          <button type="button" onClick={() => copy(url)} className="flex items-center gap-2 rounded-md border border-border px-3 py-1.5 font-mono text-[12px] text-text-secondary hover:text-text-primary">
            {url}
            {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        ) : (
          selected.start && (
            <button type="button" disabled={starting !== null} onClick={() => void start(selected)} className={cn('flex items-center gap-2 rounded-md px-3 py-1.5 text-[12px] font-medium disabled:opacity-50', TONE[selected.tone])}>
              <Play className="h-3.5 w-3.5" />
              Start
            </button>
          )
        )}
      </div>
    </div>
  );
};

export default Connection;
// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { ipcService } from '@renderer/services/ipc.service';
import { useEffect, useState } from 'react';

// ── Utils ──
import { cn } from '@renderer/utils/cn';

// ─── Types ───────────────────────────────────────────────────────────────────
interface GatewayService {
  service: string;
  port: number;
}

// ─── Constants ───────────────────────────────────────────────────────────────
// ASSUMED: tên service = field `service` trong /health của từng server
const SERVICES = [
  { id: 'phantoma-code-server', label: 'Phantoma Code' },
  { id: 'aiweb2api', label: 'AIWeb2API' },
] as const;

const POLL_MS = 5000;

// ─── Component ───────────────────────────────────────────────────────────────
export function ServiceStatusList() {
  const [live, setLive] = useState<GatewayService[] | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const list = (await ipcService.invoke('devices:services')) as GatewayService[];
      if (alive) setLive(list);
    };
    void load();
    const timer = setInterval(() => void load(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <div className={'relative mt-4 flex flex-col gap-2 border-t border-border pt-3'}>
      <span className={'text-[11px] font-semibold uppercase tracking-wide text-text-secondary'}>
        Services reachable from your phone
      </span>
      <div className={'grid grid-cols-2 gap-2'}>
        {SERVICES.map(({ id, label }) => {
          const found = live?.find((s) => s.service === id);
          const checking = live === null;
          return (
            <div key={id} className={'flex items-center gap-2 rounded-lg bg-card-background px-3 py-2'}>
              <span
                className={cn(
                  'h-1.5 w-1.5 shrink-0 rounded-full',
                  checking ? 'animate-pulse bg-amber-400' : found ? 'animate-pulse bg-emerald-400' : 'bg-text-secondary/40',
                )}
              />
              <span className={'min-w-0 flex-1 truncate text-xs font-semibold text-text-primary'}>{label}</span>
              <span className={cn('font-mono text-[10px]', found ? 'text-emerald-400' : 'text-text-secondary')}>
                {checking ? 'Checking' : found ? `:${found.port}` : 'Offline'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
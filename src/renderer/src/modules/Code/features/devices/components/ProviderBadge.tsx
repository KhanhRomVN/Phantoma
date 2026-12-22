// ─── Imports ─────────────────────────────────────────────────────────────────
import { Network } from 'lucide-react';
import { Favicon, getFaviconUrl } from '@renderer/utils/favicon';
import { cn } from '@renderer/utils/cn';
import { PROVIDERS, type VpnProvider } from '../data/devices.types';

// ─── Components ──────────────────────────────────────────────────────────────
export function ProviderFavicon({
  provider,
  size = 12,
  className,
}: {
  provider: VpnProvider;
  size?: number;
  className?: string;
}) {
  return (
    <Favicon
      url={getFaviconUrl(`https://${PROVIDERS[provider].domain}`, 32)}
      size={size}
      className={cn('shrink-0 rounded-sm', className)}
      fallbackIcon={
        <Network style={{ width: size, height: size }} className={PROVIDERS[provider].text} />
      }
    />
  );
}

export function ProviderFaviconBadge({
  provider,
  status,
  className,
}: {
  provider: VpnProvider;
  status?: { outline: string; dot: string; pulse?: boolean };
  className?: string;
}) {
  return (
    <span
      className={cn(
        'relative grid h-[26px] w-[26px] shrink-0 place-items-center rounded-md bg-panel-background',
        status && cn('outline-1 outline-dashed outline-offset-2', status.outline),
        className,
      )}
    >
      <ProviderFavicon provider={provider} size={13} />
      {status && (
        <span
          className={cn(
            'absolute -right-1 -top-1 h-1.5 w-1.5 rounded-full ring-2 ring-[var(--card-background,transparent)] outline outline-1 outline-offset-2',
            status.outline,
            status.dot,
            status.pulse && 'animate-pulse',
          )}
        />
      )}
    </span>
  );
}

export function ProviderLabel({ provider, className }: { provider: VpnProvider; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <ProviderFavicon provider={provider} size={16} />
      <span className={'text-xs font-semibold uppercase tracking-wide text-text-secondary'}>
        {PROVIDERS[provider].label}
      </span>
    </span>
  );
}

export function ProviderBadge({ provider, className }: { provider: VpnProvider; className?: string }) {
  const meta = PROVIDERS[provider];
  return (
    <span
      className={cn(
        'inline-flex h-5 shrink-0 items-center gap-1 rounded-md pl-1 pr-1.5 text-[10px] font-semibold',
        meta.soft,
        className,
      )}
    >
      <ProviderFavicon provider={provider} />
      {meta.label}
    </span>
  );
}

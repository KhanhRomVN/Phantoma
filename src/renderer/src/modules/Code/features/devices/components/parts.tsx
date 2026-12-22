// ─── Imports ─────────────────────────────────────────────────────────────────
import type { ReactNode } from 'react';
import { Network, Smartphone } from 'lucide-react';
import { cn } from '@renderer/utils/cn';

// ─── Constants ───────────────────────────────────────────────────────────────
export const LABEL = 'text-[10px] font-semibold uppercase tracking-wide text-text-secondary';

export const FIELD =
  'h-9 w-full rounded-lg border border-transparent bg-input-background px-3 text-xs text-text-primary outline-none transition-colors placeholder:text-text-secondary/60';

// ─── Components ──────────────────────────────────────────────────────────────
export function IconButton({
  title,
  onClick,
  className,
  children,
}: {
  title: string;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type={'button'}
      title={title}
      onClick={onClick}
      className={cn(
        'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-card-hover hover:text-text-primary',
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Toggle({
  checked,
  onChange,
  title,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title?: string;
}) {
  return (
    <button
      type={'button'}
      role={'switch'}
      aria-checked={checked}
      title={title}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-4 w-7 shrink-0 rounded-full transition-colors',
        checked ? 'bg-emerald-400/80' : 'bg-text-secondary/30',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all',
          checked ? 'left-[14px]' : 'left-0.5',
        )}
      />
    </button>
  );
}

export function EmptyState({
  kind,
  title,
  hint,
}: {
  kind: 'endpoints' | 'devices';
  title: string;
  hint?: string;
}) {
  const Icon = kind === 'endpoints' ? Network : Smartphone;
  return (
    <div className={'flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center'}>
      <div className={'grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary'}>
        <Icon className={'h-5 w-5'} strokeWidth={1.8} />
      </div>
      <span className={'text-xs font-semibold text-text-primary'}>{title}</span>
      {hint && <span className={'max-w-[220px] text-[11px] leading-relaxed text-text-secondary'}>{hint}</span>}
    </div>
  );
}

export function SectionLabel({
  children,
  count,
  action,
}: {
  children: ReactNode;
  count?: number;
  action?: ReactNode;
}) {
  return (
    <div className={'flex items-center gap-2 px-1 pt-2'}>
      <span className={LABEL}>{children}</span>
      {count !== undefined && (
        <span className={'rounded-full bg-card-background px-1.5 font-mono text-[10px] text-text-secondary'}>
          {count}
        </span>
      )}
      {action && <div className={'ml-auto'}>{action}</div>}
    </div>
  );
}

export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span className={LABEL}>{label}</span>
      {children}
      {hint && <span className={'text-[11px] text-text-secondary/70'}>{hint}</span>}
    </div>
  );
}
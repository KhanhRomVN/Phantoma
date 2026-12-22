// ─── Imports ─────────────────────────────────────────────────────────────────
import type { ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@renderer/utils/cn';

// ─── Interfaces ──────────────────────────────────────────────────────────────
export interface FilterChip<T extends string> {
  id: T;
  label: string;
  count: number;
  dot?: string;
  icon?: ReactNode;
}

interface SearchFilterBarProps<T extends string> {
  query: string;
  onQuery: (value: string) => void;
  placeholder: string;
  chips: FilterChip<T>[];
  active: T;
  onActive: (id: T) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────
export function SearchFilterBar<T extends string>({
  query,
  onQuery,
  placeholder,
  chips,
  active,
  onActive,
}: SearchFilterBarProps<T>) {
  return (
    <div className={'flex flex-col gap-2'}>
      <div className={'relative'}>
        <Search className={'pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary/60'} />
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={placeholder}
          className={'h-8 w-full rounded-lg bg-card-background pl-8 pr-8 text-xs text-text-primary outline-none placeholder:text-text-secondary/50'}
        />
        {query && (
          <button
            type={'button'}
            title={'Clear search'}
            onClick={() => onQuery('')}
            className={'absolute right-2 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary'}
          >
            <X className={'h-3.5 w-3.5'} />
          </button>
        )}
      </div>

      <div className={'flex flex-wrap items-center gap-1'}>
        {chips.map((c) => (
          <button
            key={c.id}
            type={'button'}
            onClick={() => onActive(c.id)}
            className={cn(
              'flex h-6 items-center gap-1.5 rounded-sm px-2 text-[10px] font-semibold uppercase tracking-wide transition-colors',
              active === c.id
                ? 'bg-primary/10 text-primary'
                : 'bg-card-background text-text-secondary hover:bg-card-hover hover:text-text-primary',
            )}
          >
            {c.icon}
            {c.dot && <span className={cn('h-1.5 w-1.5 rounded-full', c.dot)} />}
            {c.label}
            <span className={'font-mono opacity-70'}>{c.count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
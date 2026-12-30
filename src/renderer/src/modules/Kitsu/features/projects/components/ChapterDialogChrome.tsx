import type { ReactNode } from 'react';
import { Icon } from '../../../shared/components/icons/Icon';

type HeadProps = {
  no: number;
  vol: number;
  count: number;
  size: string;
  review: boolean;
  onClose: () => void;
};

const chip =
  'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-medium';

export function ChapterDialogHead({ no, vol, count, size, review, onClose }: HeadProps) {
  return (
    <header className="relative flex flex-none items-center gap-4 overflow-hidden rounded-t-xl border-0 border-b border-dashed border-border px-5 py-4">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_140%_at_0%_0%,rgb(var(--primary)/0.18),transparent_55%)]" />
      <div className="relative flex h-12 w-12 flex-none -rotate-3 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary">
        <span className="text-[9px] font-semibold uppercase tracking-widest">Ch</span>
        <b className="text-lg leading-none">{no}</b>
      </div>
      <div className="relative min-w-0">
        <h2 className="m-0 flex items-center gap-2 text-base font-semibold text-text-primary">
          {review ? 'Pages' : 'New chapter'}
          <span className="h-fit w-fit rounded-md border border-dashed border-primary px-1.5 py-0.5 text-[11px] font-medium leading-none text-primary">
            Vol. {vol}
          </span>
        </h2>
        <p className="m-0 truncate text-xs text-text-secondary">
          {review ? 'Review your raws' : 'Add details and raws'}
        </p>
      </div>
      <div className="relative ml-auto flex flex-wrap items-center justify-end gap-2">
        {count > 0 && (
          <>
            <span className={`${chip} bg-success/10 text-success`}>
              <Icon n="image" s={12} />
              {count} pages
            </span>
            <span className={`${chip} bg-warn/10 text-warn`}>
              <Icon n="layers" s={12} />
              {size}
            </span>
          </>
        )}
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="ml-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border-0 bg-text-secondary/10 text-text-secondary transition hover:bg-error/10 hover:text-error"
        >
          <Icon n="x" s={14} />
        </button>
      </div>
    </header>
  );
}

export function ChapterDialogDock({ children }: { children: ReactNode }) {
  return (
    <footer className="flex flex-none items-center justify-end gap-2 border-0 border-t border-dashed border-border px-5 py-3">
      {children}
    </footer>
  );
}

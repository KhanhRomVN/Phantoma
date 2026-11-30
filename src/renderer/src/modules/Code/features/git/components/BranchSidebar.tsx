// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { memo, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

// ── UI ──
import {
  ChevronDown,
  ChevronRight,
  Cloud,
  GitBranch,
  Laptop,
  Loader2,
  Search,
  Tag,
} from 'lucide-react';

// ── Utils ──
import { cn } from '@renderer/utils/cn';

// ─── Interfaces ──────────────────────────────────────────────────────────────
interface BranchSidebarProps {
  local: string[];
  remote: string[];
  tags?: string[];
  current: string | null;
  selected?: string | null;
  busy?: string | null;
  onJump: (name: string) => void;
  onCheckout: (name: string) => void;
  onRemoteContextMenu?: (e: React.MouseEvent, name: string) => void;
  title: string;
}

// ─── Component ───────────────────────────────────────────────────────────────
function Section({
  title,
  icon,
  count,
  children,
}: {
  title: string;
  icon: ReactNode;
  count: number;
  children: ReactNode;
}) {
  // ── State ──
  const [open, setOpen] = useState(true);

  // ── Render ──
  return (
    <div className={'shrink-0'}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'w-full flex items-center gap-[7px] px-3 py-[7px] border-b border-border cursor-pointer select-none font-mono text-[14px] font-semibold text-text-secondary hover:text-text-primary transition-colors',
          open ? 'bg-white/[0.02]' : 'bg-card-background',
        )}
      >
        {open ? (
          <ChevronDown className={'w-[11px] h-[11px] shrink-0 text-text-secondary/50'} />
        ) : (
          <ChevronRight className={'w-[11px] h-[11px] shrink-0 text-text-secondary/50'} />
        )}
        {icon}
        <span className={'min-w-0 truncate'}>{title}</span>
        <span className={'ml-auto h-5 flex items-center font-medium text-text-secondary/50'}>{count}</span>
      </button>
      {open && <div className={'border-b border-border'}>{children}</div>}
    </div>
  );
}

export const BranchSidebar = memo(function BranchSidebar({
  local,
  remote,
  tags = [],
  current,
  selected = null,
  busy = null,
  onJump,
  onCheckout,
  onRemoteContextMenu,
  title,
}: BranchSidebarProps) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const localList = q ? local.filter((b) => b.toLowerCase().includes(q)) : local;
  const remoteList = q ? remote.filter((b) => b.toLowerCase().includes(q)) : remote;
  const tagList = q ? tags.filter((t) => t.toLowerCase().includes(q)) : tags;

  const renderTag = (name: string) => (
    <button
      key={name}
      onClick={() => onJump(name)}
      title={name}
      className={cn(
        'relative w-full flex items-center gap-2 pl-6 pr-3 h-7 text-left text-[12px] font-mono transition-colors cursor-pointer',
        name === selected
          ? 'bg-card-hover text-text-primary'
          : 'text-text-secondary hover:bg-card-hover hover:text-text-primary',
      )}
    >
      {name === selected && <span className={'absolute left-0 top-1 bottom-1 w-[3px] rounded-r bg-text-secondary'} />}
      <Tag className={'w-3 h-3 shrink-0'} />
      <span className={'truncate'}>{name}</span>
    </button>
  );

  const renderItem = (name: string, isRemote: boolean) => {
    // ── Derived ──
    const isCurrent = !isRemote && name === current;
    const slash = name.indexOf('/');

    // ── Render ──
    return (
      <button
        key={name}
        onClick={() => onJump(name)}
        onDoubleClick={() => !isCurrent && onCheckout(name)}
        onContextMenu={isRemote && onRemoteContextMenu ? (e) => onRemoteContextMenu(e, name) : undefined}
        title={isCurrent ? name : `${name} — double-click to checkout`}
        className={cn(
          'relative w-full flex items-center gap-2 pl-6 pr-3 h-7 text-left text-[12px] font-mono transition-colors cursor-pointer',
          name === selected
            ? 'bg-card-hover text-text-primary'
            : 'text-text-secondary hover:bg-card-hover hover:text-text-primary',
        )}
      >
        {name === selected && <span className={'absolute left-0 top-1 bottom-1 w-[3px] rounded-r bg-text-secondary'} />}
        <GitBranch className={'w-3 h-3 shrink-0'} />
        <span className={'truncate'}>
          {isRemote && slash > 0 ? (
            <>
              <span className={'text-text-secondary/50'}>{name.slice(0, slash + 1)}</span>
              {name.slice(slash + 1)}
            </>
          ) : (
            name
          )}
        </span>
        {busy === name && <Loader2 className={'ml-auto w-3 h-3 animate-spin'} />}

      </button>
    );
  };

  const asideRef = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(260);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!dragging) return;

    // ── Handlers ──
    const onMove = (e: MouseEvent) => {
      const left = asideRef.current?.getBoundingClientRect().left ?? 0;
      setWidth(Math.max(180, Math.min(480, e.clientX - left)));
    };
    const onUp = () => setDragging(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);

    // ── Render ──
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [dragging]);

  return (
    <aside
      ref={asideRef}
      style={{ width }}
      className={'relative shrink-0 border-r border-border flex flex-col min-h-0 bg-panel-background/40'}
    >
      <div
        onMouseDown={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        className={cn(
          'absolute top-0 -right-0.5 w-1 h-full z-10 cursor-col-resize hover:bg-info transition-colors',
          dragging && 'bg-info',
        )}
      />
      <div className={'h-11 shrink-0 px-4 flex items-center border-b border-border'}>
        <span className={'text-[13px] font-semibold text-text-primary truncate'}>{title}</span>
      </div>
      <div className={'relative shrink-0'}>
        <Search className={'absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-secondary/60 pointer-events-none'} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={'Filter branches...'}
          className={'w-full pl-8 pr-3 h-9 text-xs bg-input-background border-0 border-b border-border rounded-none text-text-primary placeholder:text-text-secondary/50 focus:outline-none'}
        />
      </div>
      <div className={'flex-1 overflow-y-auto pb-3'}>
        <Section title={'Local'} icon={<Laptop className={'w-3 h-3'} />} count={localList.length}>
          {localList.map((b) => renderItem(b, false))}
        </Section>
        <Section title={'Remote'} icon={<Cloud className={'w-3 h-3'} />} count={remoteList.length}>
          {remoteList.map((b) => renderItem(b, true))}
        </Section>
        <Section title={'Tags'} icon={<Tag className={'w-3 h-3'} />} count={tagList.length}>
          {tagList.map((t) => renderTag(t))}
        </Section>
      </div>
    </aside>
  );
});
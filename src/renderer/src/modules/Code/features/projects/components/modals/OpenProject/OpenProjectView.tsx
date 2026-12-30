import {
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  type ReactNode,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, FolderOpen, Loader2, X } from 'lucide-react';
import { cn } from '@renderer/utils/cn';
import { ProjectLogoImage } from '../../ProjectLogo';
import { OpenProjectHero } from './OpenProjectHero';
import { LanguageBadgeIcon } from './LanguageBadgeIcon';
import { shortenPath } from '../../../utils/open-project.util';
import { type StackInfo } from '../../../utils/detect-stack.util';
import { type Mode } from '../../../types/open-project.types';

export interface ProjectItem {
  key: string;
  group: string;
  name: string;
  path: string;
  selected: boolean;
  stack?: StackInfo;
  logoPath: string | null;
  onSelect: () => void;
  onOpen?: () => void;
  onRemove?: () => void;
}

interface OpenProjectViewProps {
  isOpen: boolean;
  blocked: boolean;
  mode: Mode;
  items: ProjectItem[];
  confirming: boolean;
  cloneUrl: string;
  cloneForm: ReactNode;
  preview: ReactNode;
  error: string;
  loading: boolean;
  canSubmit: boolean;
  onModeChange: (mode: Mode) => void;
  onBrowse: () => void;
  onSubmit: () => void;
  onClose: () => void;
}

export function OpenProjectView(props: OpenProjectViewProps) {
  const { isOpen, blocked, mode, items, confirming, loading, canSubmit, error } = props;
  // ASSUMED: tiêu đề giữ tiếng Anh cho đồng bộ với UI
  const title = confirming ? 'Confirm project' : 'Open project';
  const confirmItem = confirming ? items.find((i) => i.selected) : undefined;
  const panelRef = useRef<HTMLDivElement>(null);
  const hasItems = items.length > 0;
  const isLocal = mode === 'local';

  useEffect(() => {
    if (!isOpen || blocked) return;
    const onEscape = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') props.onClose();
    };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [isOpen, blocked, props.onClose]);

  const selectedKey = items.find((i) => i.selected)?.key;

  useEffect(() => {
    if (isOpen && isLocal && !selectedKey) items[0]?.onSelect();
  }, [isOpen, isLocal, items, selectedKey]);

  useEffect(() => {
    if (isOpen) panelRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    panelRef.current
      ?.querySelector('[data-row][aria-selected=true]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [selectedKey]);

  const move = (step: number) => {
    if (!items.length) return;
    const index = items.findIndex((i) => i.selected);
    const next = index < 0 ? 0 : (index + step + items.length) % items.length;
    items[next].onSelect();
    props.onModeChange('local');
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const onButton = e.target instanceof HTMLButtonElement;
    if (e.key === 'Tab') {
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'input, button:not(:disabled)',
      );
      if (!focusable?.length) return;
      const edge = e.shiftKey ? focusable[0] : focusable[focusable.length - 1];
      if (document.activeElement === edge) {
        e.preventDefault();
        focusable[e.shiftKey ? focusable.length - 1 : 0].focus();
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      props.onBrowse();
    } else if (
      !confirming &&
      !(e.target as HTMLElement).closest('[data-clone]') &&
      (e.key === 'ArrowDown' || e.key === 'ArrowUp')
    ) {
      e.preventDefault();
      move(e.key === 'ArrowDown' ? 1 : -1);
    } else if (e.key === 'Enter' && !onButton) {
      e.preventDefault();
      props.onSubmit();
    }
  };

  const groups = [...new Set(items.map((i) => i.group))];

  const renderRow = (item: ProjectItem) => (
    <div
      key={item.key}
      data-row
      role="option"
      aria-selected={item.selected}
      onClick={() => {
        item.onSelect();
        props.onModeChange('local');
      }}
      onDoubleClick={item.onOpen}
      className={cn(
        'group flex items-center gap-3 h-11 px-5 border-l-2 cursor-pointer',
        item.selected && isLocal
          ? 'border-l-primary bg-white/[0.05]'
          : 'border-l-transparent hover:bg-white/[0.03]',
      )}
    >
      <span className="w-5 h-5 grid place-items-center shrink-0 text-text-secondary">
        {item.logoPath ? (
          <ProjectLogoImage
            path={item.logoPath}
            side={40}
            className="w-full h-full object-contain"
          />
        ) : (
          <LanguageBadgeIcon stack={item.stack} />
        )}
      </span>
      <span className="shrink-0 max-w-[45%] truncate text-[13px] font-medium text-text-primary">
        {item.name}
      </span>
      <span
        className="flex-1 min-w-0 truncate text-right font-mono text-[11px] text-text-secondary"
        title={item.path}
      >
        {shortenPath(item.path)}
      </span>
      {item.onRemove && (
        <button
          type="button"
          aria-label={'Remove ' + item.name + ' from recent'}
          title="Remove from recent"
          onClick={(e) => {
            e.stopPropagation();
            item.onRemove?.();
          }}
          className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-text-secondary hover:text-error"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  const submit = (
    <div className="space-y-2">
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-left text-[11px] text-error">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </p>
      )}
      <button
        type="button"
        onClick={props.onSubmit}
        disabled={!canSubmit || loading}
        className="w-full h-9 rounded-md flex items-center justify-center gap-2 text-[13px] font-medium bg-primary/10 text-primary hover:bg-primary/20 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        {isLocal ? 'Open project' : 'Clone repository'}
      </button>
    </div>
  );

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[9998] flex items-center justify-center p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
        >
          <div className="absolute inset-0 bg-black/75" onClick={props.onClose} />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(var(--text-primary)/0.18)_1px,transparent_1px)] bg-[size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_80%)]" />
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.12] mix-blend-overlay"
          >
            <filter id="op-noise">
              <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
              <feColorMatrix type="saturate" values="0" />
            </filter>
            <rect width="100%" height="100%" filter="url(#op-noise)" />
          </svg>
          <div className="pointer-events-none absolute h-[90vmin] w-[90vmin] rounded-full bg-[radial-gradient(circle,rgb(var(--primary)/0.22),transparent_65%)]" />
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            onKeyDown={onKeyDown}
            className={cn(
              'relative w-full max-h-full flex flex-col overflow-hidden rounded-lg border border-border bg-background shadow-2xl outline-none',
              confirming
                ? 'max-w-[840px]'
                : hasItems
                  ? 'h-[640px] max-w-[720px]'
                  : 'h-[480px] max-w-[880px]',
            )}
          >
            <header className="flex items-center justify-between h-12 px-5 border-b border-border shrink-0">
              <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
              <button
                type="button"
                onClick={props.onClose}
                aria-label="Close"
                className="text-text-secondary hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="flex-1 min-h-0 flex flex-col">
              {confirmItem ? (
                <div className="min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-4">

                  {isValidElement<{ action?: ReactNode }>(props.preview) &&
                    cloneElement(props.preview, {
                      action: (
                        <div className="flex items-end gap-2">
                          <button
                            type="button"
                            onClick={props.onClose}
                            className="h-9 px-4 rounded-md text-[13px] font-medium text-text-secondary hover:bg-text-secondary/10 hover:text-text-primary"
                          >
                            Cancel
                          </button>
                          <div style={{ width: 176 }}>{submit}</div>
                        </div>
                      ),
                    })}
                </div>
              ) : hasItems ? (
                <>
                  <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3">
                    {isLocal ? (
                      groups.map((group) => (
                        <section key={group} className="mb-2">
                          <h4 className="px-2 py-1.5 text-left text-[11px] text-text-secondary">
                            {group}
                          </h4>
                          <div role="listbox" aria-label={group} className="space-y-1">
                            {items
                              .filter((i) => i.group === group)
                              .map((item) => (
                                <div
                                  key={item.key}
                                  className={cn(
                                    'rounded-lg border overflow-hidden',
                                    item.selected
                                      ? 'border-primary/40 bg-card-background'
                                      : 'border-transparent',
                                  )}
                                >
                                  {renderRow(item)}
                                  {item.selected && (
                                    <div className="px-4 pb-4 pt-1 space-y-4">
                                      {props.preview}
                                      {submit}
                                    </div>
                                  )}
                                </div>
                              ))}
                          </div>
                        </section>
                      ))
                    ) : (
                      <div className="p-2 space-y-4">{props.preview}</div>
                    )}
                  </div>
                  <div
                    data-clone
                    className="shrink-0 max-h-[55%] overflow-y-auto custom-scrollbar border-t border-border p-4 space-y-3"
                  >
                    <div className="flex items-end gap-3">
                      <div className="flex-1 min-w-0">{props.cloneForm}</div>
                      {isLocal && (
                        <button
                          type="button"
                          onClick={props.onBrowse}
                          className="shrink-0 h-9 px-4 rounded-md flex items-center gap-2 bg-text-secondary/10 text-[13px] font-medium text-text-secondary hover:bg-primary/10 hover:text-primary"
                        >
                          <FolderOpen className="w-4 h-4" />
                          Browse folder
                        </button>
                      )}
                    </div>
                    {!isLocal && submit}
                  </div>
                </>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
                  <OpenProjectHero
                    url={props.cloneUrl}
                    onBrowse={props.onBrowse}
                    onFocusUrl={() =>
                      panelRef.current
                        ?.querySelector<HTMLInputElement>('[data-clone] input')
                        ?.focus()
                    }
                  >
                    <div className="space-y-4">
                      {props.cloneForm}
                      {!isLocal && props.preview}
                      {!isLocal && submit}
                    </div>
                  </OpenProjectHero>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

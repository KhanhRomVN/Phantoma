/**
 * ------------------------------------------------------------------
 * ModuleNavigatorModal
 * ------------------------------------------------------------------
 * Modal điều hướng nhanh giữa các module. Hỗ trợ tìm kiếm,
 * điều hướng bằng phím, và hiển thị trạng thái target đang chạy
 * cho module Emulate.
 *
 * Main features:
 * - Tìm kiếm module theo tên hoặc mô tả
 * - Điều hướng bằng phím mũi tên, Enter để chọn, Esc để đóng
 * - Hiển thị badge số lượng target đang chạy cho module Emulate
 * - Footer tách riêng (memo) để tránh re-render khi hover item
 * ------------------------------------------------------------------
 */

// ── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useState, useEffect, useRef, memo } from 'react';

// ── UI ──
import { Search, ArrowUp, ArrowDown, CornerDownLeft, Circle } from 'lucide-react';

// ── Hooks ──
import { useRunningTargets } from '@renderer/modules/Emulate/shared/hooks/useRunningTargets';

// ── Utils ──
import { cn } from '@renderer/utils/cn';

// ── Config ──
import { getModulesForQuickNav } from '@renderer/modules/module.registry';

// ── Components ──
import { Modal, ModalBody, ModalFooter } from '../ui/Modal';
import { Kbd } from '../ui/Kbd';
// ─── Interfaces ─────────────────────────────────────────────────────────
interface QuickNavItem {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  action: () => void;
  color?: string;
}

interface ModuleNavigatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** If not provided, will use modules from registry */
  items?: QuickNavItem[];
}

// ─── Footer Component ───────────────────────────────────────────────────
// Tách riêng footer để tránh re-render khi hover item (chỉ phụ thuộc vào resultCount)
const QuickNavFooter = memo(function QuickNavFooter({ resultCount }: { resultCount: number }) {
  return (
    <ModalFooter className="px-4 py-3 border-t border-border flex items-center justify-between text-[10px]">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1">
          <div className="flex items-center justify-center bg-card-hover/70 rounded p-1">
            <Kbd>
              <ArrowUp className="w-3 h-3" strokeWidth={1.5} />
              <ArrowDown className="w-3 h-3" strokeWidth={1.5} />
            </Kbd>
          </div>
          <span className="text-text-primary">Navigate</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="flex items-center justify-center bg-card-hover/70 rounded p-1">
            <Kbd>
              <CornerDownLeft className="w-3 h-3" strokeWidth={1.5} />
            </Kbd>
          </div>
          <span className="text-text-primary">Select</span>
        </div>
        <div className="flex items-center gap-1">
          <Kbd>ESC</Kbd>
          <span className="text-text-primary">Close</span>
        </div>
      </div>
      <span className="text-text-secondary/60">{resultCount} results</span>
    </ModalFooter>
  );
});

// ─── Component ──────────────────────────────────────────────────────────
export function ModuleNavigatorModal({ isOpen, onClose, items: customItems }: ModuleNavigatorModalProps) {
  // Use custom items if provided, otherwise use registry
  const items =
    customItems ??
    getModulesForQuickNav().map((m) => ({
      id: m.id,
      title: m.title,
      description: m.description,
      icon: <m.icon className="h-4 w-4" />,
      action: () => {
        // Module switching is handled by the caller
      },
      color: m.color,
    }));
  // ── State ──
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isKeyboardNav, setIsKeyboardNav] = useState(false);

  // ── Refs ──
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const keyboardTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // ── Store ──
  const { runningTargets, count: runningCount } = useRunningTargets();

  // ── Derived ──
  const filteredItems = items.filter(
    (item) =>
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.description.toLowerCase().includes(search.toLowerCase()),
  );

  // ── Effects ──
  useEffect(() => {
    if (selectedIndex >= filteredItems.length) {
      setSelectedIndex(0);
    }
  }, [filteredItems, selectedIndex]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // ── Handlers ──
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      setIsKeyboardNav(true);
      if (keyboardTimeoutRef.current) {
        clearTimeout(keyboardTimeoutRef.current);
      }
      keyboardTimeoutRef.current = setTimeout(() => {
        setIsKeyboardNav(false);
      }, 300);
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const newIndex = Math.min(selectedIndex + 1, filteredItems.length - 1);
      setSelectedIndex(newIndex);
      scrollToSelected(newIndex);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const newIndex = Math.max(selectedIndex - 1, 0);
      setSelectedIndex(newIndex);
      scrollToSelected(newIndex);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        filteredItems[selectedIndex].action();
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const scrollToSelected = (index: number) => {
    if (listRef.current) {
      const items = listRef.current.querySelectorAll('[data-item]');
      if (items[index]) {
        items[index].scrollIntoView({ block: 'nearest' });
      }
    }
  };

  // ── Render ──
  return (
    <Modal isOpen={isOpen} onClose={onClose} className="w-full max-w-2xl">
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-3 bg-card-hover rounded-lg px-3 py-2">
          <Search className="w-4 h-4 text-text-secondary" strokeWidth={1.5} />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search modules..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 bg-transparent outline-none text-text-primary placeholder:text-text-secondary/60 text-sm"
            autoFocus
          />
        </div>
      </div>

      <ModalBody className="p-0 max-h-[400px] overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border/50">
        <div ref={listRef} className="py-2">
          {filteredItems.length === 0 ? (
            <div className="text-center py-8 text-text-secondary/60 text-sm">No results found</div>
          ) : (
            filteredItems.map((item, index) => (
              <div
                key={item.id}
                data-item
                className={cn(
                  'flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors',
                  index === selectedIndex
                    ? 'bg-primary/10 text-text-primary'
                    : 'hover:bg-card-hover text-text-secondary',
                )}
                onClick={() => {
                  item.action();
                  onClose();
                }}
                onMouseEnter={() => {
                  if (!isKeyboardNav) {
                    setSelectedIndex(index);
                  }
                }}
              >
                <div
                  className={cn(
                    'shrink-0 w-8 h-8 flex items-center justify-center rounded-md bg-card-hover/50',
                    item.color || 'text-primary',
                  )}
                >
                  {item.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{item.title}</span>
                    {item.id === 'emulate' && runningCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        <Circle className="w-2 h-2 fill-current" />
                        {runningCount}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-text-secondary/70 truncate">{item.description}</div>
                  {item.id === 'emulate' && runningTargets.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {runningTargets.slice(0, 3).map((target) => (
                        <div
                          key={target.id}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-card-hover border border-border text-text-secondary"
                          title={target.title}
                        >
                          {target.favicon ? (
                            <img src={target.favicon} alt="" className="w-3 h-3 rounded" />
                          ) : (
                            <Circle className="w-2 h-2 fill-current text-emerald-400" />
                          )}
                          <span className="max-w-[100px] truncate">{target.title}</span>
                        </div>
                      ))}
                      {runningTargets.length > 3 && (
                        <div className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] bg-card-hover border border-border text-text-secondary">
                          +{runningTargets.length - 3} more
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {index === selectedIndex && (
                  <div className="shrink-0 text-text-secondary/50">
                    <CornerDownLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </ModalBody>

      <QuickNavFooter resultCount={filteredItems.length} />
    </Modal>
  );
}

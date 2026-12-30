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
 * - Bảng lệnh 2 cột (portal + framer-motion), highlight trượt theo mục đang chọn
 * ------------------------------------------------------------------
 */

// ── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

// ── UI ──
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Search, SearchX } from 'lucide-react';

// ── Hooks ──
import { useRunningTargets } from '@renderer/modules/Emulate/shared/hooks/useRunningTargets';

// ── Utils ──
import { cn } from '@renderer/utils/cn';

// ── Config ──
import { getModulesForQuickNav } from '@renderer/modules/module.registry';


// ─── Interfaces ─────────────────────────────────────────────────────────
interface QuickNavItem {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  logo?: string;
  action: () => void;
  color?: string;
}

interface ModuleNavigatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** If not provided, will use modules from registry */
  items?: QuickNavItem[];
}

// ─── Component ──────────────────────────────────────────────────────────
export function ModuleNavigatorModal({
  isOpen,
  onClose,
  items: customItems,
}: ModuleNavigatorModalProps) {
  // Use custom items if provided, otherwise use registry
  const items: QuickNavItem[] =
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
      logo: m.logo,
    }));
  // ── State ──
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  // ── Refs ──
  const inputRef = useRef<HTMLInputElement>(null);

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
      setSearch('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // ── Handlers ──
  const select = (item: QuickNavItem) => {
    item.action();
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowDown: 2, ArrowUp: -2 };
    if (!search) Object.assign(steps, { ArrowRight: 1, ArrowLeft: -1 });

    if (e.key in steps) {
      e.preventDefault();
      const next = Math.max(0, Math.min(selectedIndex + steps[e.key], filteredItems.length - 1));
      setSelectedIndex(next);
      document.getElementById(`module-nav-${filteredItems[next]?.id}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) select(filteredItems[selectedIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  // ── Render ──
  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[14vh]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={onClose} />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Module navigator"
              tabIndex={-1}
              onKeyDown={handleKeyDown}
              initial={{ y: -10, scale: 0.98 }}
              animate={{ y: 0, scale: 1 }}
              exit={{ y: -6, scale: 0.99 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="relative flex max-h-[70vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl outline-none"
            >
              <label className="flex items-center gap-3 border-b border-border/60 px-5 py-4">
                <Search className="h-4 w-4 text-text-secondary" />
                <input
                  ref={inputRef}
                  value={search}
                  placeholder="Search modules..."
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setSelectedIndex(0);
                  }}
                  className="flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-text-secondary/50"
                />
              </label>

              <div className="min-h-0 overflow-y-auto p-2">
                {filteredItems.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-sm text-text-secondary/60">
                    <SearchX className="h-7 w-7" strokeWidth={1.25} />
                    No results found
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1">
                    {filteredItems.map((item, index) => {
                      const isSelected = index === selectedIndex;
                      return (
                        <button
                          key={item.id}
                          id={`module-nav-${item.id}`}
                          type="button"
                          title={item.description}
                          onMouseMove={() => setSelectedIndex(index)}
                          onClick={() => select(item)}
                          className="relative flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left"
                        >
                          {isSelected && (
                            <motion.span
                              layoutId="module-highlight"
                              transition={{ type: 'spring', stiffness: 600, damping: 45 }}
                              className="absolute inset-0 rounded-xl bg-primary/10 ring-1 ring-inset ring-primary/25"
                            />
                          )}
                          <span
                            className={cn(
                              'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-card-hover/60',
                              item.color || 'text-primary',
                            )}
                          >
                            {item.logo ? (
                              <img src={item.logo} alt="" className="h-8 w-8 object-contain" />
                            ) : (
                              item.icon
                            )}
                          </span>
                          <span className="relative min-w-0 flex-1">
                            <span className="block text-sm font-medium text-text-primary">{item.title}</span>
                            <span className="block truncate text-[11px] text-text-secondary/70">{item.description}</span>
                          </span>
                          {item.id === 'emulate' && runningCount > 0 && (
                            <span
                              title={runningTargets.map((t) => t.title).join(', ')}
                              className="relative flex items-center gap-1 text-[10px] font-medium text-emerald-400"
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              {runningCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>,
    document.body,
  );
}

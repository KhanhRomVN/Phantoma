/**
 * ------------------------------------------------------------------
 * HistoryCard
 * ------------------------------------------------------------------
 * Card hiển thị một hội thoại trong danh sách lịch sử.
 * Lazy-load tin nhắn khi hover/focus/click (qua useHistoryCard), hiển thị
 * model, token usage và context menu. Tự ẩn khi không xác định được
 * provider, model hoặc tổng token.
 *
 * Mapped from Zen to Phantoma (Tailwind + IPC Service).
 * ------------------------------------------------------------------
 */

import React from 'react';
import { createPortal } from 'react-dom';
import { Trash2, Copy, FolderOpen, Zap, Check } from 'lucide-react';
import type { ConversationItem } from '../types';
import { useHistoryCard } from '../hooks/useHistoryCard';
import {
  formatTimeText,
  formatTokens,
  getFaviconUrlSync,
  getItemTimestamp,
  getLatestUserContent,
  getTokenTone,
} from '../utils/history.utils';

interface HistoryCardProps {
  item: ConversationItem;
  onClick: () => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
  providerFavicons?: Record<string, string>;
  selected?: boolean;
}

/** Vị trí con trỏ (viewport) dùng để đặt context menu. */
interface MenuPoint {
  x: number;
  y: number;
}

// ─── Constants ─────────────────────────────────────────────────────────
const MENU_WIDTH = 200;
const MENU_HEIGHT = 140;
const VIEWPORT_MARGIN = 8;

/** Clamp context menu trong viewport ở cả bốn cạnh. */
const getMenuStyle = (p: MenuPoint): React.CSSProperties => ({
  top: Math.max(VIEWPORT_MARGIN, Math.min(p.y, window.innerHeight - MENU_HEIGHT - VIEWPORT_MARGIN)),
  left: Math.max(VIEWPORT_MARGIN, Math.min(p.x, window.innerWidth - MENU_WIDTH - VIEWPORT_MARGIN)),
});

// ─── Class constants (Tailwind) ─────────────────────────────────────────
const CARD_BASE =
  'group relative flex w-full items-center gap-2 box-border py-1.5 pl-2.5 pr-2 rounded-lg border bg-transparent cursor-pointer overflow-hidden outline-none transition active:scale-[0.994]';
const CARD_IDLE =
  'border-transparent hover:bg-card-hover hover:border-border/70 focus-visible:bg-card-hover focus-visible:border-primary';
const CARD_SELECTED =
  'bg-card-hover border-primary/45 hover:border-primary/45 focus-visible:border-primary';
const ACCENT_BASE =
  'absolute left-0 top-1/2 w-[3px] rounded-r-[3px] bg-primary -translate-y-1/2 transition-[height] duration-200 group-hover:h-[56%] group-focus-visible:h-[56%]';
const ICON_BTN =
  'inline-flex items-center justify-center w-[22px] h-[22px] rounded-md border-none bg-transparent text-text-secondary cursor-pointer transition-colors duration-150';

// ─── Component ─────────────────────────────────────────────────────────
const HistoryCard: React.FC<HistoryCardProps> = ({
  item,
  onClick,
  onDelete,
  providerFavicons,
  selected = false,
}) => {
  // ── Behavior (data/cache/clipboard/IPC) ──
  const { messages, copyStatus, triggerLoad, copyContent, openConversationFolder } =
    useHistoryCard(item);

  // ── UI state ──
  const [menuVisible, setMenuVisible] = React.useState(false);
  const [menuPosition, setMenuPosition] = React.useState<MenuPoint>({ x: 0, y: 0 });
  const [failedFavicon, setFailedFavicon] = React.useState<string | null>(null);

  // ── Refs ──
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const menuRef = React.useRef<HTMLDivElement | null>(null);

  // ── Derived ──
  const userContent = React.useMemo(() => getLatestUserContent(messages), [messages]);

  // Tổng số msg (user + assistant không lỗi); trước khi tải dùng messageCount
  const totalMsgs = React.useMemo(() => {
    if (!messages.length) return item.messageCount ?? 0;
    return messages.filter((m) => m.role === 'user' || !m.isError).length;
  }, [messages, item.messageCount]);

  const messagesModel = React.useMemo(() => {
    const m = messages.find((x) => x.role === 'assistant' && (x.modelId || x.providerId));
    return {
      providerId: m?.providerId || null,
      modelId: m?.modelId || null,
    };
  }, [messages]);

  const providerId = item.providerId || item.provider || messagesModel.providerId;
  const modelId = item.modelId || messagesModel.modelId;
  const favicon = providerId
    ? providerFavicons?.[providerId] || getFaviconUrlSync(providerId)
    : null;
  const showFavicon = !!favicon && failedFavicon !== favicon;

  const tokens = item.totalTokenUsage ?? 0;
  const tone = getTokenTone(tokens);

  const timestamp = getItemTimestamp(item);
  const timeText = formatTimeText(timestamp);
  const displayTitle = item.title || userContent || item.preview || 'Untitled';

  const copyLabel =
    copyStatus === 'copied' ? 'Copied' : copyStatus === 'error' ? 'Copy failed' : 'Copy content';

  // ── Callbacks ──
  const closeMenu = React.useCallback((restoreFocus = false) => {
    setMenuVisible(false);
    if (restoreFocus) cardRef.current?.focus();
  }, []);

  // ── Effects ──
  // Đóng context menu khi click ra ngoài
  React.useEffect(() => {
    if (!menuVisible) return;
    const close = () => setMenuVisible(false);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [menuVisible]);

  // Focus item đầu tiên khi mở menu
  React.useEffect(() => {
    if (!menuVisible) return;
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
  }, [menuVisible]);

  // ── Handlers ──
  const handleOpen = () => {
    void triggerLoad();
    onClick();
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [],
    );
    if (!items.length) return;
    const index = items.indexOf(document.activeElement as HTMLButtonElement);

    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
        break;
      case 'ArrowDown':
        e.preventDefault();
        items[(index + 1) % items.length].focus();
        break;
      case 'ArrowUp':
        e.preventDefault();
        items[(index - 1 + items.length) % items.length].focus();
        break;
      case 'Home':
        e.preventDefault();
        items[0].focus();
        break;
      case 'End':
        e.preventDefault();
        items[items.length - 1].focus();
        break;
      case 'Tab':
        closeMenu();
        break;
    }
  };

  const menuItems = [
    {
      icon: <Trash2 size={13} />,
      label: 'Delete conversation',
      danger: true,
      action: (e: React.MouseEvent) => onDelete(item.id, e),
    },
    {
      icon: <Copy size={13} />,
      label: 'Copy content',
      danger: false,
      action: () => void copyContent(),
    },
    {
      icon: <FolderOpen size={13} />,
      label: 'Open conversation folder',
      danger: false,
      action: () => openConversationFolder(),
    },
  ];

  // Ẩn card khi không xác định được provider, model hoặc tổng token
  if (!providerId || !modelId || tokens <= 0) return null;

  // ── Render ──
  return (
    <div className="relative w-full">
      <div
        ref={cardRef}
        className={`${CARD_BASE} ${selected ? CARD_SELECTED : CARD_IDLE}`}
        aria-current={selected ? 'true' : undefined}
        aria-haspopup="menu"
        role="button"
        tabIndex={0}
        onClick={handleOpen}
        onKeyDown={(e) => {
          // Chỉ xử lý khi phím được nhấn trên chính card, không phải trên
          // các button con (Copy/Delete) — tránh chặn hành vi của chúng.
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleOpen();
          }
        }}
        onMouseEnter={() => void triggerLoad()}
        onFocus={() => void triggerLoad()}
        onContextMenu={(e) => {
          e.preventDefault();
          void triggerLoad();
          setMenuPosition({ x: e.clientX, y: e.clientY });
          setMenuVisible(true);
        }}
      >
        <span className={`${ACCENT_BASE} ${selected ? 'h-[56%]' : 'h-0'}`} />

        {/* Avatar provider */}
        <div className="shrink-0 w-6 h-6 rounded-md flex items-center justify-center bg-text-primary/10 border border-border/60 text-[10px] font-bold text-text-secondary overflow-hidden">
          {showFavicon ? (
            <img
              className="w-3.5 h-3.5 rounded-[3px]"
              src={favicon as string}
              alt=""
              onError={() => setFailedFavicon(favicon)}
            />
          ) : (
            (providerId || '?').charAt(0).toUpperCase()
          )}
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-[3px]">
          {/* Row 1: tiêu đề + thời gian / hành động nhanh */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex-1 min-w-0 text-xs font-semibold leading-tight text-text-primary overflow-hidden whitespace-nowrap text-ellipsis">
              {displayTitle}
            </span>
            <div className="relative shrink-0 grid items-center justify-items-end [&>*]:[grid-area:1/1]">
              <span className="text-[10px] font-medium text-text-secondary transition-opacity duration-150 group-hover:opacity-0 group-focus-within:opacity-0">
                {timeText}
              </span>
              <div className="flex gap-0.5 opacity-0 pointer-events-none transition-opacity duration-150 group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto">
                <button
                  type="button"
                  className={`${ICON_BTN} hover:bg-text-primary/10 hover:text-text-primary`}
                  title={copyLabel}
                  aria-label={copyLabel}
                  onClick={(e) => {
                    e.stopPropagation();
                    void copyContent();
                  }}
                >
                  {copyStatus === 'copied' ? <Check size={12} /> : <Copy size={12} />}
                </button>
                <button
                  type="button"
                  className={`${ICON_BTN} hover:bg-error/15 hover:text-error`}
                  title="Delete conversation"
                  aria-label="Delete conversation"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(item.id, e);
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: model, tổng msg, badges */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="max-w-[55%] px-1.5 py-px rounded bg-text-primary/10 text-text-secondary text-[10px] font-medium leading-[15px] overflow-hidden whitespace-nowrap text-ellipsis">
              {modelId}
            </span>
            <span
              className="inline-flex items-center gap-0.5 text-[10px] font-medium text-text-secondary shrink-0"
              title="Total messages"
            >
              {totalMsgs} msg
            </span>
            <span className="flex-1" />
            <span
              className={`inline-flex items-center gap-[3px] px-[7px] py-px rounded text-[10px] font-bold shrink-0 ${tone.chip}`}
              title={`${tokens.toLocaleString()} tokens`}
            >
              <Zap size={9} />
              {formatTokens(tokens)} tok
            </span>
          </div>
        </div>
      </div>

      {/* Context menu */}
      {menuVisible &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Conversation actions"
            className="fixed z-[1000] min-w-[190px] p-1 rounded-[10px] bg-dropdown-background border border-border shadow-xl"
            style={getMenuStyle(menuPosition)}
            onKeyDown={handleMenuKeyDown}
          >
            {menuItems.map((m) => (
              <button
                key={m.label}
                type="button"
                role="menuitem"
                className={`flex items-center gap-2 w-full px-3 py-[7px] border-none rounded-md bg-transparent text-xs text-left cursor-pointer outline-none focus-visible:bg-card-hover ${
                  m.danger
                    ? 'text-error hover:bg-error/10'
                    : 'text-text-primary hover:bg-card-hover'
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  closeMenu();
                  m.action(e);
                }}
              >
                {m.icon}
                <span>{m.label}</span>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
};

export default HistoryCard;
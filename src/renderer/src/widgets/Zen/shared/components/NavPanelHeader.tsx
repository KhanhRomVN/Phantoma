/**
 * ------------------------------------------------------------------
 * NavPanelHeader
 * ------------------------------------------------------------------
 * Header tùy biến dùng chung cho các panel Account / History / Setting
 * (thay cho DrawerHeader): tiêu đề, mô tả, nút đóng và hàng badge điều hướng.
 * ------------------------------------------------------------------
 */

import React, { useState } from 'react';
import { Clock, Settings, Store, User, X } from 'lucide-react';
import { $ } from '@renderer/utils/color';
import { cn } from '@renderer/utils/cn';

export type NavTarget = 'account' | 'history' | 'marketplace' | 'setting';

export const NAV_ITEMS: { id: NavTarget; label: string; icon: typeof User; color: string }[] = [
  { id: 'account', label: 'Account', icon: User, color: 'text-blue-400' },
  { id: 'history', label: 'History', icon: Clock, color: 'text-amber-400' },
  { id: 'marketplace', label: 'Marketplace', icon: Store, color: 'text-pink-400' },
  { id: 'setting', label: 'Setting', icon: Settings, color: 'text-emerald-400' },
];

interface NavPillProps {
  item: (typeof NAV_ITEMS)[number];
  isCurrent: boolean;
  onSelect: (target: NavTarget) => void;
}

const NavPill: React.FC<NavPillProps> = ({ item, isCurrent, onSelect }) => {
  const [hovered, setHovered] = useState(false);
  const Icon = item.icon;
  const highlighted = isCurrent || hovered;
  const accent = $('--text-secondary');
  return (
    <button
      type="button"
      onClick={() => !isCurrent && onSelect(item.id)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md border-none transition-colors"
      style={{
        backgroundColor: highlighted
          ? `color-mix(in srgb, ${accent} 20%, transparent)`
          : $('--input-background'),
        color: accent,
        cursor: isCurrent ? 'default' : 'pointer',
      }}
    >
      <Icon size={12} className={item.color} />
      {item.label}
    </button>
  );
};

interface AgentNavBadgeProps {
  onSelect: (target: NavTarget) => void;
  current?: NavTarget;
  className?: string;
}

export const AgentNavBadge: React.FC<AgentNavBadgeProps> = ({ onSelect, current, className }) => (
  <div className={cn('flex items-center gap-1.5 flex-wrap', className)}>
    {NAV_ITEMS.map((item) => (
      <NavPill key={item.id} item={item} isCurrent={item.id === current} onSelect={onSelect} />
    ))}
  </div>
);

interface NavPanelHeaderProps {
  title: string;
  description: string;
  current: NavTarget;
  onNavigate: (target: NavTarget) => void;
  onClose: () => void;
  maxWidth?: number;
}

const NavPanelHeader: React.FC<NavPanelHeaderProps> = ({
  title,
  description,
  current,
  onNavigate,
  onClose,
  maxWidth,
}) => (
  <div
    className="px-4 pt-3 pb-2.5 shrink-0 flex flex-col gap-2"
    style={maxWidth ? { width: '100%', maxWidth, marginInline: 'auto', boxSizing: 'border-box' } : undefined}
  >
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h3 className="m-0 text-base font-bold tracking-wide text-text-primary">{title}</h3>
        <p className="m-0 mt-0.5 text-xs text-text-secondary opacity-70 truncate">{description}</p>
      </div>
      <button
        onClick={onClose}
        className="p-1.5 rounded-lg border-none bg-text-primary/10 cursor-pointer text-text-secondary hover:bg-error/15 hover:text-error transition-all shrink-0"
        title={`Close ${title}`}
      >
        <X className="w-4 h-4" />
      </button>
    </div>
    <AgentNavBadge current={current} onSelect={onNavigate} />
  </div>
);

export default NavPanelHeader;
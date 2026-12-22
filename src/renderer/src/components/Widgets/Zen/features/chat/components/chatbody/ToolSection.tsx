import React from 'react';
import { ChevronDown, ChevronRight, FilePen, FilePlus, FileText, FolderTree, Search, Terminal, Trash2, Wrench, LucideIcon } from 'lucide-react';
import { cn } from '@renderer/utils/cn';

const TOOL_ICONS: Record<string, LucideIcon> = {
  read_file: FileText,
  write_to_file: FilePlus,
  replace_in_file: FilePen,
  delete_file: Trash2,
  list_files: FolderTree,
  find_files: Search,
  grep: Search,
  run_command: Terminal,
};

export interface ToolSectionItem {
  type: string;
  status: 'success' | 'error' | 'pending';
}

const STATUS_CLASS: Record<ToolSectionItem['status'], string> = {
  success: 'text-success',
  error: 'text-error',
  pending: 'text-text-secondary',
};

interface ToolSectionProps {
  items: ToolSectionItem[];
  /** Thanh tổng [a] -> [b], chỉ hiện khi thu gọn */
  bar?: React.ReactNode;
  children: React.ReactNode;
}

export const toToolSectionItem = (
  type: string,
  actionId: string,
  state: { failed?: Set<string>; rejected?: Set<string>; outputs?: Record<string, unknown>; hasHistory: boolean },
): ToolSectionItem => {
  if (state.failed?.has(actionId) || state.rejected?.has(actionId)) return { type, status: 'error' };
  return { type, status: state.outputs?.[actionId] || state.hasHistory ? 'success' : 'pending' };
};

const ToolSection: React.FC<ToolSectionProps> = ({ items, bar, children }) => {
  const [expanded, setExpanded] = React.useState(false);
  // Tool chưa chạy xong hoặc đang chờ duyệt thì luôn mở để không che nút xác nhận
  const isOpen = expanded || items.some((item) => item.status === 'pending');

  return (
    <div>
      {!isOpen && bar}
      <div
        onClick={() => setExpanded((v) => !v)}
        className="flex flex-wrap items-center gap-1.5 py-1.5 cursor-pointer select-none text-text-secondary"
      >
        {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        <span className="text-[13px]">
          {items.length} tool {items.length === 1 ? 'call' : 'calls'}
        </span>
        {items.map((item, index) => {
          const Icon = TOOL_ICONS[item.type] ?? Wrench;
          return (
            <span
              key={index}
              title={item.type}
              className={cn('inline-flex rounded bg-card-hover p-1', STATUS_CLASS[item.status])}
            >
              <Icon size={12} />
            </span>
          );
        })}
      </div>
      {/* Ẩn bằng CSS để renderer của tool không bị unmount */}
      <div className={cn('flex flex-col', !isOpen && 'hidden')}>{children}</div>
    </div>
  );
};

export default ToolSection;
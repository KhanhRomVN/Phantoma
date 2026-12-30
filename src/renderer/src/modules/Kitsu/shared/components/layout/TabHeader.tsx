import type { ReactNode } from 'react';

type TabHeaderProps = { title: string; desc: ReactNode; hint: string; children?: ReactNode };

// ASSUMED: chỉ bỏ tiêu đề và mô tả, giữ lại các nút thao tác của tab
// title/desc/hint chưa được dùng; có thể xóa khỏi các nơi gọi khi dọn code
export const TabHeader = ({ children }: TabHeaderProps) =>
  children ? <div className="mb-4 flex flex-wrap items-center justify-end gap-2">{children}</div> : null;
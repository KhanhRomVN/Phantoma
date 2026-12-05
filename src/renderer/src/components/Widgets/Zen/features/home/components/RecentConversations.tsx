/**
 * ------------------------------------------------------------------
 * RecentConversations
 * ------------------------------------------------------------------
 * Component hiển thị danh sách hội thoại gần đây trong Home panel.
 * Tái sử dụng HistoryCard từ feature history.
 *
 * Main features:
 * - Hiển thị tối đa 10 hội thoại gần nhất
 * - Loading state khi đang fetch
 * - Cho phép xóa hội thoại trực tiếp
 * ------------------------------------------------------------------
 */

import React from 'react';
import { Loader2 } from 'lucide-react';
import { ConversationItem } from '../../history/types';
import HistoryCard from '../../history/components/HistoryCard';

interface RecentConversationsProps {
  conversations: ConversationItem[];
  isLoading: boolean;
  onLoadConversation?: (
    conversationId: string,
    tabId: number,
    folderPath: string | null,
    connectionType?: string,
  ) => void;
  providerFavicons?: Record<string, string>;
}

const RecentConversations: React.FC<RecentConversationsProps> = ({
  conversations,
  isLoading,
  onLoadConversation,
  providerFavicons,
}) => {
  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const vscodeApi = (window as any).vscodeApi;
    if (vscodeApi) {
      vscodeApi.postMessage({ command: 'deleteConversation', conversationId: id });
    }
  };

  return (
    <div className="bg-card-background rounded-lg p-3.5 box-border">
      <div className="flex justify-between items-center mb-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-text-primary opacity-80">
          Recent Activities
        </span>
      </div>

      <div className="flex flex-col gap-0.5">
        {isLoading ? (
          <div className="flex items-center gap-2 py-2.5 text-text-secondary opacity-60">
            <Loader2 size={12} className="animate-spin" />
            <span className="text-[11px]">Loading history...</span>
          </div>
        ) : conversations.length > 0 ? (
          conversations.slice(0, 10).map((item) => (
            <HistoryCard
              key={item.id}
              item={item}
              onClick={() => {
                onLoadConversation?.(item.id, item.tabId, item.folderPath, item.connectionType);
              }}
              onDelete={handleDelete}
              providerFavicons={providerFavicons}
            />
          ))
        ) : (
          <div className="py-2.5 text-[11px] italic text-text-secondary opacity-60">
            No recent chats
          </div>
        )}
      </div>
    </div>
  );
};

export default React.memo(RecentConversations);

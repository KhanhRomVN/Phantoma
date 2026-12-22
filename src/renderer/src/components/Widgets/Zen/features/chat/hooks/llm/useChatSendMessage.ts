import { useCallback, type MutableRefObject } from 'react';
import { useQueuedMessageStore } from '../../stores/queued_message.store';

interface UseChatSendMessageOptions {
  sendMessage: (
    content: string,
    files?: any[],
    model?: any,
    account?: any,
    skipFirstRequestLogic?: boolean,
    actionIds?: string[],
    uiHidden?: boolean,
    parentMessageId?: string,
  ) => Promise<void>;
  currentConversationId: string | null;
  isStoppedRef: MutableRefObject<boolean>;
  revertParentMessageIdRef: MutableRefObject<string | null>;
  setIsRestored: (value: boolean) => void;
}

export const useChatSendMessage = ({
  sendMessage,
  currentConversationId,
  isStoppedRef,
  revertParentMessageIdRef,
  setIsRestored,
}: UseChatSendMessageOptions) => {
  const wrappedSendMessage = useCallback(
    async (
      content: string,
      files?: any[],
      model?: any,
      account?: any,
      skipFirstRequestLogic?: boolean,
      actionIds?: string[],
      uiHidden?: boolean,
    ) => {
      if (!skipFirstRequestLogic) {
        isStoppedRef.current = false;
      }
      setIsRestored(false);
      const parentMsgId = revertParentMessageIdRef.current || undefined;
      revertParentMessageIdRef.current = null;
      if (parentMsgId && currentConversationId) {
        sessionStorage.removeItem(`zen-revert-parent:${currentConversationId}`);
      }
      const queued = useQueuedMessageStore.getState().take(currentConversationId ?? '');
      if (queued) {
        const isToolResult =
          skipFirstRequestLogic || /^(Output:|\[.+?\] Result:)/.test(content.trim());
        content = isToolResult
          ? `${content}\n\n## User Message\n<user-message>\n${queued.text}\n</user-message>`
          : `${content}\n${queued.text}`;
      }
      return sendMessage(
        content,
        files,
        model,
        account,
        skipFirstRequestLogic,
        actionIds,
        uiHidden,
        parentMsgId,
      );
    },
    [sendMessage, currentConversationId],
  );

  return wrappedSendMessage;
};

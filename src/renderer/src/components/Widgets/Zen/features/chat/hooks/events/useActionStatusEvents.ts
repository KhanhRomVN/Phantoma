/**
 * ------------------------------------------------------------------
 * useActionStatusEvents
 * ------------------------------------------------------------------
 * Hook handling external messages related to action click/reject.
 * Listens to VSCode messages and updates state accordingly.
 *
 * Main features:
 * - Handle markActionClicked → update clickedActions
 * - Handle markActionRejected → update rejectedActions
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useEffect } from 'react';

// ── Types ──
import { Message } from '../../types/message.types';
import { ChatSession } from '../../types/chat.types';

// ── Services ──
import { saveConversation } from '../../services/conversation_persistence.service';

// ─── Types ──────────────────────────────────────────────────────────────
interface UseActionStatusEventsProps {
  selectedTab: ChatSession | null;
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  currentConversationIdRef: React.MutableRefObject<string>;
  providerConversationIdRef: React.MutableRefObject<string>;
}

export const useActionStatusEvents = ({
  selectedTab,
  setMessages,
  currentConversationIdRef,
  providerConversationIdRef,
}: UseActionStatusEventsProps) => {
  useEffect(() => {
    let handlerCallCount = 0;

    const handleMessage = (event: MessageEvent) => {
      handlerCallCount++;
      const { command, actionId } = event.data;

      if ((command === 'markActionClicked' || command === 'markActionFailed') && actionId) {
        const messageId = actionId.split('-action-')[0];
        if (messageId) {
          setMessages((prev) => {
            const updated = prev.map((m) => {
              if (m.id === messageId) {
                const currentClicked = m.clickedActions || [];
                if (!currentClicked.includes(actionId)) {
                  return {
                    ...m,
                    clickedActions: [...currentClicked, actionId],
                  };
                }
              }
              return m;
            });

            // Persist the changes
            const sessionId = selectedTab?.sessionId || -1;
            const folderPath = selectedTab?.folderPath || null;
            saveConversation(
              sessionId,
              folderPath,
              updated,
              currentConversationIdRef.current,
              true,
              providerConversationIdRef.current,
            );

            return updated;
          });
        }
      }

      if (command === 'markActionRejected' && actionId) {
        const messageId = actionId.split('-action-')[0];
        if (messageId) {
          setMessages((prev) => {
            const updated = prev.map((m) => {
              if (m.id === messageId) {
                const currentRejected = m.rejectedActions || [];
                if (!currentRejected.includes(actionId)) {
                  return {
                    ...m,
                    rejectedActions: [...currentRejected, actionId],
                  };
                }
              }
              return m;
            });

            const sessionId = selectedTab?.sessionId || -1;
            const folderPath = selectedTab?.folderPath || null;
            saveConversation(
              sessionId,
              folderPath,
              updated,
              currentConversationIdRef.current,
              true,
              providerConversationIdRef.current,
            );

            return updated;
          });
        }
      }
    };

    window.addEventListener('message', handleMessage);

    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [selectedTab, setMessages, currentConversationIdRef, providerConversationIdRef]);
};

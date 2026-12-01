/**
 * ------------------------------------------------------------------
 * useConversationCache
 * ------------------------------------------------------------------
 * Hook quản lý cập nhật cache hội thoại.
 * Tối ưu hóa để giảm re-render không cần thiết và thao tác cache.
 *
 * Main features:
 * - Debounce cache updates khi streaming
 * - Memoize messages signature để tránh re-render
 * - Skip cache update khi đang streaming
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useEffect, useRef, useMemo, useState } from 'react';

// ── Types ──
import { Message } from '../../types/message.types';

// ── Services ──
import { ConversationCache } from '../../stores/conversation_cache.store';

// ─── Types ──────────────────────────────────────────────────────────────
interface UseConversationCacheProps {
  currentConversationId: string | null;
  messages: Message[];
  isStreaming: boolean;
  currentModel: any;
  currentAccount: any;
  toolOutputs: any;
  conversationFileStats: {
    totalFiles: number;
    totalAdditions: number;
    totalDeletions: number;
  };
}

// Debounce utility for cache updates during streaming
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

/**
 * Hook quản lý cập nhật cache hội thoại
 * Tối ưu hóa để giảm re-render không cần thiết và thao tác cache
 */
export const useConversationCache = ({
  currentConversationId,
  messages,
  isStreaming,
  currentModel,
  currentAccount,
  toolOutputs,
  conversationFileStats,
}: UseConversationCacheProps) => {
  const renderCountRef = useRef(0);
  const effectRunCountRef = useRef(0);
  const cacheUpdateCountRef = useRef(0);

  renderCountRef.current += 1;

  const messagesSignature = useMemo(() => {
    if (messages.length === 0) return 'empty';
    const lastMessage = messages[messages.length - 1];
    const signature = `${messages.length}-${lastMessage.id || 'unknown'}-${
      lastMessage.content?.length || 0
    }`;
    return signature;
  }, [messages]);

  const hasToolOutputs = useMemo(() => {
    const result = Object.keys(toolOutputs).length > 0;
    return result;
  }, [toolOutputs]);

  const hasFileStats = useMemo(() => {
    const result = conversationFileStats.totalFiles > 0;
    return result;
  }, [conversationFileStats.totalFiles]);

  // Track previous values
  const prevCacheDataRef = useRef<{
    messagesSignature: string;
    conversationId: string | null;
    isStreaming: boolean;
  }>({ messagesSignature: '', conversationId: null, isStreaming: false });

  // Debounce cache updates when streaming to reduce spam
  const debouncedIsStreaming = useDebounce(isStreaming, 100);

  useEffect(() => {
    effectRunCountRef.current += 1;

    // Skip if streaming or no conversation
    if (!currentConversationId || messages.length === 0) {
      return;
    }

    // OPTIMIZATION: Skip during streaming, only update when streaming stops
    if (isStreaming || debouncedIsStreaming) {
      return;
    }

    // Update cache
    const existing = ConversationCache.get(currentConversationId);

    ConversationCache.set(currentConversationId, {
      messages,
      conversationId: currentConversationId,
      providerConversationId: existing?.providerConversationId,
      currentModel: currentModel || existing?.currentModel,
      currentAccount: currentAccount || existing?.currentAccount,
      toolOutputs: hasToolOutputs ? toolOutputs : existing?.toolOutputs,
      conversationFileStats: hasFileStats ? conversationFileStats : existing?.conversationFileStats,
    });

    cacheUpdateCountRef.current += 1;

    // Update ref to track this update
    prevCacheDataRef.current = {
      messagesSignature,
      conversationId: currentConversationId,
      isStreaming,
    };
  }, [
    messagesSignature, // Use memoized signature instead of messages array
    currentConversationId,
    isStreaming,
    debouncedIsStreaming,
    hasToolOutputs,
    hasFileStats,
    currentModel,
    currentAccount,
    toolOutputs,
    conversationFileStats,
  ]);
};

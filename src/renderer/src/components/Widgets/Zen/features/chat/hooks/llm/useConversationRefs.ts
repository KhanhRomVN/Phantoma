/**
 * ------------------------------------------------------------------
 * useConversationRefs
 * ------------------------------------------------------------------
 * Centralized useRef management for ChatLLM.
 *
 * Main features:
 * - messagesRef               : Ref for messages list
 * - currentConversationIdRef  : Ref for current conversation ID
 * - providerConversationIdRef  : Ref cho backend conversation ID
 * - abortControllerRef        : Ref cho AbortController
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useRef } from 'react';

// ── Types ──
import { Message } from '../../types/message.types';

// ─── Hook ───────────────────────────────────────────────────────────────
export const useConversationRefs = () => {
  const messagesRef = useRef<Message[]>([]);
  const currentConversationIdRef = useRef<string>('');
  const providerConversationIdRef = useRef<string>('');
  const lastUsedModelRef = useRef<any>(null);
  const lastUsedAccountRef = useRef<any>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const qwenParentIdRef = useRef<string | undefined>(undefined);
  const userRequestCountRef = useRef<number>(0);
  const renderCountRef = useRef(0);
  const prevDepsRef = useRef<any>({});

  return {
    messagesRef,
    currentConversationIdRef,
    providerConversationIdRef,
    lastUsedModelRef,
    lastUsedAccountRef,
    abortControllerRef,
    qwenParentIdRef,
    userRequestCountRef,
    renderCountRef,
    prevDepsRef,
  };
};

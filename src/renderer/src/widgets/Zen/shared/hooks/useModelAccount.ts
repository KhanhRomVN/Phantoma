/**
 * ------------------------------------------------------------------
 * useModelAccount
 * ------------------------------------------------------------------
 * Hook tập trung cho state model + account selection, persist qua
 * localStorage theo workspace.
 *
 * Main features:
 * - getKey() : Tạo cache key scoped theo folderPath
 * - Persist model/account selection theo workspace
 * ------------------------------------------------------------------
 */

import { useState, useEffect, useRef } from 'react';
import { useWorkflowAgentSync } from '@renderer/widgets/Zen/features/chat/hooks/workflow/useWorkflowAgentSync';

function getKey(base: string, folderPath: string | null | undefined): string {
  return `${base}:${folderPath || 'global'}`;
}

interface UseModelAccountOptions {
  /** Initial model value (e.g. from initialMessageData) — takes priority over cache */
  initialModel?: any;
  /** Initial account value (e.g. from initialMessageData) — takes priority over cache */
  initialAccount?: any;
  /** Do not read or write the workspace cache (sub-agents). */
  disableCache?: boolean;
}

interface UseModelAccountReturn {
  currentModel: any;
  setCurrentModel: (model: any) => void;
  currentAccount: any;
  setCurrentAccount: (account: any) => void;
}

/**
 * Centralized hook for model+account selection state with localStorage persistence.
 * Keys are workspace-scoped via folderPath to keep selections independent per workspace.
 *
 * Usage:
 *   const { currentModel, setCurrentModel, currentAccount, setCurrentAccount }
 *     = useModelAccount(folderPath, { initialModel, initialAccount });
 */
export function useModelAccount(
  folderPath: string | null | undefined,
  options: UseModelAccountOptions = {},
): UseModelAccountReturn {
  const { initialModel, initialAccount, disableCache } = options;
  const sync = useWorkflowAgentSync();
  const isSynced = !!sync;

  // Keep a ref to the latest initial values so the initializer can access them
  // without needing them in the dependency array (they only matter on first mount).
  const initialRef = useRef({ initialModel, initialAccount });
  initialRef.current = { initialModel, initialAccount };

  const [currentModel, setCurrentModel] = useState<any>(() => {
    if (initialRef.current.initialModel) return initialRef.current.initialModel;
    if (disableCache) return null;
    try {
      const key = getKey('zen_last_model', folderPath);
      const saved = localStorage.getItem(key);
      if (saved) return JSON.parse(saved);
    } catch {
      console.warn('[useModelAccount] Failed to parse saved model');
    }
    return null;
  });

  const [currentAccount, setCurrentAccount] = useState<any>(() => {
    if (initialRef.current.initialAccount) return initialRef.current.initialAccount;
    if (disableCache) return null;
    try {
      const key = getKey('zen_last_account', folderPath);
      const saved = localStorage.getItem(key);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed;
      }
    } catch {
      console.warn('[useModelAccount] Failed to parse saved account');
    }
    return null;
  });

  // Persist model changes (skipped when synced to a workflow agent)
  useEffect(() => {
    if (isSynced || disableCache || !currentModel || currentModel._restored) return;
    const key = getKey('zen_last_model', folderPath);
    localStorage.setItem(key, JSON.stringify(currentModel));
  }, [currentModel, folderPath, isSynced, disableCache]);

  // Persist account changes (skipped when synced to a workflow agent)
  useEffect(() => {
    if (isSynced || disableCache || !currentAccount || currentAccount._restored) return;
    const key = getKey('zen_last_account', folderPath);
    localStorage.setItem(key, JSON.stringify(currentAccount));
  }, [currentAccount, folderPath, isSynced, disableCache]);

  if (sync) {
    return {
      currentModel: sync.model,
      setCurrentModel: sync.setModel,
      currentAccount: sync.account,
      setCurrentAccount: sync.setAccount,
    };
  }

  return { currentModel, setCurrentModel, currentAccount, setCurrentAccount };
}

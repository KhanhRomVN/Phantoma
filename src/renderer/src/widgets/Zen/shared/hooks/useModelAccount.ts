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

import { useState, useEffect, useRef, useCallback } from 'react';
import { ORCHESTRATOR_AGENT } from '@renderer/widgets/Zen/features/chat/types/agent/agents.types';
import { useWorkflowAgentSync } from '@renderer/widgets/Zen/features/chat/hooks/workflow/useWorkflowAgentSync';

function getKey(base: string, folderPath: string | null | undefined): string {
  return `${base}:${folderPath || 'global'}`;
}

interface UseModelAccountOptions {
  initialModel?: any;
  initialAccount?: any;
  disableCache?: boolean;
}

interface UseModelAccountReturn {
  currentModel: any;
  setCurrentModel: (model: any) => void;
  currentAccount: any;
  setCurrentAccount: (account: any) => void;
}

export function useModelAccount(
  folderPath: string | null | undefined,
  options: UseModelAccountOptions = {},
): UseModelAccountReturn {
  const { initialModel, initialAccount, disableCache } = options;
  const sync = useWorkflowAgentSync();
  const isSynced = !!sync;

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

  const syncSetModel = sync?.setModel;
  const syncSetAccount = sync?.setAccount;

  const setModelBoth = useCallback(
    (model: any) => {
      setCurrentModel(model);
      syncSetModel?.(model);
    },
    [syncSetModel],
  );
  const setAccountBoth = useCallback(
    (account: any) => {
      setCurrentAccount(account);
      syncSetAccount?.(account);
    },
    [syncSetAccount],
  );

  // Orchestrator có thể được bật sau khi model/account đã nằm ở state cục bộ
  const needsSeed = sync?.agentId === ORCHESTRATOR_AGENT.id && (!sync.model || !sync.account?.id);
  useEffect(() => {
    if (!needsSeed || !currentModel || !currentAccount?.id) return;
    syncSetModel?.(currentModel);
    syncSetAccount?.(currentAccount);
  }, [needsSeed, currentModel, currentAccount, syncSetModel, syncSetAccount]);

  if (sync) {
    return {
      currentModel: sync.model,
      setCurrentModel: setModelBoth,
      currentAccount: sync.account,
      setCurrentAccount: setAccountBoth,
    };
  }

  return { currentModel, setCurrentModel, currentAccount, setCurrentAccount };
}

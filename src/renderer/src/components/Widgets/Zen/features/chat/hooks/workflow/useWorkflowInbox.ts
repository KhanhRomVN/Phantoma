import { useEffect, useRef, useState } from 'react';
import {
  wrapAgentMessage,
  type WorkflowAgentSync,
} from '../../../../context/WorkflowAgentContext';

const SEND_GUARD_MS = 5000;

interface UseWorkflowInboxOptions {
  workflowSync: WorkflowAgentSync | null;
  isProcessing: boolean;
  blocked: boolean;
  sendMessage: (content: string, files?: any[], model?: any, account?: any) => unknown;
  fallbackModel: any;
  fallbackAccount: any;
  onBeforeSend: () => void;
}

export const useWorkflowInbox = ({
  workflowSync,
  isProcessing,
  blocked,
  sendMessage,
  fallbackModel,
  fallbackAccount,
  onBeforeSend,
}: UseWorkflowInboxOptions) => {
  const item = workflowSync?.inbox?.[0];
  const sendingRef = useRef(false);
  const stampRef = useRef(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (isProcessing) sendingRef.current = false;
  }, [isProcessing]);

  useEffect(() => {
    if (!workflowSync || !item || isProcessing || blocked || sendingRef.current) return;
    onBeforeSend();
    sendingRef.current = true;
    const stamp = ++stampRef.current;
    workflowSync.shiftInbox?.();
    window.setTimeout(() => {
      if (!sendingRef.current || stamp !== stampRef.current) return;
      sendingRef.current = false;
      setTick((t) => t + 1);
    }, SEND_GUARD_MS);
    sendMessage(
      wrapAgentMessage(item.from, item.content),
      [],
      workflowSync.model ?? fallbackModel,
      workflowSync.account ?? fallbackAccount,
    );
  }, [workflowSync, item, isProcessing, blocked, sendMessage, fallbackModel, fallbackAccount, tick]);
};

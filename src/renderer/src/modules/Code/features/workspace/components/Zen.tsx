// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { memo, useEffect, useState } from 'react';

// ── Stores ──
import { useCodeStore } from '../../../shared/stores/code.store';

// ── Utils ──
import { AgentRootContext } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { AgentPanel } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { SettingsProvider } from '@renderer/modules/Code/shared/zen/zen-bridge';
import { useAgentFeature } from '@renderer/modules/Code/shared/zen/zen-bridge';

import { DRAG_CANCEL_EVENT } from '@renderer/utils/drag-cancel';
import {
  MENTION_DRAG_TYPE,
  readDraggedItems,
  ZEN_MENTION_DROP_EVENT,
} from '@renderer/modules/Code/shared/zen/zen-bridge';

// ─── Interfaces ──────────────────────────────────────────────────────────────
interface CodeAgentProps {
  initialConversationId?: string | null;
  onConversationChange?: (conversationId: string | null) => void;
  onTitleChange?: (title: string | null) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────
export const CodeAgent = memo(function CodeAgent({
  initialConversationId,
  onConversationChange,
  onTitleChange,
}: CodeAgentProps) {
  const currentProjectId = useCodeStore((s) => s.currentProjectId);
  const projectPath = useCodeStore(
    (s) => s.projects.find((p) => p.id === s.currentProjectId)?.path ?? null,
  );
  const projectName = useCodeStore(
    (s) => s.projects.find((p) => p.id === s.currentProjectId)?.name ?? null,
  );
  const explorerRoot = useCodeStore(
    (s) => s.projects.find((p) => p.id === s.currentProjectId)?.explorerRoot ?? null,
  );
  const [rootEl, setRootEl] = useState<HTMLElement | null>(null);
  const [isDropActive, setIsDropActive] = useState(false);

  useEffect(() => {
    if (!isDropActive) return;

    // ── Derived ──
    const reset = () => setIsDropActive(false);
    document.addEventListener('dragend', reset);
    document.addEventListener('drop', reset);
    document.addEventListener(DRAG_CANCEL_EVENT, reset);

    // ── Render ──
    return () => {
      document.removeEventListener('dragend', reset);
      document.removeEventListener('drop', reset);
      document.removeEventListener(DRAG_CANCEL_EVENT, reset);
    };
  }, [isDropActive]);
  const { activeFeature, setActiveFeature, setCodeState } = useAgentFeature();
  const desiredFeature = 'code';

  useEffect(() => {
    setCodeState({ currentProjectId, projectPath, projectName, explorerRoot });
  }, [currentProjectId, projectPath, projectName, explorerRoot, setCodeState]);

  useEffect(() => {
    if (activeFeature !== desiredFeature) setActiveFeature(desiredFeature);
  }, [activeFeature, desiredFeature, setActiveFeature]);

  return (
    <div
      ref={setRootEl}
      id="code-agent-root"
      data-zen-drop-root=""
      className="relative flex-1 h-full min-h-0 overflow-hidden"
      onDragEnter={(e) => {
        if (e.dataTransfer.types.includes(MENTION_DRAG_TYPE)) setIsDropActive(true);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(MENTION_DRAG_TYPE)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setIsDropActive(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDropActive(false);
      }}
      onDropCapture={() => setIsDropActive(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes(MENTION_DRAG_TYPE)) return;
        e.preventDefault();
        e.stopPropagation();
        const items = readDraggedItems(e.dataTransfer);
        if (items.length === 0) return;
        e.currentTarget
          .querySelector('[role="textbox"]')
          ?.dispatchEvent(new CustomEvent(ZEN_MENTION_DROP_EVENT, { detail: items }));
      }}
    >
      {isDropActive && (
        <div className="absolute inset-0 z-[60] pointer-events-none border-2 border-dashed border-primary bg-primary/10" />
      )}
      <AgentRootContext.Provider value={rootEl}>
        <SettingsProvider>
            <AgentPanel
              persistByHost
              initialConversationId={initialConversationId}
              onConversationChange={onConversationChange}
              onTitleChange={onTitleChange}
            />
        </SettingsProvider>
      </AgentRootContext.Provider>
    </div>
  );
});

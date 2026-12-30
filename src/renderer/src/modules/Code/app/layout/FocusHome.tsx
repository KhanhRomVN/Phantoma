import { useEffect, useState } from 'react';

import { useCodeStore } from '../../shared/stores/code.store';
import {
  AgentRootContext,
  ProjectProvider,
  SettingsProvider,
  setPendingHomeSend,
  ZenBrandHeader,
  ZenComposerSection,
  claimPendingPanel,
  useAgentFeature,
} from '../../shared/zen/zen-bridge';
import { CodeAgent } from '../../features/workspace/components/Zen';

export function FocusHome({ sessionId }: { sessionId: string | null; onStart: () => void }) {
  const [rootEl, setRootEl] = useState<HTMLElement | null>(null);
  const [chatSessionId, setChatSessionId] = useState<string | null>(null);
  const project = useCodeStore((s) => s.projects.find((p) => p.id === s.currentProjectId));
  const { setActiveFeature, setCodeState } = useAgentFeature();
  const imagesUri = (window as any).__zenImagesUri || '/images';

  // Đồng bộ trước khi gửi, để AgentPanel mount đúng project và nhận đúng tin nhắn đang chờ
  useEffect(() => {
    setActiveFeature('code');
    setCodeState({
      currentProjectId: project?.id ?? null,
      projectPath: project?.path ?? null,
      projectName: project?.name ?? null,
      explorerRoot: project?.explorerRoot ?? null,
    });
  }, [project?.id, project?.path, project?.name, project?.explorerRoot]);

  // Giới hạn: đổi session sẽ unmount chat; muốn giữ nhiều chat cùng lúc thì cần keep-alive theo session
  if (sessionId && chatSessionId === sessionId) {
    return (
      <div className="flex-1 min-h-0 flex flex-col bg-background">
        <CodeAgent />
      </div>
    );
  }

  return (
    <div
      ref={setRootEl}
      className="relative flex-1 flex flex-col items-center justify-center px-6 bg-background"
    >
      <div className="w-full max-w-3xl text-text-primary">
        <div style={{ zoom: 1.1 }}>
          <ZenBrandHeader imagesUri={imagesUri} horizontal />
        </div>
        <div className="h-6" />
        {sessionId ? (
          <AgentRootContext.Provider value={rootEl}>
            <SettingsProvider>
              <ProjectProvider>
                {/* zoom 1.13: 680px của ComposerSection khớp max-w-3xl (768px) */}
                <div style={{ zoom: 1.13 }}>
                  <ZenComposerSection
                    folderPath={project?.path ?? null}
                    onSendMessage={(...args) => {
                      setPendingHomeSend(sessionId, args);
                      claimPendingPanel(sessionId);
                      setChatSessionId(sessionId);
                    }}
                  />
                </div>
              </ProjectProvider>
            </SettingsProvider>
          </AgentRootContext.Provider>
        ) : (
          <div className="px-3 text-sm text-text-secondary">Select a session to start</div>
        )}
      </div>
    </div>
  );
}
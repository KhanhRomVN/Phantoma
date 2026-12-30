import { useState, useEffect, useCallback, useMemo } from 'react';
import { ReconController, ReconTarget } from './app/recon.controller';
import { useAgentFeature } from '../../widgets/Zen/context/FeatureContext';

// ── Components
import LeftPanel from './app/layout/LeftPanel';
import ContentPanel from './app/layout/ContentPanel';
import { ReconFsContext } from './features/report/components/ui/FileManager/file-manager.context';
import { buildFileSystem } from './features/report/components/ui/FileManager/file-manager.store';
import type { RawFsEntry } from './features/report/components/ui/FileManager/file-manager.store';
import { ReconSettingsProvider } from './features/settings';
import SettingsView from './app/layout/SettingsView';
import { ReconSplash } from './app/splash/recon-splash';

export interface ReconProps {
  activeAppId?: string;
}

export function Recon({}: ReconProps) {
  const { setReconState } = useAgentFeature();
  const [targets, setTargets] = useState<ReconTarget[]>([]);
  const [activeTargetId, setActiveTargetId] = useState<string | null>(null);
  const [targetFiles, setTargetFiles] = useState<Record<string, string>>({});
  const [targetFsEntries, setTargetFsEntries] = useState<RawFsEntry[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [splash, setSplash] = useState(true);
  const [loaded, setLoaded] = useState(false);

  // Initialize Controller Subscriptions
  useEffect(() => {
    const controller = ReconController.getInstance();

    const unsubTargets = controller.onTargetsUpdate((updatedTargets) => {
      setTargets(updatedTargets);
    });

    const unsubActive = controller.onActiveTargetUpdate((targetId) => {
      setActiveTargetId(targetId);
    });

    // Nạp danh sách target từ ~/.phantoma/recon/{targetId}
    void controller.loadTargets().finally(() => setLoaded(true));

    return () => {
      unsubTargets?.();
      unsubActive?.();
    };
  }, []);

  // Update Agent context
  useEffect(() => {
    setReconState({
      activeTargetId,
      targets,
    });
  }, [activeTargetId, targets, setReconState]);

  // Nạp file .recon + thư mục files/ của target đang chọn
  useEffect(() => {
    if (!activeTargetId) {
      setTargetFiles({});
      setTargetFsEntries([]);
      return;
    }
    let cancelled = false;
    const controller = ReconController.getInstance();
    void Promise.all([
      controller.readTargetFiles(activeTargetId),
      controller.readTargetFs(activeTargetId),
    ]).then(([filesResult, fsResult]) => {
      if (cancelled) return;
      if (filesResult.success) setTargetFiles(filesResult.data ?? {});
      if (fsResult.success) setTargetFsEntries(fsResult.data ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [activeTargetId]);

  const targetFs = useMemo(() => buildFileSystem(targetFsEntries), [targetFsEntries]);

  // Handle target selection
  const handleTargetSelect = useCallback((targetId: string) => {
    const controller = ReconController.getInstance();
    controller.setActiveTarget(targetId);
  }, []);

  

  // Handle close browser
  const handleCloseBrowser = useCallback(async (targetId: string) => {
    const controller = ReconController.getInstance();
    const result = await controller.closeBrowser(targetId);

    if (!result.success) {
      console.error('Failed to close browser:', result.error);
    }
  }, []);

  // Nút `+`: tạo card mới với template sẵn có, chọn luôn target vừa tạo
  const handleAddTarget = useCallback(async () => {
    const controller = ReconController.getInstance();
    const result = await controller.createTarget();
    if (!result.success || !result.data) {
      console.error('Failed to create target:', result.error);
      return;
    }
    controller.setActiveTarget(result.data.id);
  }, []);

  const activeTarget = targets.find((t) => t.id === activeTargetId) ?? null;

  return (
    <ReconSettingsProvider>
      <ReconFsContext.Provider value={targetFs}>
      <div className="relative flex h-full w-full overflow-hidden bg-background">
        {splash && <ReconSplash loaded={loaded} onDone={() => setSplash(false)} />}
        {/* Left Panel - Target List */}
        <LeftPanel
          targets={targets}
          activeTargetId={activeTargetId}
          onTargetSelect={handleTargetSelect}
          onCloseBrowser={handleCloseBrowser}
          onAddTargetClick={handleAddTarget}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />

        {/* Main Content Area */}
        <div className="flex-1 flex overflow-hidden bg-background relative">
          {isSettingsOpen ? (
            <SettingsView onClose={() => setIsSettingsOpen(false)} />
          ) : activeTarget ? (
            <ContentPanel
              key={activeTarget.id}
              files={targetFiles}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-text-secondary">
              <div className="text-center space-y-2">
                <p className="text-sm opacity-60">Chọn một target hoặc thêm mới để bắt đầu.</p>
              </div>
            </div>
          )}
        </div>
      </div>
      </ReconFsContext.Provider>
    </ReconSettingsProvider>
  );
}

export default Recon;
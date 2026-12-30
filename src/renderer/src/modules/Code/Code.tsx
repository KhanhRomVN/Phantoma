// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { ipcService } from '@renderer/services/ipc.service';
import { useEffect, useRef, useState } from 'react';

// ── Services ──

import './shared/services/unsaved.service';
import { UnsavedProvider } from './shared/providers/UnsavedProvider';
import { codeApi } from '@renderer/modules/Code/code.api';

// ── Stores ──
import { useCodeStore, type FileNode } from './shared/stores/code.store';
import { useCodeLayoutStore } from './shared/stores/code-layout.store';

// ── Components ──
import { ContentPanel } from './app/layout/ContentPanel';
import { FocusHome } from './app/layout/FocusHome';
import { ActivityPanel } from './app/layout/ActivityPanel';

import { FooterBar } from './app/layout/FooterBar';
import { CodeSplash } from './app/splash/code-splash';
import { ProjectPanel } from './features/projects';
import { QuickOpenModal } from './features/workspace';

// ─── Interfaces ─────────────────────────────────────────────────────────

// ─── Functions ──────────────────────────────────────────────────────────
type ServerTreeNode = Awaited<ReturnType<typeof codeApi.fs.tree>>[number];

function toFileNodes(nodes: ServerTreeNode[], parentPath: string): FileNode[] {
  const sep = parentPath.includes('\\') && !parentPath.includes('/') ? '\\' : '/';
  return nodes.map((node) => {
    const nodePath = parentPath.endsWith(sep)
      ? parentPath + node.name
      : parentPath + sep + node.name;
    const fileNode: FileNode = {
      id: `fs_${nodePath}`,
      name: node.name,
      type: node.type,
      path: nodePath,
    };
    if (node.type === 'folder') fileNode.children = toFileNodes(node.children ?? [], nodePath);
    return fileNode;
  });
}

/** Builds a FileNode tree from a single /fs/tree request. */
async function scanDirectory(dirPath: string): Promise<FileNode[]> {
  try {
    const tree = await codeApi.fs.tree(dirPath, 9, {
      exclude: ['node_modules'],
      excludeRoot: ['worktrees'],
      hidden: false,
    });
    return Array.isArray(tree) ? toFileNodes(tree, dirPath) : [];
  } catch {
    return [];
  }
}

// ─── Component ──────────────────────────────────────────────────────────
export function Code() {
  // ── Store ──
  const setProjectManagerOpen = useCodeStore((s) => s.setProjectManagerOpen);
  const setNewProjectOpen = useCodeStore((s) => s.setNewProjectOpen);
  const hydrateProjectFiles = useCodeStore((s) => s.hydrateProjectFiles);
  // ── State ──
  const [quickOpenOpen, setQuickOpenOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [splash, setSplash] = useState(true);
  // ── Refs ──
  const hydratedRef = useRef(false);

  // ── Effects ──

  // Scan project files on startup
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    const scans = useCodeStore.getState().projects.map((project) => {
      const scanRoot = project.explorerRoot ?? project.path;
      const shouldScan = !!scanRoot && project.files.length === 0;
      if (!shouldScan) return Promise.resolve();
      return scanDirectory(scanRoot)
        .then((files: FileNode[]) => {
          hydrateProjectFiles(project.id, files);
        })
        .catch((err: unknown) => {
          console.error(`[Code.hydrate] FAILED scanning project=${project.id}:`, err);
          console.error('[Code] Failed to scan directory:', err);
        });
    });
    Promise.all(scans).then(() => setLoaded(true));
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      // Ctrl+O: Open project
      if (e.ctrlKey && e.key === 'o') {
        e.preventDefault();
        setProjectManagerOpen(true);
        return;
      }
      // Ctrl+N: New project
      if (e.ctrlKey && e.key === 'n') {
        e.preventDefault();
        setNewProjectOpen(true);
        return;
      }
      // Ctrl+P: Quick Open file
      if (e.ctrlKey && e.key === 'p') {
        e.preventDefault();
        setQuickOpenOpen(true);
        return;
      }

      // Shortcuts that need active file
      const state = useCodeStore.getState();
      const project = state.projects.find((p) => p.id === state.currentProjectId);
      const activeFileId = project?.activeFileTabId;
      const fileNode = activeFileId ? project?.fileNodeMap[activeFileId] : null;

      // Ctrl+S: Save current file
      if (e.ctrlKey && !e.shiftKey && e.key === 's') {
        e.preventDefault();
        if (!activeFileId || !fileNode) return;
        try {
          const monaco = (window as any).monaco;
          if (monaco && fileNode.path) {
            const uri = monaco.Uri.parse('file://' + fileNode.path);
            const model = monaco.editor.getModel(uri);
            if (model) {
              const content = model.getValue();
              state.markFileAsUnsaved(activeFileId, content);
            }
          }
          await state.saveFile(activeFileId);
        } catch (err) {
          console.error('[Code] Ctrl+S save failed:', err);
        }
        return;
      }

      // Ctrl+Shift+S: Save as new file
      if (e.ctrlKey && e.shiftKey && e.key === 'S') {
        e.preventDefault();
        if (!activeFileId || !fileNode) return;
        try {
          const monaco = (window as any).monaco;
          let content = fileNode.content || '';
          if (monaco && fileNode.path) {
            const uri = monaco.Uri.parse('file://' + fileNode.path);
            const model = monaco.editor.getModel(uri);
            if (model) {
              content = model.getValue();
            }
          }
          const currentPath = fileNode.path || '';
          const dir = currentPath.includes('/')
            ? currentPath.substring(0, currentPath.lastIndexOf('/'))
            : '';
          const baseName = currentPath.includes('/')
            ? currentPath.substring(currentPath.lastIndexOf('/') + 1)
            : currentPath;
          const dotIdx = baseName.lastIndexOf('.');
          const stem = dotIdx > 0 ? baseName.substring(0, dotIdx) : baseName;
          const ext = dotIdx > 0 ? baseName.substring(dotIdx) : '';
          const defaultPath = dir ? dir + '/' + stem + '_copy' + ext : stem + '_copy' + ext;

          const result = await ipcService.dialog.showSave({ defaultPath });
          if (!result || result.canceled || !result.filePath) return;
          await codeApi.fs.writeFile(result.filePath, content, false, result.grantId);
        } catch (err) {
          console.error('[Code] Ctrl+Shift+S save-as failed:', err);
        }
        return;
      }

      // Ctrl+W: Close active tab
      if (e.ctrlKey && e.key === 'w') {
        e.preventDefault();
        if (activeFileId) {
          state.closeFile(activeFileId);
        }
        return;
      }

      // BottomPanel removed — keyboard shortcuts for toggle/terminal no longer needed
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setProjectManagerOpen, setNewProjectOpen]);

  const isGitView = useCodeStore(
    (s) => s.contentViewMode === 'git' || s.contentViewMode === 'pullrequests',
  );

  const isVsCode = useCodeLayoutStore((s) => s.layout === 'vscode');
  const isFocus = useCodeLayoutStore((s) => s.layout === 'zen');
  const activeSessionId = useCodeStore((s) => s.activeWorkspaceSessionId);
  const isMainView = useCodeStore(
    (s) => !['git', 'pullrequests', 'tasks', 'settings'].includes(s.contentViewMode),
  );
  const [startedIds, setStartedIds] = useState<(string | null)[]>([]);
  const hasProject = useCodeStore((s) => s.projects.some((p) => p.id === s.currentProjectId));
  const showFocusHome =
    isFocus && hasProject && isMainView && !(activeSessionId && startedIds.includes(activeSessionId));

  // ── Render ──
  return (
    <div className="flex flex-col h-full w-full bg-background relative">
      <div className="flex flex-1 min-h-0">
        {/* ProjectPanel stays mounted in VS Code layout: the header project switcher relies on its listeners and dialogs */}
        <div className={isVsCode ? 'hidden' : 'contents'}>
          <ProjectPanel />
        </div>
        <div className="flex-1 flex flex-col min-w-0 relative">
          {showFocusHome && (
            <FocusHome
              sessionId={activeSessionId}
              onStart={() => setStartedIds((prev) => [...prev, activeSessionId])}
            />
          )}
          <div className={showFocusHome ? 'hidden' : 'contents'}>
            <ContentPanel />
          </div>
        </div>
        {!isGitView && !isFocus && <ActivityPanel side={isVsCode ? 'left' : 'right'} />}
      </div>
      <FooterBar />
      <QuickOpenModal isOpen={quickOpenOpen} onClose={() => setQuickOpenOpen(false)} />
      <UnsavedProvider />
      {splash && <CodeSplash loaded={loaded} onDone={() => setSplash(false)} />}
    </div>
  );
}

export default Code;

// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──
import { ipcService } from '@renderer/services/ipc.service';
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';

// ── UI ──
import { toastService } from '@renderer/components/ui/Toast';

// ── Components ──
import { DuplicateRepoModal, type DuplicateRepoKind } from '../DuplicateRepoModal';
import { NewRepositoryForm } from './NewRepositoryForm';
import { ProjectDetailPanel } from './ProjectDetailPanel';
import { ConfirmProjectPanel } from './ConfirmProjectPanel';
import { OpenProjectView, type ProjectItem } from './OpenProjectView';

// ── Services ──
import { codeApi } from '@renderer/modules/Code/code.api';

// ── Stores ──
import { useCodeStore } from '../../../../../shared/stores/code.store';

// ── Utils ──
import {
  detectProjectStack,
  detectRemoteLogos,
  detectRemoteStack,
  type StackInfo,
} from '../../../utils/detect-stack.util';
import { GIT_URL_REGEX, deriveFolderName } from '../../../utils/open-project.util';

// ── Types ──
import {
  LogoCandidate,
  Mode,
  Selection,
  OpenProjectModalProps,
} from '../../../types/open-project.types';

// ─── Constants ───────────────────────────────────────────────────────────────
const DEFAULT_CLONE_DEST = '';

// ─── Component ───────────────────────────────────────────────────────────────
export function OpenProjectModal({ isOpen, onClose, onProjectAdded }: OpenProjectModalProps) {
  // ── Store ──
  const addProject = useCodeStore((s) => s.addProject);
  const setCurrentProject = useCodeStore((s) => s.setCurrentProject);
  const projects = useCodeStore((s) => s.projects);
  const removeProject = useCodeStore((s) => s.removeProject);
  const currentProjectId = useCodeStore((s) => s.currentProjectId);

  // ── State ──
  const [mode, setMode] = useState<Mode>('local');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [browsePath, setBrowsePath] = useState('');
  const [browsed, setBrowsed] = useState(false);
  const [selection, setSelection] = useState<Selection>(null);
  const [stackCache, setStackCache] = useState<Map<string, StackInfo>>(new Map());

  const [cloneUrl, setCloneUrl] = useState('');
  const [cloneFolderName, setCloneFolderName] = useState('');
  const [cloneDest, setCloneDest] = useState(DEFAULT_CLONE_DEST);
  const [folderNameEdited, setFolderNameEdited] = useState(false);

  // ── Refs ──
  const fetchingPathsRef = useRef<Set<string>>(new Set());
  const scanningLogoRef = useRef<Set<string>>(new Set());

  // ── Store ──
  const updateProject = useCodeStore((s) => s.updateProject);

  // ── State ──
  const [logoScan, setLogoScan] = useState<Record<string, LogoCandidate[]>>({});
  const [logoChoice, setLogoChoice] = useState<Record<string, string | null>>({});
  const [remoteStack, setRemoteStack] = useState<Record<string, StackInfo>>({});
  const [cloneBranch, setCloneBranch] = useState('');

  // ── Derived ──
  const remoteBranches = remoteStack[cloneUrl.trim()]?.branches ?? [];
  const effectiveBranch =
    cloneBranch || (remoteBranches.find((b) => b.isCurrent)?.name ?? remoteBranches[0]?.name ?? '');

  // ── State ──
  const [remoteLogos, setRemoteLogos] = useState<Record<string, LogoCandidate[]>>({});
  const [cloneLogo, setCloneLogo] = useState<string | null>(null);
  const [destEntries, setDestEntries] = useState<string[] | null>(null);

  // ── Effects ──
  useEffect(() => {
    const url = cloneUrl.trim();
    if (mode !== 'clone' || !GIT_URL_REGEX.test(url) || remoteLogos[url]) return;
    const timer = setTimeout(() => {
      detectRemoteLogos(url)
        .then((list) => setRemoteLogos((prev) => ({ ...prev, [url]: list })))
        .catch(() => setRemoteLogos((prev) => ({ ...prev, [url]: [] })));
    }, 500);
    return () => clearTimeout(timer);
  }, [mode, cloneUrl, remoteLogos]);

  useEffect(() => {
    const dir = cloneDest.trim();
    if (mode !== 'clone' || !dir) {
      setDestEntries(null);
      return;
    }
    let cancelled = false;
    codeApi.fs
      .listDir(dir)
      .then((res) => {
        if (!cancelled)
          setDestEntries(Array.isArray(res) ? res.map((f: any) => f.name || f) : null);
      })
      .catch(() => {
        if (!cancelled) setDestEntries(null);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, cloneDest]);

  // ── Derived ──
  const cloneLogoCandidates = remoteLogos[cloneUrl.trim()] ?? [];
  const effectiveCloneLogo = cloneLogoCandidates.some((c) => c.path === cloneLogo)
    ? cloneLogo
    : null;
  const finalCloneDest = `${cloneDest.trim().replace(/\/+$/, '')}/${cloneFolderName.trim()}`;
  const folderConflict: 'exists' | 'added' | null =
    cloneFolderName.trim() && destEntries?.includes(cloneFolderName.trim())
      ? 'exists'
      : cloneFolderName.trim() &&
          cloneDest.trim() &&
          projects.some((p) => p.path === finalCloneDest)
        ? 'added'
        : null;
  const suggestedFolderName = (() => {
    if (!folderConflict) return '';
    const base = cloneFolderName.trim();
    let i = 2;
    while (destEntries?.includes(`${base}-${i}`)) i++;
    return `${base}-${i}`;
  })();

  // ── Effects ──
  useEffect(() => {
    const url = cloneUrl.trim();
    if (mode !== 'clone' || !GIT_URL_REGEX.test(url) || remoteStack[url]) return;
    const timer = setTimeout(() => {
      detectRemoteStack(url)
        .then((info) => setRemoteStack((prev) => ({ ...prev, [url]: info })))
        .catch(() =>
          setRemoteStack((prev) => ({
            ...prev,
            [url]: { frameworks: [], languages: [], contributors: [], branches: [] },
          })),
        );
    }, 500);
    return () => clearTimeout(timer);
  }, [mode, cloneUrl, remoteStack]);

  useEffect(() => {
    if (!isOpen) return;
    setMode('local');
    setLoading(false);
    setError('');
    setBrowsePath('');
    setSelection(null);
    setCloneUrl('');
    setCloneFolderName('');
    setCloneDest(DEFAULT_CLONE_DEST);
    setFolderNameEdited(false);
    setLogoScan({});
    setLogoChoice({});
    setBrowsed(false);
  }, [isOpen]);

  // ── Derived ──
  const recentProjects = useMemo(() => {
    // ASSUMED: project đang hiển thị trên ProjectPanel (không hidden) thì ẩn khỏi danh sách recent
    const list = projects.filter((p) => !!(p as any).hidden && p.id !== currentProjectId);
    return [...list].reverse();
  }, [projects, currentProjectId]);

  // ASSUMED: project đã link vào project khác bị xóa khỏi store, nên gợi ý lại từ path của branch đã link
  const linkedRecent = useMemo(() => {
    const known = new Set(projects.map((p) => p.path));
    const out: { key: string; name: string; path: string }[] = [];
    for (const p of projects) {
      for (const b of p.branches ?? []) {
        if (!b.path || known.has(b.path) || out.some((o) => o.path === b.path)) continue;
        const name = b.path.split('/').pop() || b.name;
        out.push({ key: `${p.id}::${b.name}`, name, path: b.path });
      }
    }
    return out.reverse();
  }, [projects]);

  const [nameChoice, setNameChoice] = useState<Record<string, string>>({});

  // ASSUMED: folder dạng '<project>-<branch>' (dấu '/' trong branch thành '-') → tên mặc định bỏ hậu tố branch
  const defaultProjectName = useCallback(
    (path: string) => {
      const folder = path.split('/').pop() || 'Untitled';
      const branch = stackCache.get(path)?.branches.find((b) => b.isCurrent)?.name;
      if (!branch) return folder;
      const suffix = `-${branch.replace(/\//g, '-')}`.toLowerCase();
      return folder.toLowerCase().endsWith(suffix)
        ? folder.slice(0, -suffix.length) || folder
        : folder;
    },
    [stackCache],
  );

  const target = useMemo(() => {
    if (mode !== 'local' || !selection) return null;
    if (selection.type === 'folder' && browsePath) {
      return { name: nameChoice[browsePath] ?? defaultProjectName(browsePath), path: browsePath };
    }
    if (selection.type === 'project') {
      const proj = projects.find((p) => p.id === selection.id);
      if (proj) return { name: proj.name, path: proj.path };
    }
    return null;
  }, [mode, selection, browsePath, projects, nameChoice, defaultProjectName]);

  // ── Effects ──
  useEffect(() => {
    const paths = [target?.path, browsePath, ...recentProjects.map((p) => p.path)].filter(
      (p): p is string => !!p,
    );
    paths.forEach((path) => {
      if (stackCache.has(path) || fetchingPathsRef.current.has(path)) return;

      fetchingPathsRef.current.add(path);
      detectProjectStack(path)
        .then((info) => {
          setStackCache((prev) => new Map(prev).set(path, info));
        })
        .catch((err) => {
          console.error(`[OpenProjectModal] Detection failed for "${path}":`, err);
          setStackCache((prev) =>
            new Map(prev).set(path, {
              frameworks: [],
              languages: [],
              contributors: [],
              branches: [],
            }),
          );
        })
        .finally(() => {
          fetchingPathsRef.current.delete(path);
        });
    });
  }, [target?.path, browsePath, recentProjects, stackCache]);

  useEffect(() => {
    const p = target?.path;
    if (!p || logoScan[p] || scanningLogoRef.current.has(p)) return;
    scanningLogoRef.current.add(p);
    codeApi.fs
      .scanSquareImages(p)
      .then((res) => setLogoScan((prev) => ({ ...prev, [p]: Array.isArray(res) ? res : [] })))
      .catch(() => setLogoScan((prev) => ({ ...prev, [p]: [] })))
      .finally(() => scanningLogoRef.current.delete(p));
  }, [target?.path, logoScan]);

  // ── Derived ──
  const cloneUrlValid = GIT_URL_REGEX.test(cloneUrl.trim());
  const cloneFolderValid = cloneFolderName.trim().length > 0 && !/[\\/]/.test(cloneFolderName);
  const canSubmit =
    mode === 'clone'
      ? cloneUrlValid && cloneFolderValid && cloneDest.trim().length > 0 && !folderConflict
      : selection !== null && target !== null;

  // ── Handlers ──
  const handleCloneUrlChange = (value: string) => {
    setCloneUrl(value);
    setCloneBranch('');
    switchMode(value.trim() ? 'clone' : 'local');
    if (!folderNameEdited) setCloneFolderName(deriveFolderName(value));
  };

  const handleCloneFolderChange = (value: string) => {
    setCloneFolderName(value);
    setFolderNameEdited(true);
  };

  // ── Derived ──
  const pickDirectory = async (_title: string): Promise<string | null> => {
    try {
      const result = await ipcService.dialog.selectPaths({ kind: 'folder' });
      return result?.success && result.paths?.[0] ? result.paths[0] : null;
    } catch (err) {
      console.error('[OpenProjectModal] Browse failed:', err);
      toastService.show({
        variant: 'error',
        title: 'Browse folder failed',
        description: String((err as Error)?.message ?? err).split('\n')[0],
      });
      return null;
    }
  };

  // ── Handlers ──
  const handleBrowseFolder = async () => {
    const picked = await pickDirectory('Select Project Folder');
    if (picked) {
      setBrowsePath(picked);
      setSelection({ type: 'folder' });
      setBrowsed(true);
      setMode('local');
    }
  };

  const handleBrowseDest = async () => {
    const picked = await pickDirectory('Select Clone Destination');
    if (picked) setCloneDest(picked);
  };

  // ── State ──
  const [pendingDup, setPendingDup] = useState<{
    kind: DuplicateRepoKind;
    existingId: string;
    existingName: string;
    existingBranch: string;
    newBranch: string;
    defaultLinkName: string;
    repositoryUrl: string;
  } | null>(null);

  // ── Derived ──
  const repoNameFromUrl = (url: string) =>
    url
      .replace(/\/+$/, '')
      .replace(/\.git$/, '')
      .split(/[/:]/)
      .pop() || '';

  const findSameRepoProject = async (path: string, name: string) => {
    const self = await codeApi.git.repoIdentity(path);
    if (!self) return null;
    for (const p of projects) {
      if (p.path === path || p.name.toLowerCase() !== name.toLowerCase()) continue;
      const other = await codeApi.git.repoIdentity(p.path);
      if (!other) continue;
      const same =
        other.commonDir === self.commonDir ||
        (!!self.remoteUrl && other.remoteUrl === self.remoteUrl);
      if (same) return { project: p, self, other };
    }
    return null;
  };

  const addFolderProject = (
    path: string,
    linkName?: string,
    existingId?: string,
    repositoryUrl?: string,
  ) => {
    const name = nameChoice[path]?.trim() || defaultProjectName(path);
    const newId = addProject({
      name,
      path,
      color: '#4fa8e0',
      template: 'blank',
      logoPath: logoChoice[path] ?? null,
      repositoryUrl: repositoryUrl || null,
    });
    if (linkName && existingId) {
      updateProject(newId, { repoLinkName: linkName } as any);
      updateProject(existingId, { repoLinkName: linkName } as any);
    }
    onProjectAdded?.(newId);
  };

  // ── Handlers ──
  const handleDupConfirm = (linkName: string) => {
    if (!pendingDup || !browsePath) return;
    const isLink = pendingDup.kind === 'different-branch';
    addFolderProject(
      browsePath,
      isLink ? linkName : undefined,
      pendingDup.existingId,
      pendingDup.repositoryUrl,
    );
    setPendingDup(null);
    onClose();
  };

  // ── Callbacks ──
  const handleSubmit = useCallback(async () => {
    if (!canSubmit || loading) return;
    setLoading(true);
    setError('');
    try {
      if (mode === 'clone') {
        const url = cloneUrl.trim();
        const folderName = cloneFolderName.trim();
        const dest = `${cloneDest.trim().replace(/\/+$/, '')}/${folderName}`;
        await codeApi.git.clone(url, dest, effectiveBranch || undefined);

        const newId = addProject({
          name: folderName,
          path: dest,
          color: '#4fa8e0',
          template: 'blank',
          logoPath: effectiveCloneLogo ? `${dest}/${effectiveCloneLogo}` : null,
          repositoryUrl: url,
        });
        onProjectAdded?.(newId);
      } else if (selection?.type === 'folder' && browsePath) {
        // ASSUMED: chỉ xét trùng repo khi tên project (basename folder) trùng với project đã thêm
        const name = browsePath.split('/').pop() || 'Untitled';
        const dup = await findSameRepoProject(browsePath, name);
        if (dup) {
          setPendingDup({
            kind: dup.self.branch === dup.other.branch ? 'same-branch' : 'different-branch',
            existingId: dup.project.id,
            existingName: dup.project.name,
            existingBranch: dup.other.branch,
            newBranch: dup.self.branch,
            defaultLinkName: repoNameFromUrl(dup.self.remoteUrl) || dup.project.name,
            repositoryUrl: dup.self.remoteUrl || '',
          });
          return;
        }
        const identity = await codeApi.git.repoIdentity(browsePath);
        addFolderProject(browsePath, undefined, undefined, identity?.remoteUrl || '');
      } else if (selection?.type === 'project') {
        setCurrentProject(selection.id);
        onProjectAdded?.(selection.id);
      }
      onClose();
    } catch (err: any) {
      console.error('[OpenProjectModal] Submit failed:', err);
      setError(err?.message || String(err));
      toastService.show({
        variant: 'error',
        title: 'Open project failed',
        description: String(err?.message ?? err).split('\n')[0],
      });
    } finally {
      setLoading(false);
    }
  }, [
    canSubmit,
    loading,
    mode,
    cloneUrl,
    cloneFolderName,
    cloneDest,
    selection,
    browsePath,
    effectiveBranch,
    effectiveCloneLogo,
    logoChoice,
    projects,
    addProject,
    updateProject,
    setCurrentProject,
    onClose,
  ]);

  // ── Handlers ──
  const handleOpenProjectDirect = (id: string) => {
    setCurrentProject(id);
    onClose();
  };

  const handleRemoveProject = (id: string) => {
    removeProject(id);
    if (selection?.type === 'project' && selection.id === id) setSelection(null);
  };

  // ── Derived ──
  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
  };

  const logoCandidates = target ? (logoScan[target.path] ?? []) : [];
  const targetProject = target ? projects.find((p) => p.path === target.path) : undefined;
  const logoCurrent = target
    ? targetProject
      ? (targetProject.logoPath ?? null)
      : (logoChoice[target.path] ?? null)
    : null;

  // ── Handlers ──
  const handleLogoPick = (filePath: string | null) => {
    if (!target) return;
    if (targetProject) updateProject(targetProject.id, { logoPath: filePath });
    else setLogoChoice((prev) => ({ ...prev, [target.path]: filePath }));
  };

  // ── Derived ──
  const getLogoPath = (path: string): string | null => {
    const proj = projects.find((p) => p.path === path);
    return proj ? (proj.logoPath ?? null) : (logoChoice[path] ?? null);
  };

  const folderItem = (key: string, group: string, name: string, path: string): ProjectItem => ({
    key,
    group,
    name,
    path,
    selected: selection?.type === 'folder' && browsePath === path,
    stack: stackCache.get(path),
    logoPath: getLogoPath(path),
    onSelect: () => {
      setBrowsePath(path);
      setSelection({ type: 'folder' });
    },
  });

  const items: ProjectItem[] = [
    ...(browsePath && !linkedRecent.some((l) => l.path === browsePath)
      ? [
          folderItem(
            'browse',
            'Selected folder',
            browsePath.split('/').pop() || 'Untitled',
            browsePath,
          ),
        ]
      : []),
    ...recentProjects.map((proj) => ({
      key: proj.id,
      group: 'Recent projects',
      name: proj.name,
      path: proj.path,
      selected: selection?.type === 'project' && selection.id === proj.id,
      stack: stackCache.get(proj.path),
      logoPath: getLogoPath(proj.path),
      onSelect: () => setSelection({ type: 'project', id: proj.id }),
      onOpen: () => handleOpenProjectDirect(proj.id),
      onRemove: () => handleRemoveProject(proj.id),
    })),
    ...linkedRecent.map((l) => folderItem(l.key, 'Linked folders', l.name, l.path)),
  ];

  const cloneReady = cloneUrlValid && !!cloneFolderName.trim();

  // ── Render ──
  return (
    <>
      <OpenProjectView
        isOpen={isOpen}
        blocked={!!pendingDup}
        mode={mode}
        items={items}
        confirming={browsed && mode === 'local'}
        cloneUrl={cloneUrl}
        error={error}
        loading={loading}
        canSubmit={canSubmit}
        onModeChange={switchMode}
        onBrowse={handleBrowseFolder}
        onSubmit={handleSubmit}
        onClose={onClose}
        cloneForm={
          <NewRepositoryForm
            url={cloneUrl}
            folderName={cloneFolderName}
            dest={cloneDest}
            onUrlChange={handleCloneUrlChange}
            onFolderNameChange={handleCloneFolderChange}
            onDestChange={setCloneDest}
            onBrowseDest={handleBrowseDest}
            folderConflict={folderConflict}
            suggestedName={suggestedFolderName}
          />
        }
        preview={
          mode === 'clone' ? (
            <ProjectDetailPanel
              target={cloneReady ? { name: cloneFolderName.trim(), path: cloneUrl.trim() } : null}
              stackInfo={remoteStack[cloneUrl.trim()]}
              selectedBranch={effectiveBranch}
              onBranchSelect={setCloneBranch}
              logoCandidates={cloneLogoCandidates}
              logoCurrent={effectiveCloneLogo}
              onLogoPick={setCloneLogo}
            />
          ) : browsed ? (
            <ConfirmProjectPanel
              target={target}
              stackInfo={target ? stackCache.get(target.path) : undefined}
              logoCandidates={logoCandidates}
              logoCurrent={logoCurrent}
              onLogoPick={handleLogoPick}
            />
          ) : (
            <ProjectDetailPanel
              target={target}
              stackInfo={target ? stackCache.get(target.path) : undefined}
              logoCandidates={logoCandidates}
              logoCurrent={logoCurrent}
              onLogoPick={handleLogoPick}
            />
          )
        }
      />
      <DuplicateRepoModal
        isOpen={!!pendingDup}
        onClose={() => setPendingDup(null)}
        onConfirm={handleDupConfirm}
        kind={pendingDup?.kind ?? 'different-branch'}
        existingName={pendingDup?.existingName ?? ''}
        existingBranch={pendingDup?.existingBranch ?? ''}
        newBranch={pendingDup?.newBranch ?? ''}
        defaultLinkName={pendingDup?.defaultLinkName ?? ''}
      />
    </>
  );
}

export default OpenProjectModal;

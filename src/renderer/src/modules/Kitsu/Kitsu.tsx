// ─── Imports ─────────────────────────────────────────────────────────────────
import { Tip } from './shared/components/overlays/Tip';
import type {
  KitsuApp,
  Project,
  Route,
  Page,
  Job,
  ModalState,
  StageKey,
  StageState,
  Chapter,
} from './shared/types/kitsu.types';
import { toastService } from '@renderer/components/ui/Toast';
import { ipcService } from '@renderer/services/ipc.service';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useActiveModule } from '@renderer/hooks/useActiveModule';
import { Workspace } from './features/workspace';
import { AddChapterModal, AddVolumeModal } from './features/projects';
import { JobsPop } from './features/workspace';
import { Library } from './features/projects';
import { STAGES, stageOf } from './features/workspace';
import { AddProjectModal, Cover, ProjectView } from './features/projects';
import { loadProjects } from './features/projects/infrastructure/project.loader';
import { PromptModal } from './features/translation-context';
import { SettingsModal } from './features/settings';
import { Icon } from './shared/components/icons/Icon';
import { fsAdapter } from './shared/infrastructure/filesystem/filesystem.service';
import { pad } from './shared/utils/format';
import { uid } from './shared/utils/ids';

import { BellMenu } from './app/shell/BellMenu';
import { ChapterSwitch } from './app/shell/ChapterSwitch';
import { CrumbMenu } from './app/shell/CrumbMenu';
import { ProjectSwitch } from './app/shell/ProjectSwitch';
import { KitsuSplash } from './app/splash/KitsuSplash';

export default function Kitsu() {
  useEffect(() => {
    loadProjects()
      .then(setDb)
      .catch((error) => {
        console.error('[Kitsu] load projects failed', error);
        toast(`Cannot load projects: ${error.message}`, 'bad');
      })
      .finally(() => setLoaded(true));
  }, []); // eslint-disable-line
  const { activeModule } = useActiveModule();
  const [loaded, setLoaded] = useState(false);
  const [splash, setSplash] = useState(true);
  const [slots, setSlots] = useState<(HTMLElement | null)[]>([]);
  useEffect(() => {
    setSlots(['header-nav-slot', 'header-actions-slot'].map((id) => document.getElementById(id)));
  }, []);
  const [navSlot, actionsSlot] = activeModule === 'kitsu' ? slots : [];

  const [db, setDb] = useState<Project[]>([]),
    [route, setRoute] = useState<Route>({ view: 'library' }),
    [pages, setPagesState] = useState<Record<string, Page[]>>({}),
    [jobs, setJobs] = useState<Job[]>([]);
  const [modal, setModal] = useState<ModalState | null>(null),
    [pop, setPop] = useState(false);
  const [settings, setSettings] = useState({
    filmW: 258,
    libView: 'table',
    root: 'D:/Manga',
    fonts: 'D:/Fonts/Comic',
    keep: 'two',
    stale: true,
    confirm: true,
    llm: 'Claude (API)',
    key: 'sk-••••••••••••',
    inpaint: 'Local GPU (LaMa)',
    py: 'C:/Python311/python.exe',
  });
  const attempts = useRef<Record<string, number>>({}),
    finished = useRef(new Set<string>());
  const commit = (...paths: string[]) => {
    paths.forEach((p) => fsAdapter.writeJSON(p, {}));
  };
  const toast = (m: string, k = '') => {
    toastService.show({
      title: m,
      variant: k === 'bad' ? 'error' : k === 'warn' ? 'warning' : 'info',
      duration: 3400,
    });
  };
  const setPages: KitsuApp['setPages'] = (cid, v) =>
    setPagesState((s) =>
      typeof v === 'function' ? (s[cid] ? { ...s, [cid]: v(s[cid]) } : s) : { ...s, [cid]: v },
    );
  const patchProject = (pid: string, fn: (p: Project) => Project) =>
    setDb((d) => d.map((p) => (p.id === pid ? fn(p) : p)));
  const patchChapter = (pid: string, cid: string, fn: (c: Chapter) => Chapter) =>
    patchProject(pid, (p) => ({
      ...p,
      chapters: p.chapters.map((c) => (c.id === cid ? fn(c) : c)),
    }));
  const patchStage = (pid: string, cid: string, k: StageKey, patch: Partial<StageState>) => {
    patchChapter(pid, cid, (c) => ({
      ...c,
      stages: { ...c.stages, [k]: { ...c.stages[k], ...patch } },
    }));
    const p = db.find((x) => x.id === pid),
      c = p?.chapters.find((x) => x.id === cid);
    p && c && commit(`${p.folder}/chapters/${c.folder}/chapter.json`);
  };
  const go = (r: Route) => setRoute(r);
  const scanSources = (proj: Project, done?: () => void) =>
    setTimeout(() => {
      const n =
          Math.max(
            0,
            ...proj.chapters.map((c) => c.no),
            ...(proj.inbox || []).map((i) => parseInt((i.name.match(/\d+/) || ['0'])[0], 10)),
          ) + 1,
        s = (proj.sources || []).find((x) => x.watch);
      if (s) {
        const item = {
          id: uid('i'),
          sid: s.id,
          name: `ch_${pad(n)}_RAW`,
          files: 16 + Math.floor(Math.random() * 10),
          size: '38 MB',
          at: 'just now',
          status: 'new',
        };
        patchProject(proj.id, (p) => ({
          ...p,
          inbox: [item, ...(p.inbox || [])],
          sources: (p.sources || []).map((x) => (x.watch ? { ...x, last: 'just now' } : x)),
        }));
        commit(`${proj.folder}/sources.json`);
        toast(`New raw found for ${proj.name}: ${item.name}`, 'warn');
      } else toast('No watched folders to scan', 'warn');
      done && done();
    }, 900);
  const scanAll = () => {
    toast('Scanning all watched folders…');
    db.filter((p) => (p.sources || []).some((s) => s.watch)).forEach((p, i) =>
      setTimeout(() => scanSources(p), i * 400),
    );
  };
  const openFolder = async (path: string) => {
    try {
      const failure = await ipcService.shell.openPath(path);
      if (failure) toast(`Cannot open ${path}: ${failure}`, 'bad');
    } catch (error) {
      console.error('[Kitsu] open folder failed', path, error);
      toast(`Cannot open ${path}`, 'bad');
    }
  };
  const renameFolder = async (proj: Project, to: string) => {
    const locked = proj.locked && !attempts.current[proj.id];
    if (locked) attempts.current[proj.id] = 1;
    await fsAdapter.renameFolder(proj.folder, to, { locked });
  };
  const run = (
    proj: Project,
    ch: Chapter,
    stage: StageKey,
    label: string,
    ms: number,
    after?: Job['after'],
  ) => {
    setJobs((j) => [
      {
        id: uid('j'),
        label,
        pid: proj.id,
        cid: ch.id,
        stage,
        pct: 0,
        state: 'running',
        ms,
        after,
        prev: ch.stages[stage],
      },
      ...j,
    ]);
    patchChapter(proj.id, ch.id, (c) => ({
      ...c,
      stages: { ...c.stages, [stage]: { s: 'wip', p: 0 } },
    }));
    setPop(true);
  };
  const cancelJob = (j: Job) => {
    setJobs((js) => js.map((x) => (x.id === j.id ? { ...x, state: 'cancelled' } : x)));
    finished.current.add(j.id);
    patchChapter(j.pid, j.cid, (c) => ({ ...c, stages: { ...c.stages, [j.stage]: j.prev } }));
  };
  useEffect(() => {
    const t = setInterval(
      () =>
        setJobs((js) =>
          js.some((j) => j.state === 'running')
            ? js.map((j) =>
                j.state === 'running'
                  ? { ...j, pct: Math.min(100, j.pct + (300 / j.ms) * 100) }
                  : j,
              )
            : js,
        ),
      300,
    );
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    jobs.forEach((j) => {
      if (j.state !== 'running' || j.pct < 100 || finished.current.has(j.id)) return;
      finished.current.add(j.id);
      setJobs((js) => js.map((x) => (x.id === j.id ? { ...x, state: 'done' } : x)));
      if (j.after) setPages(j.cid, j.after);
      const i = STAGES.findIndex((s) => s.k === j.stage);
      patchChapter(j.pid, j.cid, (c) => {
        const st = {
          ...c.stages,
          [j.stage]: j.stage === 'ocr' ? { s: 'wip', p: 0 } : { s: 'done', p: 100 },
        };
        if (settings.stale)
          STAGES.slice(i + 1).forEach((s) => {
            if (st[s.k].s === 'done') st[s.k] = { s: 'stale', p: 100 };
          });
        return { ...c, stages: st, ...(j.stage === 'ocr' ? { ocrRun: true } : {}) };
      });
      const p = db.find((x) => x.id === j.pid);
      p &&
        commit(
          `${p.folder}/chapters/${p.chapters.find((c) => c.id === j.cid)?.folder}/${stageOf(j.stage).dir}/${stageOf(j.stage).cfg}`,
        );
      toast(
        `${j.label} finished` +
          (settings.stale && i < STAGES.length - 1 ? ' — later stages may be stale' : ''),
      );
    });
  }, [jobs]); // eslint-disable-line
  const app: KitsuApp = {
    db,
    setDb,
    pages,
    setPages,
    go,
    toast,
    commit,
    patchProject,
    patchChapter,
    patchStage,
    run,
    setModal,
    jobs,
    setPop,
    cancelJob,
    renameFolder,
    settings,
    setSettings,
    openFolder,
    scanSources,
    scanAll,
  };
  const proj = db.find((p) => p.id === route.pid),
    ch = proj?.chapters.find((c) => c.id === route.cid),
    running = jobs.filter((j) => j.state === 'running').length;
  return (
    <div className="h-screen overflow-hidden bg-background text-sm leading-[1.45] text-text-primary">
      <div className="relative grid h-screen min-h-0 min-w-0 grid-rows-[1fr]">
      {splash && <KitsuSplash loaded={loaded} onDone={() => setSplash(false)} />}
        {navSlot &&
          createPortal(
            <nav
              className="flex min-w-0 items-center gap-1 whitespace-nowrap text-text-secondary"
              aria-label="Breadcrumb"
            >
              <button
                className={`flex min-w-0 max-w-[280px] items-center gap-2 whitespace-nowrap rounded-full border-0 px-[11px] py-1 text-[13.5px] hover:bg-card-hover ${route.view === 'library' ? 'bg-primary/10 font-semibold text-primary' : 'bg-transparent text-text-secondary'}`}
                onClick={() => go({ view: 'library' })}
              >
                <Icon n="grid" s={14} />
                Projects
              </button>
              {proj && (
                <>
                  <Icon n="chev" s={12} className="flex-none opacity-45" />
                  <CrumbMenu
                    trigger={
                      <button
                        className={`flex min-w-0 max-w-[280px] items-center gap-2 whitespace-nowrap rounded-full border-0 px-[11px] py-1 text-[13.5px] hover:bg-card-hover ${route.view === 'project' ? 'bg-primary/10 font-semibold text-primary' : 'bg-transparent text-text-secondary'}`}
                        onClick={() => go({ view: 'project', pid: proj.id, tab: 'chapters' })}
                      >
                        <span className="h-[21px] w-[15px] flex-none overflow-hidden rounded-[3px] shadow">
                          <Cover
                            p={proj}
                            cv={proj.covers.find((c) => c.primary) || proj.covers[0]}
                          />
                        </span>
                        <span className="truncate">{proj.name}</span>
                        <Icon n="caret" s={12} className="flex-none opacity-50" />
                      </button>
                    }
                  >
                    {(close) => <ProjectSwitch app={app} cur={proj.id} close={close} />}
                  </CrumbMenu>
                </>
              )}
              {ch && (
                <>
                  <Icon n="chev" s={12} className="flex-none opacity-45" />
                  <CrumbMenu
                    trigger={
                      <button className="flex min-w-0 max-w-[280px] items-center gap-2 whitespace-nowrap rounded-full border-0 px-[11px] py-1 text-[13.5px] hover:bg-card-hover bg-transparent font-semibold text-text-primary">
                        <span className="rounded-md bg-card-hover px-1.5 text-[11px] font-semibold text-text-secondary">
                          Vol. {ch.vol}
                        </span>
                        <span className="truncate">
                          Chapter {ch.no}
                          {ch.title ? ` · ${ch.title}` : ''}
                        </span>
                        <Icon n="caret" s={12} className="flex-none opacity-50" />
                      </button>
                    }
                  >
                    {(close) => (
                      <ChapterSwitch
                        app={app}
                        proj={proj!}
                        cur={ch.id}
                        stage={route.stage}
                        close={close}
                      />
                    )}
                  </CrumbMenu>
                </>
              )}
            </nav>,
            navSlot,
          )}
        {actionsSlot &&
          createPortal(
            <>
              <BellMenu app={app} />
              <Tip text="Jobs" side="bottom">
                <button
                  className={`relative grid h-8 w-8 place-items-center rounded-lg border-0 hover:bg-primary/10 hover:text-primary ${pop ? 'bg-primary/10 text-primary' : 'bg-transparent text-text-secondary'}`}
                  aria-label="Jobs"
                  onClick={() => setPop(!pop)}
                >
                  <Icon n="jobs" s={18} />
                  {running > 0 && (
                    <span className="absolute right-0 top-px rounded-[9px] bg-warn px-[5px] text-[10px] font-bold text-white">
                      {running}
                    </span>
                  )}
                </button>
              </Tip>
              <Tip text="Settings" side="bottom">
                <button
                  className="relative grid h-8 w-8 place-items-center rounded-lg border-0 hover:bg-primary/10 hover:text-primary bg-transparent text-text-secondary"
                  aria-label="Settings"
                  onClick={() => setModal({ t: 'settings' })}
                >
                  <Icon n="gear" s={18} />
                </button>
              </Tip>
            </>,
            actionsSlot,
          )}
        <main
          className={`min-h-0 min-w-0 ${route.view === 'chapter' ? 'overflow-hidden' : 'overflow-auto'}`}
        >
          {route.view === 'library' && <Library app={app} />}
          {route.view === 'project' && proj && (
            <ProjectView app={app} proj={proj} tab={route.tab} />
          )}
          {route.view === 'chapter' && proj && ch && (
            <Workspace
              app={app}
              proj={proj}
              ch={ch}
              stage={route.stage}
              pi={route.pi}
              key={ch.id}
            />
          )}
        </main>
        {pop && <JobsPop app={app} />}
      </div>
      {modal?.t === 'addProject' && <AddProjectModal app={app} onClose={() => setModal(null)} />}
      {modal?.t === 'addChapter' && (
        <AddChapterModal
          app={app}
          proj={db.find((p) => p.id === modal.pid)!}
          prefill={modal.prefill}
          vol={modal.vol}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.t === 'prompt' && <PromptModal app={app} m={modal} onClose={() => setModal(null)} />}
      {modal?.t === 'addVolume' && (
        <AddVolumeModal
          app={app}
          proj={db.find((p) => p.id === modal.pid)!}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.t === 'settings' && <SettingsModal app={app} onClose={() => setModal(null)} />}
    </div>
  );
}

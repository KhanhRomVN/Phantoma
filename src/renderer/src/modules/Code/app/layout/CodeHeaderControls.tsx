import { Check, ChevronDown, FolderOpen, GitBranch, Lock } from 'lucide-react';
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
} from '@renderer/components/ui/Dropdown';
import { cn } from '@renderer/utils/cn';
import { useCodeStore } from '../../shared/stores/code.store';
import {
  CODE_LAYOUTS,
  useCodeLayoutStore,
} from '../../shared/stores/code-layout.store';
import { LayoutIcon } from './layout-icons';

const TRIGGER =
  'flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border text-[11px] font-semibold text-text-secondary hover:text-text-primary hover:bg-card-hover cursor-pointer';

function ProjectSwitcher() {
  const projects = useCodeStore((s) => s.projects);
  const currentProjectId = useCodeStore((s) => s.currentProjectId);
  const setCurrentProject = useCodeStore((s) => s.setCurrentProject);
  const setProjectManagerOpen = useCodeStore((s) => s.setProjectManagerOpen);
  const current = projects.find((p) => p.id === currentProjectId);

  const open = (projectId: string, branchName?: string) => {
    if (!branchName) return setCurrentProject(projectId);
    window.dispatchEvent(
      new CustomEvent('phantoma:select-branch', { detail: { projectId, branchName } }),
    );
  };

  return (
    <Dropdown align="start" width={320}>
      <DropdownTrigger asChild>
        <button className={cn(TRIGGER, 'ml-2 max-w-[240px]')}>
          <span
            className="w-2 h-2 rounded-full shrink-0 bg-primary"
            style={{ background: (current as any)?.color }}
          />
          <span className="truncate">{current?.name ?? 'Chọn project'}</span>
          <ChevronDown className="w-3 h-3 shrink-0" />
        </button>
      </DropdownTrigger>
      <DropdownContent>
        {projects
          .filter((p) => !(p as any).hidden)
          .map((p) => {
            const branches = ((p as any).branches ?? []).filter((b: any) => b.visible);
            const active = p.id === currentProjectId;
            return (
              <DropdownItem
                key={p.id}
                className={cn('items-start', active && 'bg-primary/10')}
                onClick={() => open(p.id, branches[0]?.name)}
              >
                <div className="flex items-center gap-2 w-full min-w-0">
                  <span
                    className="w-6 h-6 shrink-0 rounded-md flex items-center justify-center text-[11px] font-bold text-white bg-primary"
                    style={{ background: (p as any).color }}
                  >
                    {p.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] text-text-primary truncate">{p.name}</div>
                    <div className="flex flex-wrap gap-1 mt-0.5">
                      {branches.map((b: any) => (
                        <span
                          key={b.name}
                          onClick={(e) => {
                            e.stopPropagation();
                            open(p.id, b.name);
                          }}
                          className="flex items-center gap-1 px-1.5 rounded bg-card-hover text-[10px] text-text-secondary hover:text-primary"
                        >
                          <GitBranch className="w-2.5 h-2.5" />
                          {b.name}
                        </span>
                      ))}
                    </div>
                  </div>
                  {active && <Check className="w-3.5 h-3.5 shrink-0 text-primary" />}
                </div>
              </DropdownItem>
            );
          })}
        <DropdownSeparator />
        <DropdownItem
          icon={<FolderOpen className="w-3.5 h-3.5" />}
          onClick={() => setProjectManagerOpen(true)}
        >
          Open project...
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}

const LAYOUT_TONES = {
  // ASSUMED: example.html mapping: default=Grid, vscode=IDE, zen=Focus, review=Board
  default: { item: 'hover:bg-emerald-400/10', icon: 'bg-emerald-400/20 text-emerald-400', check: 'text-emerald-400' },
  vscode: { item: 'hover:bg-[#60a5fa]/10', icon: 'bg-[#60a5fa]/20 text-[#60a5fa]', check: 'text-[#60a5fa]' },
  zen: { item: 'hover:bg-[#c084fc]/10', icon: 'bg-[#c084fc]/20 text-[#c084fc]', check: 'text-[#c084fc]' },
  review: { item: 'hover:bg-amber-400/10', icon: 'bg-amber-400/20 text-amber-400', check: 'text-amber-400' },
};

export function CodeHeaderControls() {
  const layout = useCodeLayoutStore((s) => s.layout);
  const setLayout = useCodeLayoutStore((s) => s.setLayout);

  return (
    <>
      {layout === 'vscode' && <ProjectSwitcher />}
      <Dropdown align="start" width={300}>
        <DropdownTrigger asChild>
          <button
            title="Change layout"
            className="ml-2 flex h-6 items-center whitespace-nowrap rounded-md px-2.5 text-[11px] font-semibold text-primary outline-dashed outline-1 outline-primary/60 hover:bg-primary/10 hover:outline-primary transition-colors cursor-pointer"
          >
            {CODE_LAYOUTS.find((l) => l.id === layout)?.label}
          </button>
        </DropdownTrigger>
        <DropdownContent>
          <div className="flex flex-col p-1.5">
            {CODE_LAYOUTS.map((l) => {
              const tone = LAYOUT_TONES[l.id];
              return (
                <DropdownItem
                  key={l.id}
                  noPadding
                  disabled={!l.enabled}
                  onClick={() => setLayout(l.id)}
                  className={cn('rounded-lg p-2 transition-colors', tone.item)}
                >
                  <div className="flex w-full items-center gap-3">
                    <div
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px]',
                        tone.icon,
                      )}
                    >
                      <LayoutIcon id={l.id} className="h-[18px] w-[18px]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-text-primary">{l.label}</div>
                      <div className="text-xs text-text-secondary truncate" title={l.hint}>
                        {l.hint}
                      </div>
                    </div>
                    {l.id === layout && <Check className={cn('w-4 h-4 shrink-0', tone.check)} />}
                    {!l.enabled && <Lock className="w-3 h-3 shrink-0 text-text-secondary" />}
                  </div>
                </DropdownItem>
              );
            })}
          </div>
        </DropdownContent>
      </Dropdown>
    </>
  );
}
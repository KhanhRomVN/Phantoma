import { useEffect, type ReactNode } from 'react';
import { Check, GitBranch, ImageOff } from 'lucide-react';
import { cn } from '@renderer/utils/cn';
import { getFileIconPath } from '@renderer/utils/file-icon';
import { ProjectLogoImage } from '../../ProjectLogo';
import { OneLine } from './OneLine';
import { LANG_COLORS } from '../../../constants/open-project.constants';
import { timeAgo, formatRepoUrl } from '../../../utils/open-project.util';
import { type ProjectDetailPanelProps } from './ProjectDetailPanel';

const EXT: Record<string, string> = {
  typescript: 'ts',
  javascript: 'js',
  shell: 'sh',
  python: 'py',
  rust: 'rs',
  ruby: 'rb',
  csharp: 'cs',
  kotlin: 'kt',
  markdown: 'md',
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-3 text-[11px] text-text-secondary">
        {title}
        <span className="h-px flex-1 bg-border" />
      </h3>
      {children}
    </section>
  );
}

export function ConfirmProjectPanel({
  target,
  stackInfo,
  logoCandidates = [],
  logoCurrent = null,
  onLogoPick,
  action,
  onNameChange,
}: ProjectDetailPanelProps & { action?: ReactNode; onNameChange?: (name: string) => void }) {
  const firstLogo = logoCandidates[0]?.path;

  useEffect(() => {
    if (!logoCurrent && firstLogo) onLogoPick?.(firstLogo);
  }, [logoCurrent, firstLogo, onLogoPick]);

  if (!target) return null;

  const languages = stackInfo?.languages ?? [];
  const branches = [...(stackInfo?.branches ?? [])].sort(
    (a, b) => Number(!!b.isCurrent) - Number(!!a.isCurrent),
  );

  const people = stackInfo?.contributors ?? [];
  const frameworks = stackInfo?.frameworks ?? [];
  const color = (i: number) => LANG_COLORS[i % LANG_COLORS.length];
  const logo = logoCurrent ?? firstLogo;

  return (
    <div
      className="-m-5 grid text-left select-text"
      style={{ gridTemplateColumns: '300px minmax(0, 1fr)' }}
    >
      <aside
        className="flex flex-col items-center justify-center gap-5 border-r border-border px-5 py-7 text-center"
        style={{
          backgroundImage:
            'radial-gradient(rgb(var(--text-primary) / 0.16) 1px, transparent 1.5px), radial-gradient(rgb(var(--text-primary) / 0.16) 1px, transparent 1.5px)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 8px 8px',
        }}
      >
        <div
          className={cn(
            'grid place-items-center rounded-lg border border-border bg-background p-4',
            !stackInfo && 'animate-pulse',
          )}
          style={{ width: 128, height: 128, boxShadow: '6px 6px 0 rgba(0,0,0,.55)' }}
        >
          {logo ? (
            <ProjectLogoImage path={logo} side={128} className="h-full w-full object-contain" />
          ) : (
            <ImageOff aria-label="No logo" className="h-10 w-10 text-text-secondary" />
          )}
        </div>
        <div className="w-full">
          {onNameChange ? (
            <label className="block">
              <span className="text-[11px] text-text-secondary">Project name</span>
              <input
                type="text"
                value={target.name}
                onChange={(e) => onNameChange(e.target.value)}
                spellCheck={false}
                className="mt-1 w-full rounded border border-border bg-background px-2 py-1 text-center text-lg font-semibold text-text-primary outline-none focus:border-primary"
              />
            </label>
          ) : (
            <p className="break-words text-2xl font-semibold tracking-tight text-text-primary">
              {target.name}
            </p>
          )}
          {stackInfo?.repoUrl && (
            <p className="mt-1 break-all font-mono text-[11px] text-primary">
              {formatRepoUrl(stackInfo.repoUrl)}
            </p>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-col gap-5 px-6 py-6">
        {!stackInfo && <p className="animate-pulse text-xs text-text-secondary">Scanning…</p>}


        {branches.length > 0 && (
          <Section title={`Branches · ${branches.length}`}>
            <OneLine
              items={branches}
              render={(b) => (
                <li
                  title={timeAgo(b.lastCommitDate)}
                  className={cn(
                    'flex h-7 shrink-0 items-center gap-1.5 rounded border px-2.5 font-mono text-[11px]',
                    b.isCurrent
                      ? 'border-secondary/60 bg-secondary/15 text-secondary'
                      : 'border-border text-text-primary',
                  )}
                >
                  <GitBranch className="h-3 w-3" />
                  {b.name}
                </li>
              )}
              renderMore={(hidden) => (
                <li
                  title={hidden.map((b) => b.name).join(', ')}
                  className="flex h-7 shrink-0 items-center rounded border border-border px-2.5 font-mono text-[11px] text-text-secondary"
                >
                  + {hidden.length}
                </li>
              )}
            />
          </Section>
        )}

        {languages.length > 0 && (
          <Section title={['Languages', ...frameworks].join(' · ')}>
            <div className="flex flex-col gap-2">
              <div className="flex h-1.5 gap-px overflow-hidden rounded-full">
                {languages.map((l, i) => (
                  <span
                    key={l.id}
                    style={{ width: `${l.percentage}%`, background: color(i) }}
                  />
                ))}
              </div>
              <div>
                <OneLine
                  items={languages}
                  render={(l) => (
                    <li className="mr-2 flex shrink-0 items-center gap-1.5 text-[11px] text-text-primary">
                      <img
                        src={getFileIconPath(`x.${EXT[l.id] ?? l.id}`)}
                        alt=""
                        className="h-4 w-4"
                      />
                      {l.name}
                      <span className="font-mono text-text-secondary">{l.percentage}%</span>
                    </li>
                  )}
                  renderMore={(hidden) => (
                    <li
                      title={hidden.map((l) => `${l.name} ${l.percentage}%`).join(', ')}
                      className="flex shrink-0 items-center gap-1.5 text-[11px] text-text-primary"
                    >
                      <img src={getFileIconPath('other')} alt="" className="h-4 w-4" />
                      Other
                      <span className="font-mono text-text-secondary">
                        {Math.round(hidden.reduce((sum, l) => sum + l.percentage, 0) * 10) / 10}%
                      </span>
                    </li>
                  )}
                />
              </div>
            </div>
          </Section>
        )}

        {logoCandidates.length > 0 && (
          <Section title="Logo">
            <div className="flex flex-wrap gap-2">
              {logoCandidates.map((c) => (
                <button
                  key={c.path}
                  type="button"
                  title={c.name}
                  aria-label={'Use logo ' + c.name}
                  aria-pressed={logo === c.path}
                  onClick={() => onLogoPick?.(c.path)}
                  className={cn(
                    'relative h-11 w-11 rounded-md border p-2 transition-transform hover:-translate-y-0.5',
                    logo === c.path ? 'border-dashed border-primary bg-primary/10' : 'border-border',
                  )}
                >
                  <ProjectLogoImage path={c.path} side={64} className="h-full w-full object-contain" />
                  {logo === c.path && (
                    <Check className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-primary p-0.5 text-background" />
                  )}
                </button>
              ))}
            </div>
          </Section>
        )}

        {people.length > 0 && (
          <Section title={`Contributors · ${people.length}`}>
            <OneLine
              items={people}
              render={(p) => (
                <li className="flex h-7 shrink-0 items-center gap-2 overflow-hidden rounded border border-border pr-2.5 text-[11px] text-text-primary">
                  <span
                    className="relative grid h-full place-items-center bg-primary/20 uppercase text-primary"
                    style={{ aspectRatio: '1' }}
                  >
                    {p.username.slice(0, 1)}
                    {/* ASSUMED: tác giả git local không có avatarUrl, thử avatar GitHub theo username */}
                    <img
                      src={
                        p.avatarUrl ??
                        `https://github.com/${encodeURIComponent(p.username)}.png?size=56`
                      }
                      alt=""
                      onError={(e) => (e.currentTarget.style.display = 'none')}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </span>
                  {p.username}
                </li>
              )}
              renderMore={(hidden) => (
                <li
                  title={hidden.map((p) => p.username).join(', ')}
                  className="flex h-7 shrink-0 items-center rounded border border-border px-2.5 font-mono text-[11px] text-text-secondary"
                >
                  + {hidden.length}
                </li>
              )}
            />
          </Section>
        )}

        <div className="mt-auto flex justify-end pt-1">{action}</div>
      </div>
    </div>
  );
}
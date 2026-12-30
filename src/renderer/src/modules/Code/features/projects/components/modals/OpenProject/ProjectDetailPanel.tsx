// ─── Imports ─────────────────────────────────────────────────────────────────
// ── React ──

// ── Components ──
import { ProjectLogoImage } from '../../ProjectLogo';

// ── Utils ──
import { cn } from '@renderer/utils/cn';
import { type StackInfo } from '../../../utils/detect-stack.util';
import { LANG_COLORS } from '../../../constants/open-project.constants';
import { formatBytes, timeAgo, formatRepoUrl } from '../../../utils/open-project.util';

// ── Types ──
import { LogoCandidate } from '../../../types/open-project.types';

// ─── Interfaces ──────────────────────────────────────────────────────────────
export interface ProjectDetailPanelProps {
  target: { name: string; path: string } | null;
  stackInfo?: StackInfo;
  logoCandidates?: LogoCandidate[];
  logoCurrent?: string | null;
  onLogoPick?: (filePath: string | null) => void;
  selectedBranch?: string;
  onBranchSelect?: (name: string) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────
export function ProjectDetailPanel({
  target,
  stackInfo,
  logoCandidates = [],
  logoCurrent = null,
  onLogoPick,
  selectedBranch,
  onBranchSelect,
}: ProjectDetailPanelProps) {
  if (!target) return null;
  if (!stackInfo)
    return <p className="text-left text-xs text-text-secondary animate-pulse">Scanning…</p>;

  const facts = [
    stackInfo.repoUrl && formatRepoUrl(stackInfo.repoUrl),
    stackInfo.author,
    formatBytes(stackInfo.sizeBytes),
    ...(stackInfo.frameworks ?? []),
  ].filter(Boolean);
  const languages = stackInfo.languages ?? [];
  const branches = stackInfo.branches ?? [];

  return (
    <div className="space-y-3 text-left select-text">
      {facts.length > 0 && (
        <p className="text-[11px] text-text-secondary break-words">{facts.join('  ·  ')}</p>
      )}

      {languages.length > 0 && (
        <div>
          <div className="flex h-1.5 gap-px overflow-hidden rounded-full">
            {languages.map((l, i) => (
              <div
                key={l.id}
                style={{
                  width: `${l.percentage}%`,
                  backgroundColor: LANG_COLORS[i % LANG_COLORS.length],
                }}
              />
            ))}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-3 text-[11px] text-text-secondary">
            {languages.map((l, i) => (
              <span key={l.id}>
                <span style={{ color: LANG_COLORS[i % LANG_COLORS.length] }}>●</span> {l.name}{' '}
                {l.percentage}%
              </span>
            ))}
          </div>
        </div>
      )}

      {branches.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {branches.map((b) => (
            <button
              key={b.name}
              type="button"
              disabled={!onBranchSelect}
              onClick={() => onBranchSelect?.(b.name)}
              className={cn(
                'flex items-center gap-2 rounded-md border px-2.5 py-1 font-mono text-[11px]',
                (onBranchSelect ? selectedBranch === b.name : b.isCurrent)
                  ? 'border-secondary/60 text-secondary'
                  : 'border-border text-text-secondary',
              )}
            >
              {b.name}
              <span className="opacity-60">{timeAgo(b.lastCommitDate)}</span>
            </button>
          ))}
        </div>
      )}

      {logoCandidates.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-text-secondary">Logo</span>
          {logoCandidates.map((c) => (
            <button
              key={c.path}
              type="button"
              title={c.name}
              onClick={() => onLogoPick?.(logoCurrent === c.path ? null : c.path)}
              className={cn(
                'w-8 h-8 shrink-0 rounded-md border p-1',
                logoCurrent === c.path ? 'border-primary' : 'border-border',
              )}
            >
              {c.src ? (
                <img src={c.src} alt="" className="w-full h-full object-contain" />
              ) : (
                <ProjectLogoImage
                  path={c.path}
                  side={48}
                  className="w-full h-full object-contain"
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

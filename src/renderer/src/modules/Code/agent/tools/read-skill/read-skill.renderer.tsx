// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import React from 'react';

// ── Utils ──
import { $ } from '@renderer/utils/color';

// ── Constants ──
import { getToolLabel } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ── Components ──
import { ToolRow } from '@renderer/components/ToolCallItem';
import { Reveal } from '../shared/reveal';

// ─── Types ──────────────────────────────────────────────────────────────
import { BaseRendererProps } from '@renderer/modules/Code/shared/zen/zen-bridge';

// ─── Component ──────────────────────────────────────────────────────────
export const ReadSkillRenderer: React.FC<BaseRendererProps> = ({
  action,
  actionIndex,
  messageId,
  isActionClicked,
  isLastItemInList,
  toolOutputs,
  moduleId,
}) => {
  const [isCollapsed, setIsCollapsed] = React.useState(true);
  const actionId = `${messageId}-action-${actionIndex}`;
  const skillId = action.params?.skill_id || '';

  const isError = !!toolOutputs?.[actionId]?.isError;
  const output = toolOutputs?.[actionId]?.output || '';
  const hasResult = !!isActionClicked || !!toolOutputs?.[actionId];

  const body = React.useMemo(
    () => output.replace(/^\[read_skill[^\]]*\]\s*Result:\s*\n?/, ''),
    [output],
  );

  const tone = isError ? 'error' : hasResult ? 'success' : 'pending';
  const subText = isError
    ? 'Read skill failed'
    : hasResult
      ? `${body.split('\n').length} lines`
      : 'Pending approval';

  return (
    <div className={isLastItemInList ? 'pb-1' : 'pb-1 mb-0.5'}>
      <ToolRow
        toolIcon="skill"
        name={getToolLabel('read_skill', moduleId)}
        value={skillId}
        subText={subText}
        tone={tone}
        tooltip={skillId}
        onClick={hasResult ? () => setIsCollapsed((v) => !v) : undefined}
        trailing={
          hasResult ? (
            <span
              className={`codicon codicon-chevron-${isCollapsed ? 'right' : 'down'}`}
              style={{ fontSize: '10px', opacity: 0.5 }}
            />
          ) : undefined
        }
      >
        {hasResult && (
          <Reveal open={!isCollapsed}>
            <div
              className="font-mono text-[12px] whitespace-pre-wrap break-words overflow-y-auto"
              style={{
                padding: '10px 12px',
                maxHeight: '320px',
                color: isError ? $('--error') : $('--text-secondary'),
              }}
            >
              {body || '(no output)'}
            </div>
          </Reveal>
        )}
      </ToolRow>
    </div>
  );
};
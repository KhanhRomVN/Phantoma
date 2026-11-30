import React from 'react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@renderer/utils/cn';
import {
  parseAgentMessage,
  useWorkflowAgentSync,
} from '@renderer/components/Widgets/Zen/context/WorkflowAgentContext';
import { TagHeader } from './aimessagebox/TagHeader';
import { MarkdownRenderer } from './aimessagebox/renderers/MarkdownRenderer';

interface ReceivedAgentMessageBoxProps {
  message: { id: string; content: string };
}

const humanizeAgentId = (id: string): string =>
  id
    .split('_')
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(' ');

const ReceivedAgentMessageBox: React.FC<ReceivedAgentMessageBoxProps> = ({ message }) => {
  const parsed = parseAgentMessage(message.content);
  const sync = useWorkflowAgentSync();
  const [isCollapsed, setIsCollapsed] = React.useState(true);

  if (!parsed) return null;

  const fromId = parsed.from;
  const currentId = sync?.agentId ?? 'orchestrator';
  const sender = sync?.agents?.[fromId];
  const current = sync?.agents?.[currentId];

  const senderName = sender?.name ?? humanizeAgentId(fromId);
  const currentName = current?.name ?? humanizeAgentId(currentId);
  const modelLabel =
    sender?.providerId && sender?.modelId ? `${sender.providerId}/${sender.modelId}` : 'no model';
  const modelLine = [modelLabel, sender?.email].filter(Boolean).join(' ');

  return (
    <div className="flex flex-col gap-1.5 mb-2">
      <TagHeader
        title={
          <div className="flex items-center gap-1.5 text-xs text-text-primary">
            <span className="font-semibold opacity-80 shrink-0">RECEIVE MESSAGE</span>
            <span className="opacity-40 shrink-0">·</span>
            <span className="font-semibold shrink-0" style={{ color: sender?.color }}>
              {senderName}
            </span>
            <ArrowRight size={12} className="shrink-0 opacity-60" />
            <span className="font-semibold shrink-0" style={{ color: current?.color }}>
              {currentName}
            </span>
          </div>
        }
        statusColor="rgb(48, 209, 88)"
        onClick={() => setIsCollapsed((v) => !v)}
        compactPath
        pathIcon={
          <span className="flex items-center gap-1 mr-1.5 shrink-0 text-[10px]">
            {sender?.faviconUrl && (
              <img
                src={sender.faviconUrl}
                alt=""
                draggable={false}
                className="w-3 h-3 shrink-0 rounded-[2px] object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            )}
          </span>
        }
        path={modelLine}
        onPathClick={() => sync?.focusAgent?.(fromId)}
      />
      {!isCollapsed && (
        <div
          className={cn(
            'max-h-[360px] overflow-y-auto pl-3 pr-2.5 py-1.5 bg-card-background rounded-r-[4px] rounded-l-[1px]',
          )}
          style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(128,128,128,0.4) transparent' }}
        >
          <MarkdownRenderer content={parsed.body} />
        </div>
      )}
    </div>
  );
};

export default ReceivedAgentMessageBox;
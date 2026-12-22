import React from 'react';
import {
  useWorkflowAgentSync,
  wrapAgentMessage,
} from '@renderer/components/Widgets/Zen/context/WorkflowAgentContext';
import ReceivedAgentMessageBox from './ReceivedAgentMessageBox';

const QueuedMessages: React.FC = () => {
  const queue = useWorkflowAgentSync()?.inbox;
  if (!queue?.length) return null;

  return (
    <div className="flex flex-col gap-1 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-widest text-text-secondary">
        Queued messages {queue.length}
      </div>
      {queue.map((item, i) => (
        <ReceivedAgentMessageBox
          key={`${i}-${item.from}`}
          message={{ id: `queued-${i}`, content: wrapAgentMessage(item.from, item.content) }}
        />
      ))}
    </div>
  );
};

export default QueuedMessages;

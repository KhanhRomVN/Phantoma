import React, { useEffect, useState } from 'react';
import { getZenModules } from '../../chat/registries/module.registry';
import { getModuleActiveMcpToolNames } from '../../chat/mcp/mcp-tool-sets';

interface ActiveToolGroup {
  moduleId: string;
  scope: string;
  tools: string[];
}

const collectActiveTools = (): ActiveToolGroup[] =>
  getZenModules().flatMap((mod) => {
    const scope = mod.getConversationScope?.();
    if (!scope || !mod.mcpTools?.length) return [];
    const allowed = getModuleActiveMcpToolNames(mod);
    const tools = mod.mcpTools
      .map((t) => t.name)
      .filter((name) => allowed.includes(name));
    return [{ moduleId: mod.id, scope, tools }];
  });

const ToolBadgeProbe: React.FC = () => {
  // ASSUMED: getConversationScope/getModuleActiveMcpToolNames không reactive nên poll 1s để bám theo module/mode đang mở
  const [groups, setGroups] = useState<ActiveToolGroup[]>(collectActiveTools);

  useEffect(() => {
    const timer = setInterval(() => {
      const next = collectActiveTools();
      setGroups((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="dashboard-card flex flex-col gap-2 px-3 py-2.5 rounded-lg bg-card-background w-full">
      <span className="text-[10px] font-medium text-text-secondary uppercase tracking-wider">
        Tool khả dụng ({groups.length} module đang mở)
      </span>
      {groups.length === 0 && (
        <span className="text-xs text-text-secondary">Chưa có module nào đang mở</span>
      )}
      {groups.map(({ moduleId, scope, tools }) => (
        <div key={scope} className="flex flex-col gap-1">
          <span className="text-xs font-semibold" title={scope}>
            {moduleId} ({tools.length})
          </span>
          <div className="flex flex-wrap gap-1">
            {tools.map((name) => (
              <span
                key={name}
                title={name}
                className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-white/10"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export default React.memo(ToolBadgeProbe);
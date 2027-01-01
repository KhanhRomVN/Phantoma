/**
 * ------------------------------------------------------------------
 * Zen Bridge
 * ------------------------------------------------------------------
 * Điểm re-export duy nhất từ Widgets/Zen sang Code module: component,
 * context, registry, formatter, type và tiện ích. Code module chỉ import
 * Zen thông qua file này để tránh phụ thuộc trực tiếp vào đường dẫn nội bộ.
 *
 * Main exports:
 * - Components   : AgentPanel, AccountPanel, SkillPanel, ErrorBlock, MarkdownRenderer...
 * - Contexts     : AgentRootContext, SettingsProvider, MultiAgentContext...
 * - Registries   : getToolLabel
 * - Types        : ZenModule, ExecutorContext, TagDefinition, ToolAction và các checker/formatter type
 * - Utils        : extractParamValue, getNextUserMessage, getToolLabel
 * ------------------------------------------------------------------
 */

// ─── Exports ─────────────────────────────────────────────────────────────────
export { AgentPanel } from '@renderer/widgets/Zen';
export { default as AccountPanel } from '@renderer/widgets/Zen/features/account';
export { SkillPanel } from '@renderer/widgets/Zen/features/marketplace/components/SkillPanel';

export {
  AgentRootContext,
  useAgentRoot,
} from '@renderer/widgets/Zen/context/AgentRootContext';
export {
  SettingsProvider,
  useSettings,
} from '@renderer/widgets/Zen/context/SettingsContext';
export { useAgentFeature } from '@renderer/widgets/Zen/context/FeatureContext';
export { MultiAgentContext } from '@renderer/widgets/Zen/context/MultiAgentContext';
export { ProjectProvider } from '@renderer/widgets/Zen/context/ProjectContext';
export { default as ZenComposerSection } from '@renderer/widgets/Zen/features/home/components/ComposerSection';
export { default as ZenBrandHeader } from '@renderer/widgets/Zen/features/home/components/BrandHeader';
export { claimPendingPanel, setPendingHomeSend } from '@renderer/widgets/Zen/shared/pending-home-send';
export type { MultiAgentControl } from '@renderer/widgets/Zen/context/MultiAgentContext';


export { default as ErrorBlock } from '@renderer/widgets/Zen/features/chat/blocks/error/ErrorBlock';
export { MarkdownRenderer } from '@renderer/widgets/Zen/features/chat/blocks/markdown/markdown.renderer';
export { default as UserMessageBox } from '@renderer/widgets/Zen/features/chat/components/chatbody/messagebox/usermessagebox/UserMessageBox';
export { default as SelectModelAccountModal } from '@renderer/widgets/Zen/features/composer/components/ModelAccountPickerModal';
export { splitModelAndEffort } from '@renderer/widgets/Zen/features/composer/components/EffortDropdown';
export {
  accountsKey,
  cacheGet,
  cacheSet,
  providersKey,
} from '@renderer/widgets/Zen/features/composer/stores/provider-model-cache.store';
export {
  MENTION_DRAG_TYPE,
  readDraggedItems,
  ZEN_MENTION_DROP_EVENT,
} from '@renderer/widgets/Zen/features/composer/utils/mention-editor.utils';

export type {
  ZenModule,
  ZenModuleCapabilities,
} from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';
export type {
  ExecutorContext,
  ExecutorOptions,
} from '@renderer/widgets/Zen/features/chat/types/tool/executor.types';
export type { TagDefinition } from '@renderer/widgets/Zen/features/chat/types/tool/tag.types';
export type {
  BaseRendererProps,
  MergedRendererProps,
} from '@renderer/widgets/Zen/features/chat/types/tool/renderer.types';
export type { ToolAction } from '@renderer/widgets/Zen/features/chat/types/chat/response.types';

export { getToolLabel } from '@renderer/widgets/Zen/features/chat/registries/tag.registry';


export { extractParamValue } from '@renderer/widgets/Zen/features/chat/utils/tool_parser.util';
export { getNextUserMessage } from '@renderer/widgets/Zen/features/chat/utils/renderer.util';

export { electronWidgetBridge } from '@renderer/widgets/Zen/shared/platform/electron-widget-bridge.service';
import './code-bridge-handlers';
export { ZEN_INSERT_TEXT_EVENT } from '@renderer/widgets/Zen/features/composer/utils/mention-editor.utils';
export {
  TERMINAL_STATUS,
  TOOL_ACTION_TYPES,
} from '@renderer/widgets/Zen/shared/types/tool-constants';
export type { TerminalStatus } from '@renderer/widgets/Zen/shared/types/tool-constants';
export type { Message } from '@renderer/widgets/Zen/shared/types/message.types';
export type {
  DiffCalculator,
  FilePathExtractor,
  RawContentDiffExtractor,
  SingleLineReviewChecker,
  ToolMutationChecker,
} from '@renderer/widgets/Zen/features/chat/types/tool/tool-mutation';
export type {
  ToolCollapseChecker,
  ToolMarkdownFormatter,
  ToolOutputTransformer,
} from '@renderer/widgets/Zen/features/chat/types/tool/tool-behaviors';
export type {
  ActionDisplayFormatter,
  CompletedTooltipFormatter,
} from '@renderer/widgets/Zen/features/chat/types/tool/tool-display';
export type { ToolOutputFormatter } from '@renderer/widgets/Zen/features/chat/types/tool/tool-output';
export type { ToolStatusChecker } from '@renderer/widgets/Zen/features/chat/types/tool/tool-status';

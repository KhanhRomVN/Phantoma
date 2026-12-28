import type {
  CompletedTooltipFormatter,
  DiffCalculator,
  ToolOutputTransformer,
  ToolMarkdownFormatter,
  ToolOutputFormatter,
  ToolStatusChecker,
} from '@renderer/modules/Code/shared/zen/zen-bridge';

export interface CodeToolLogic {
  id: string;
  streaming?: boolean;
  mutationType?: 'create' | 'modify' | 'delete';
  filePath?: (action: { params: Record<string, any> }) => string | null;
  needsSingleLineReview?: (action: { params: Record<string, any> }) => boolean;
  diff?: DiffCalculator;
  completedTooltip?: (
    diffStats: Parameters<CompletedTooltipFormatter>[1],
    meta: Parameters<CompletedTooltipFormatter>[2],
  ) => string | null;
  transformOutput?: ToolOutputTransformer;
  formatAction?: (action: { params: Record<string, any> }, toolLabel: string) => string;
  formatMarkdown?: ToolMarkdownFormatter;
  checkStatus?: ToolStatusChecker;
  formatOutput?: ToolOutputFormatter;
}
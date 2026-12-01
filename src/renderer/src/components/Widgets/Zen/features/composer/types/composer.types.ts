import { FileMutationTool } from '../../chat/registries/tag.registry';
import { WorkflowAgentId } from '../../chat/types/workflow_agent.types';

import type { UploadedFile } from '../../../shared/files/file.types';

export type { UploadedFile };

export interface AttachedItem {
  id: string;
  path: string;
  type: 'file' | 'snippet';
  content?: string;
}

export interface MessageInputProps {
  message: string;
  setMessage: (value: string) => void;
  isHistoryMode?: boolean;
  uploadedFiles: UploadedFile[];
  attachedItems?: AttachedItem[]; // Text snippets, external files, and rules
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  handleTextareaChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  handleKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  handlePaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  handleDragOver: (e: React.DragEvent) => void;
  handleDrop: (e: React.DragEvent) => void;
  setShowAtMenu?: (show: boolean) => void;
  handleFileSelect: (accept?: string, textOnly?: boolean) => void;
  fileInputRef?: React.RefObject<HTMLInputElement>;
  onOpenProjectStructure: () => void;
  showChangesDropdown: boolean;
  setShowChangesDropdown: (show: boolean) => void;
  messages: any[];
  handleSend: (model: any, account: any) => void;
  hasProjectContext: boolean;
  onOpenProjectContext: () => void;
  folderPath?: string | null;
  isConversationStarted?: boolean;
  currentModel: any;
  setCurrentModel: (model: any) => void;
  currentAccount: any;
  setCurrentAccount: (account: any) => void;
  isProcessing?: boolean;
  isStreaming?: boolean;
  onStopGeneration?: () => void;
  showBrowserWarning?: boolean;
  isLaunchingBrowser?: boolean;
  onLaunchBrowserSession?: () => void;
  onGitPullRequest?: () => void;
  isGitLoading?: boolean;
  isGitStatusVisible?: boolean;
  gitStatus?: { items?: any[]; branch?: string } | null;
  onOpenGitStatus?: () => void;
  conversationFileStats?: {
    totalFiles: number;
    totalAdditions: number;
    totalDeletions: number;
    responseNumber?: number;
  };
  onReviewClick?: () => void;
  responseRange?: { start: number; end: number } | null;
  responseRanges?: Array<{
    start: number;
    end: number;
    isCurrent: boolean;
    fileChanges: Map<
      string,
      {
        additions: number;
        deletions: number;
        toolType?: FileMutationTool;
        content?: string;
        oldContent?: string;
        newContent?: string;
      }
    >;
  }>;
  onOpenModelDrawer?: () => void;
  onModelSwitch?: (
    newModel: any,
    newAccount: any,
    contextData: {
      fileChanges: Array<{
        path: string;
        additions: number;
        deletions: number;
      }>;
      userMessages: Array<{ content: string; responseNumber: number }>;
    },
  ) => void;
  onRevertConversation?: (messageId: string, timestamp: number) => void;
  autoScrollPaused?: boolean;
  scrollToBottom?: () => void;
  onSelectSkills?: (items: AttachedItem[]) => void;
  conversationUseSkillEnabled?: boolean;
  conversationMemoryEnabled?: boolean;
  conversationToolFormat?: 'xml' | 'json';
  onConversationUseSkillToggle?: () => void;
  onConversationMemoryToggle?: () => void;
  onConversationToolFormatToggle?: (format?: 'xml' | 'json') => void;
  workflowAgentId?: WorkflowAgentId | null;
  isSendBlocked?: boolean;

  sendBlockedReason?: string;
  modelPickerRequest?: number;
  onPresenceChange?: (otherWindows: number) => void;
}

export interface ToggleButtonProps {
  isOn: boolean;
  onClick: () => void;
  title: string;
}

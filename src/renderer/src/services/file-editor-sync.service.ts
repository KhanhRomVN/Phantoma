export interface FileEditorSyncHandlers {
  markUnsaved: (fileId: string, content: string) => void;
  markSaved: (fileId: string) => void;
  setOriginalContent: (fileId: string, content: string) => void;
  isDirty: (fileId: string) => boolean;
  notifyContent: (filePath: string, content: string) => void;
}

let handlers: Partial<FileEditorSyncHandlers> = {};

export const registerFileEditorSync = (next: FileEditorSyncHandlers): (() => void) => {
  handlers = next;
  return () => {
    if (handlers === next) handlers = {};
  };
};

export const fileEditorSync: FileEditorSyncHandlers = {
  markUnsaved: (fileId, content) => handlers.markUnsaved?.(fileId, content),
  markSaved: (fileId) => handlers.markSaved?.(fileId),
  setOriginalContent: (fileId, content) => handlers.setOriginalContent?.(fileId, content),
  isDirty: (fileId) => handlers.isDirty?.(fileId) ?? false,
  notifyContent: (filePath, content) => handlers.notifyContent?.(filePath, content),
};
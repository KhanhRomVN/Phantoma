export interface OpenFilePosition {
  line: number;
  column?: number;
}

export type OpenFileHandler = (path: string, name: string, position?: OpenFilePosition) => boolean;

export const CODE_SHOW_EXPLORER_EVENT = 'phantoma:code-show-explorer';

let handler: OpenFileHandler | null = null;

export const registerOpenFileHandler = (next: OpenFileHandler): (() => void) => {
  handler = next;
  return () => {
    if (handler === next) handler = null;
  };
};

export const requestOpenFile = (
  path: string,
  name: string,
  position?: OpenFilePosition,
): boolean => handler?.(path, name, position) ?? false;
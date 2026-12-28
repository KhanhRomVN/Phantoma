// Không chứa secret: API key nằm ở credential store.
export interface Settings {
  libraryRoot: string;
  fontsDir: string;
  markLaterStagesStale: boolean;
  confirmDestructive: boolean;
  translationProvider: string | null;
  inpaintingEngine: string | null;
  pythonPath: string | null;
}

export interface Notification {
  id: string;
  kind: 'info' | 'success' | 'error';
  message: string;
  createdAt: string;
  readAt: string | null;
}
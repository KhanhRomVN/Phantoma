type SendArgs = [content: string, files: any[], model: any, account: any, overrides?: any];

let pending: { sessionId: string; args: SendArgs; panelAdded: boolean } | null = null;

export const setPendingHomeSend = (sessionId: string, args: SendArgs) => {
  pending = { sessionId, args, panelAdded: false };
};

export const claimPendingPanel = (sessionId: string): boolean => {
  if (!pending || pending.sessionId !== sessionId || pending.panelAdded) return false;
  pending.panelAdded = true;
  return true;
};

export const takePendingHomeSend = (): SendArgs | null => {
  if (!pending?.panelAdded) return null;
  const { args } = pending;
  pending = null;
  return args;
};
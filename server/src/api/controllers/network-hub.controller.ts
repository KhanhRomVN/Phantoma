import type { AppContainer } from '../../bootstrap/container';
import { sendSuccess } from '../../utils/http-response.util';
import { asyncHandler } from '../middleware/async-handler.middleware';

export function createNetworkHubController({ tailscale, zerotier }: AppContainer) {
  return {
    tailscale: asyncHandler(async (_req, res) => sendSuccess(res, await tailscale.scan())),
    zerotier: asyncHandler(async (req, res) => {
      const password = typeof req.body?.sudoPassword === 'string' ? req.body.sudoPassword : undefined;
      sendSuccess(res, await zerotier.scan(password));
    }),
  };
}
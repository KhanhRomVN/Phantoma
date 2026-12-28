import { Router, type RequestHandler } from 'express';
import { TailscaleService } from '../../infrastructure/network/tailscale.service';
import { ZeroTierService } from '../../infrastructure/network/zerotier.service';
import { fail, json } from '../http/envelope';
import { handle } from '../middleware/async-handler.middleware';

// CORS đang là '*' nên phải chặn web lạ đọc mạng nội bộ / gửi sudo password
const APP_ORIGIN = /^(tauri:\/\/localhost|file:\/\/|https?:\/\/(tauri\.localhost|localhost|127\.0\.0\.1)(:\d+)?$)/;

const appOnly: RequestHandler = (req, res, next) => {
  const { origin } = req.headers;
  const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '');
  if (local && (!origin || APP_ORIGIN.test(origin))) return next();
  fail(res, 403, 'Network endpoints are only available to the app');
};

export function registerNetworkRoutes(): Router {
  const router = Router();
  const tailscale = new TailscaleService();
  const zerotier = new ZeroTierService();

  router.get('/network/tailscale', appOnly, handle(async (_req, res) => json(res, 200, await tailscale.scan())));
  router.post(
    '/network/zerotier',
    appOnly,
    handle(async (req, res) => {
      const password = typeof req.body?.sudoPassword === 'string' ? req.body.sudoPassword : undefined;
      json(res, 200, await zerotier.scan(password));
    }),
  );

  return router;
}

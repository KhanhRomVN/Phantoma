import type { AppContainer } from '../../bootstrap/container';
import { AppError } from '../../errors/app.error';
import type { DeviceRecord } from '../../services/storage/device-registry.service';
import { sendSuccess } from '../../utils/http-response.util';
import { asyncHandler } from '../middleware/async-handler.middleware';

const MAX_DEVICES = 200;

function parseDevices(body: unknown): DeviceRecord[] {
  if (!Array.isArray(body) || body.length > MAX_DEVICES) {
    throw new AppError(`Expected an array of at most ${MAX_DEVICES} devices`, 400, 'INVALID_DEVICES');
  }
  const byId = new Map<string, DeviceRecord>();
  for (const item of body) {
    const d = item as DeviceRecord | null;
    if (!d || typeof d !== 'object' || typeof d.id !== 'string' || d.id === '') {
      throw new AppError('Every device needs a non-empty string id', 400, 'INVALID_DEVICES');
    }
    byId.set(d.id, d);
  }
  return [...byId.values()];
}

export function createDevicesController({ deviceRegistry }: AppContainer) {
  return {
    list: asyncHandler(async (_req, res) => sendSuccess(res, deviceRegistry.list())),
    replace: asyncHandler(async (req, res) => {
      deviceRegistry.replaceAll(parseDevices(req.body));
      sendSuccess(res, deviceRegistry.list());
    }),
  };
}
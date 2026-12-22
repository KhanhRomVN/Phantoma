import { protocol, net } from 'electron';
import path from 'path';
import { pathToFileURL } from 'url';
import { logger } from '../../utils/logger';

const MEDIA_SCHEME = 'media';

// Phải gọi trước app.ready
export function registerCustomSchemes(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: MEDIA_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);
}

export function setupMediaProtocol(): void {
  protocol.handle(MEDIA_SCHEME, async (request) => {
    try {
      const raw = request.url.slice(`${MEDIA_SCHEME}://`.length).split(/[?#]/)[0];
      const decoded = decodeURIComponent(raw);
      const filePath =
        process.platform === 'win32'
          ? decoded.replace(/^\/(?=[a-zA-Z]:)/, '')
          : decoded.startsWith('/')
            ? decoded
            : `/${decoded}`;
      if (!path.isAbsolute(filePath)) return new Response('Not found', { status: 404 });
      return await net.fetch(pathToFileURL(filePath).toString());
    } catch (e: any) {
      logger.error('[media protocol] Error:', e);
      return new Response('Not found', { status: 404 });
    }
  });
}
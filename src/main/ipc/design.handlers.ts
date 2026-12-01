import { protocol, net } from 'electron';
import path from 'path';
import { pathToFileURL } from 'url';
import { DEFAULT_CODE_PORT, DEV_PORTS, codeBaseUrl } from '../../renderer/src/config/ports';
import { getPorts, startCodeServer } from '../services/server-spawner';
import { logger } from '../utils/logger';

const DESIGN_SCHEME = 'phantoma-design';
const MEDIA_SCHEME = 'media';
const RENDER_TIMEOUT_MS = 35_000;

// ASSUMED: registerSchemesAsPrivileged phải được gọi trước app.ready, nhưng sau khi module electron đã load xong
export function registerCustomSchemes(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: DESIGN_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
    { scheme: MEDIA_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);
}

function registerMediaProtocol(): void {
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

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>');
}

function errorHtml(message: string): string {
  return `<!doctype html><html><body style="margin:0;padding:16px;background:#1a0f0f;color:#ff8080;font:12px ui-monospace,monospace;white-space:pre-wrap">${escapeHtml(message)}</body></html>`;
}

async function renderViaCodeServer(slug: string, designId: string, pageFile: string): Promise<string> {
  await startCodeServer();
  const projectPath = Buffer.from(slug, 'base64url').toString('utf-8');
  const base = codeBaseUrl(getPorts().code ?? DEV_PORTS.code ?? DEFAULT_CODE_PORT);
  const query = `projectPath=${encodeURIComponent(projectPath)}&page=${encodeURIComponent(pageFile)}`;
  const res = await fetch(`${base}/api/v1/design/${encodeURIComponent(designId)}/render?${query}`, {
    signal: AbortSignal.timeout(RENDER_TIMEOUT_MS),
  });
  if (res.ok) return await res.text();
  const payload = await res.json().catch(() => null);
  throw new Error(payload?.error ?? `Code server error (HTTP ${res.status})`);
}

function registerDesignProtocol(): void {
  protocol.handle(DESIGN_SCHEME, async (request) => {
    const headers = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' };
    try {
      const url = new URL(request.url);
      const [slug, designId, ...rest] = url.pathname
        .split('/')
        .filter(Boolean)
        .map(decodeURIComponent);
      const html = await renderViaCodeServer(slug, designId, rest.join('/'));
      return new Response(html, { headers });
    } catch (e: any) {
      logger.error('[design protocol] Error:', e);
      return new Response(errorHtml(e?.message || String(e)), { status: 500, headers });
    }
  });
}

export function setupDesignHandlers(): void {
  registerDesignProtocol();
  registerMediaProtocol();
}
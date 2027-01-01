/**
 * ------------------------------------------------------------------
 * Proxy Module Definition
 * ------------------------------------------------------------------
 * Đăng ký Proxy module vào Zen. Module hiện chưa có agent tools,
 * chỉ cung cấp services cho các agent của module khác.
 *
 * Main constants:
 * - proxyModule : ZenModule chứa id và services
 * ------------------------------------------------------------------
 */

// ─── Imports ────
import type { ZenModule } from '@renderer/widgets/Zen/features/chat/types/agent/zen_module.types';
import { proxyApi } from '@renderer/api/proxy.api';

// ─── Constants ────
export const proxyModule: ZenModule = {
  id: 'proxy',
  executors: {},
  services: {
    listSources: () => proxyApi.sources.list(),
  },
};

export default proxyModule;

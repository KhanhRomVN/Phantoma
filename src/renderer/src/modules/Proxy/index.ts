/**
 * ------------------------------------------------------------------
 * Proxy Module Barrel
 * ------------------------------------------------------------------
 * Re-exports the main Proxy component và các API/store của module.
 * 
 * Main exports:
 * - ProxyPage : Main Proxy layout component
 * - proxyApi : Proxy server API facade
 * ------------------------------------------------------------------
 */
// Public API of the Proxy module.
export { ProxyPage, ProxyPage as Proxy } from './app/ProxyPage';
export { proxyApi } from '@renderer/modules/Proxy/proxy.api';
export type {
  Proxy as ProxyRecord,
  ProxyCheck,
  ProxyDraft,
  ProxyKind,
  ProxyOwnership,
  ProxyProtocol,
  ProxyStatus,
  Tone,
} from './shared/types/proxy-domain.types';
export type {
  ProxySource,
  ProxySourceType,
  VpnAccount,
  VpnField,
  VpnProviderInfo,
} from './shared/types/source-domain.types';
export type { ProxyFilters, ProxyInput } from './features/proxy';
export type { SourceInput, SourceStats } from './features/sources';

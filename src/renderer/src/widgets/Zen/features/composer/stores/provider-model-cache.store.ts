// in-memory only (lost on webview reload) — upgrade path: persist to localStorage
import { aiweb2apiFetch } from '@renderer/api/aiweb2api.api';

type Listener = () => void;

const store = new Map<string, unknown>();
const listeners = new Set<Listener>();

export const providersKey = (scope: string) => `providers:${scope}`;

export const accountsKey = (scope: string, providerId: string) =>
  `accounts:${scope}:${providerId}`;

export const cacheGet = <T>(key: string): T | undefined =>
  store.get(key) as T | undefined;

export const cacheSet = (key: string, value: unknown) => {
  store.set(key, value);
  listeners.forEach((listener) => listener());
};

export const prefetchAccounts = async (scope: string, providerId: string) => {
  try {
    const res = await aiweb2apiFetch(
      `/v1/accounts?page=1&limit=50&provider_id=${encodeURIComponent(providerId)}`,
    );
    const result = await res.json();
    if (result.success && result.data?.accounts) {
      cacheSet(accountsKey(scope, providerId), result.data.accounts);
    }
  } catch {
    // non-fatal
  }
};

export const cacheSubscribe = (listener: Listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
/**
 * ------------------------------------------------------------------
 * useApiConfiguration
 * ------------------------------------------------------------------
 * Quản lý cấu hình API của chat: URL backend và danh sách provider.
 *
 * Main features:
 * - Lấy URL AIWeb2API từ Gateway (useBackendUrl)
 * - Tải danh sách provider từ /v1/providers và đồng bộ connection type
 * - Trả về apiUrl, isApiUrlReady, providers cùng các setter
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useState, useEffect } from 'react';

// ── Hooks ──
import { useBackendUrl } from '@renderer/widgets/Zen/shared/hooks/useBackendUrl';

// ── Stores ──
import { ProviderConnectionTypeStore } from '../../stores/provider_connection_type.store';

// ─── Hook ───────────────────────────────────────────────────────────────
export const useApiConfiguration = () => {
  // ── State ──
  const apiUrl = useBackendUrl();
  const isApiUrlReady = Boolean(apiUrl);
  const [providers, setProviders] = useState<any[]>([]);

  // ── Effects ──
  // Fetch providers from API
  useEffect(() => {
    if (!apiUrl) return;
    fetch(`${apiUrl}/v1/providers`)
      .then((r) => r.json())
      .then((res: any) => {
        const data = Array.isArray(res) ? res : res?.data;
        if (Array.isArray(data)) {
          ProviderConnectionTypeStore.sync(data);
          setProviders(data);
        }
      })
      .catch(() => {});
  }, [apiUrl]);

  return {
    apiUrl,
    isApiUrlReady,
    providers,
    setProviders,
  };
};

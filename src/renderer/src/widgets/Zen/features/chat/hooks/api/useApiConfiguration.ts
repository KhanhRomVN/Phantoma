/**
 * ------------------------------------------------------------------
 * useApiConfiguration
 * ------------------------------------------------------------------
 * Quản lý cấu hình API của chat: URL backend và danh sách provider.
 *
 * Main features:
 * - Lấy URL AIWeb2API từ Gateway (useAiweb2apiUrl)
 * - Tải danh sách provider từ /v1/providers và đồng bộ connection type
 * - Trả về apiUrl, isApiUrlReady, providers cùng các setter
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useState, useEffect } from 'react';

// ── Hooks ──
import { useAiweb2apiUrl } from '@renderer/api/aiweb2api.api';

// ── Stores ──
import { ProviderConnectionTypeStore } from '../../stores/provider_connection_type.store';

// ─── Hook ───────────────────────────────────────────────────────────────
export const useApiConfiguration = () => {
  // ── State ──
  const apiUrl = useAiweb2apiUrl();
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

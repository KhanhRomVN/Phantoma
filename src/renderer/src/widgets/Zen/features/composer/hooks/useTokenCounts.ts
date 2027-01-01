/**
 * ------------------------------------------------------------------
 * useTokenCounts
 * ------------------------------------------------------------------
 * Đếm token qua AIWeb2API (POST /v1/tokens/count, dùng tiktoken) thay vì
 * tự tính ở client. Kết quả được cache theo text; trong lúc chờ API (debounce)
 * hoặc khi API lỗi thì tạm dùng ước lượng length / 4.
 *
 * Main exports:
 * - useTokenCounts()  : Trả về mảng số token tương ứng với mảng texts
 * - formatTokenCount(): Format ngắn gọn 1234 → "1.2K", 1500000 → "1.5M"
 * ------------------------------------------------------------------
 */

// ─── Imports ────────────────────────────────────────────────────────────
// ── React ──
import { useEffect, useMemo, useState } from 'react';
import { aiweb2apiFetch } from '@renderer/api/aiweb2api.api';

// ── Context ──
import { useSettings } from '../../../context/SettingsContext';

// ─── Constants ──────────────────────────────────────────────────────────
const DEBOUNCE_MS = 300;
const CACHE_LIMIT = 200;
const cache = new Map<string, number>();

// ─── Helpers ────────────────────────────────────────────────────────────
const estimate = (text: string): number => (text ? Math.ceil(text.length / 4) : 0);

export const formatTokenCount = (count: number): string => {
  if (!Number.isFinite(count) || count < 0) return '0';
  if (count < 1000) return String(count);
  if (count < 1_000_000) {
    const k = count / 1000;
    return k % 1 === 0 ? `${k}K` : `${k.toFixed(1)}K`;
  }
  const m = count / 1_000_000;
  return m % 1 === 0 ? `${m}M` : `${m.toFixed(1)}M`;
};

// ─── Hook ───────────────────────────────────────────────────────────────
export const useTokenCounts = (texts: string[]): number[] => {
  const { apiUrl } = useSettings();
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const missing = Array.from(new Set(texts.filter((t) => t && !cache.has(t))));
    if (missing.length === 0) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await aiweb2apiFetch('/v1/tokens/count', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texts: missing }),
        });
        const json = await res.json();
        const counts: number[] | undefined = json?.data?.counts;
        if (!res.ok || !Array.isArray(counts) || cancelled) return;
        if (cache.size > CACHE_LIMIT) cache.clear();
        missing.forEach((t, i) => cache.set(t, counts[i]));
        setVersion((v) => v + 1);
      } catch (e) {
        console.warn('[useTokenCounts] Failed to fetch token counts:', e);
      }
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [apiUrl, texts]);

  return useMemo(
    () => texts.map((t) => cache.get(t) ?? estimate(t)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [texts, version],
  );
};
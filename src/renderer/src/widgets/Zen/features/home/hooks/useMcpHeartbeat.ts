/**
 * ------------------------------------------------------------------
 * useMcpHeartbeat
 * ------------------------------------------------------------------
 * Health check dùng chung cho mọi provider có connection_type = mcp:
 * gửi heartbeat tới AIWeb2API mỗi 5s, retry 3 lần khi lỗi,
 * cả 3 lần đều lỗi thì yêu cầu đóng browser và báo onLost().
 * ------------------------------------------------------------------
 */

import { useEffect, useRef } from 'react';

const HEARTBEAT_INTERVAL_MS = 5000;
const HEARTBEAT_RETRIES = 3;
const HEARTBEAT_RETRY_DELAY_MS = 1000;

interface UseMcpHeartbeatOptions {
  apiUrl?: string;
  providerId?: string;
  email?: string;
  /** Chỉ chạy khi provider là MCP và browser đang mở */
  enabled: boolean;
  onLost: () => void;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const useMcpHeartbeat = ({
  apiUrl,
  providerId,
  email,
  enabled,
  onLost,
}: UseMcpHeartbeatOptions): void => {
  const onLostRef = useRef(onLost);
  onLostRef.current = onLost;

  useEffect(() => {
    if (!enabled || !apiUrl || !providerId || !email) {
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const base = `${apiUrl}/v1/mcp/${providerId}/sessions/${encodeURIComponent(email)}`;

    const beatOnce = async (): Promise<boolean> => {
      try {
        const res = await fetch(`${base}/heartbeat`, { method: 'POST' });
        const json = await res.json();
        const alive = res.ok && json?.success === true && json?.data?.alive === true;
        return alive;
      } catch (error: any) {
        return false;
      }
    };

    const tick = async (): Promise<void> => {
      let ok = false;
      for (let attempt = 1; attempt <= HEARTBEAT_RETRIES && !ok && !cancelled; attempt++) {
        ok = await beatOnce();
        if (!ok && attempt < HEARTBEAT_RETRIES) await sleep(HEARTBEAT_RETRY_DELAY_MS);
      }
      if (cancelled) return;
      if (!ok) {
        console.warn(`[McpHeartbeat] ${HEARTBEAT_RETRIES} lần lỗi liên tiếp, đóng browser`);
        try {
          await fetch(`${base}/close`, { method: 'POST' });
        } catch {}
        onLostRef.current();
        return;
      }
      timer = setTimeout(tick, HEARTBEAT_INTERVAL_MS);
    };

    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [apiUrl, providerId, email, enabled]);
};

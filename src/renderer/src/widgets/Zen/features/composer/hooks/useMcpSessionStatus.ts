/**
 * ------------------------------------------------------------------
 * useMcpSessionStatus (Electron adapter)
 * ------------------------------------------------------------------
 * Kiểm tra trạng thái MCP session cho một provider/email: session đã
 * được mở + còn sống hay đã đóng.
 *
 * Electron adaptation: bản VSCode có hook này trong composer nhưng
 * source chưa kèm theo; electron trước giờ chỉ có useMcpHeartbeat
 * (home). Adapter này xác thực bằng đúng heartbeat endpoint mà
 * useMcpBrowserSessionWatch đang dùng (${apiUrl}/v1/mcp/.../heartbeat)
 * để giữ cùng một giao thức.
 *
 * CẦN XÁC NHẬN: khi có source thật của useMcpSessionStatus (VSCode),
 * thay implementation này bằng bản gốc để khớp endpoint/semantics.
 *
 * Main returns:
 * - isVerified : Session tồn tại và alive
 * - isClosed   : Session đã bị đóng
 * ------------------------------------------------------------------
 */

import { useEffect, useState } from 'react';

interface UseMcpSessionStatusOptions {
  apiUrl?: string;
  providerId?: string;
  email?: string;
  enabled: boolean;
}

export interface McpSessionStatus {
  isVerified: boolean;
  isClosed: boolean;
}

const PROBE_INTERVAL_MS = 10000;

export const useMcpSessionStatus = ({
  apiUrl,
  providerId,
  email,
  enabled,
}: UseMcpSessionStatusOptions): McpSessionStatus => {
  const [status, setStatus] = useState<McpSessionStatus>({
    isVerified: false,
    isClosed: false,
  });

  useEffect(() => {
    if (!enabled || !apiUrl || !providerId || !email) {
      setStatus({ isVerified: false, isClosed: false });
      return;
    }
    let alive = true;
    const base = `${apiUrl}/v1/mcp/${providerId}/sessions/${encodeURIComponent(email)}`;
    const probe = async () => {
      try {
        const res = await fetch(`${base}/heartbeat`, { method: 'POST' });
        const json = await res.json();
        if (!alive) return;
        const isAlive = res.ok && json?.success === true && json?.data?.alive === true;
        setStatus({ isVerified: isAlive, isClosed: !isAlive });
      } catch {
        if (alive) setStatus({ isVerified: false, isClosed: false });
      }
    };
    void probe();
    const timer = setInterval(probe, PROBE_INTERVAL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [apiUrl, providerId, email, enabled]);

  return status;
};

import { ipcService } from '@renderer/services/ipc.service';
/**
 * ------------------------------------------------------------------
 * Skill IPC bridge
 * ------------------------------------------------------------------
 * Transport helper dùng chung cho các service skill:
 * - đọc `ipcService.invoke`
 * - chuẩn hoá envelope `{ success, data, error }`
 * - throw SkillIpcError khi thất bại (KHÔNG nuốt lỗi, KHÔNG log lặp)
 *
 * Hook/UI quyết định fallback, thông báo và retry.
 * Command/payload/response giữ nguyên theo main process.
 * ------------------------------------------------------------------
 */

interface IpcEnvelope<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export class SkillIpcError extends Error {
  readonly command: string;

  constructor(command: string, message: string, cause?: unknown) {
    super(message);
    this.name = "SkillIpcError";
    this.command = command;
    if (cause !== undefined) (this as { cause?: unknown }).cause = cause;
  }
}

/**
 * Gọi skill handler của main process. Resolve với `data`; reject với SkillIpcError
 * nếu success=false hoặc lời gọi lỗi.
 */
export async function invokeSkillIpc<T = unknown>(
  command: string,
  payload?: unknown,
): Promise<T | undefined> {
  let res: IpcEnvelope<T> | undefined;
  try {
    res = (await ipcService.invoke(command, payload)) as IpcEnvelope<T>;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new SkillIpcError(command, message, err);
  }

  if (!res?.success) {
    throw new SkillIpcError(command, res?.error || "Unknown error from skill API");
  }
  return res.data;
}

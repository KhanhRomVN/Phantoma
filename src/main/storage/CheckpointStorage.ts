/**
 * ------------------------------------------------------------------
 * Checkpoint Storage
 * ------------------------------------------------------------------
 * Lưu nội dung file trước khi agent ghi/sửa/xoá, để revert hội thoại
 * khôi phục lại file.
 * ------------------------------------------------------------------
 */

import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import { logger } from '@main/utils/logger';

const MAX_CHECKPOINT_SIZE = 10 * 1024 * 1024;

interface Checkpoint {
  filePath: string;
  // base64; null nghĩa là file chưa tồn tại, revert sẽ xoá file
  content: string | null;
  timestamp: number;
}

let sequence = 0;

const rootDir = (conversationId: string): string =>
  path.join(app.getPath('userData'), 'checkpoints', path.basename(conversationId));

export async function createCheckpoint(
  conversationId: string,
  filePath: string,
  mustExist: boolean,
): Promise<boolean> {
  if (!conversationId || !path.isAbsolute(filePath)) return false;

  let content: string | null = null;
  try {
    const stats = await fs.promises.stat(filePath);
    if (!stats.isFile()) return false;
    if (stats.size > MAX_CHECKPOINT_SIZE) {
      logger.warn('[Checkpoint] File too large, skipped', { filePath, size: stats.size });
      return false;
    }
    content = (await fs.promises.readFile(filePath)).toString('base64');
  } catch (error: any) {
    if (error.code !== 'ENOENT') throw error;
    if (mustExist) return false;
  }

  const checkpoint: Checkpoint = { filePath, content, timestamp: Date.now() };
  const dir = rootDir(conversationId);
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(
    path.join(dir, `${checkpoint.timestamp}_${String(sequence++).padStart(6, '0')}.json`),
    JSON.stringify(checkpoint),
    'utf-8',
  );
  return true;
}

export async function revertCheckpoints(conversationId: string, since: number): Promise<void> {
  const dir = rootDir(conversationId);
  if (!fs.existsSync(dir)) return;

  // Mới nhất trước, để bản cũ nhất của mỗi file được ghi sau cùng
  const names = (await fs.promises.readdir(dir))
    .filter((name) => name.endsWith('.json') && Number(name.split('_')[0]) >= since)
    .sort()
    .reverse();

  for (const name of names) {
    const entry = path.join(dir, name);
    try {
      const { filePath, content }: Checkpoint = JSON.parse(
        await fs.promises.readFile(entry, 'utf-8'),
      );
      if (content === null) {
        await fs.promises.rm(filePath, { force: true });
      } else {
        await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
        await fs.promises.writeFile(filePath, Buffer.from(content, 'base64'));
      }
      await fs.promises.unlink(entry);
    } catch (error) {
      logger.error('[Checkpoint] Failed to restore', { entry, error });
    }
  }
}

export async function deleteCheckpoints(conversationId: string): Promise<void> {
  if (!conversationId) return;
  await fs.promises.rm(rootDir(conversationId), { recursive: true, force: true });
}
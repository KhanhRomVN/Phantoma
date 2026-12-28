import type { Database } from 'better-sqlite3';
import type { NotificationRepositoryPort } from '../../../application/ports/repositories/notification.repository.port';
import type { Notification } from '../../../domain/settings/settings.types';

export class NotificationSqliteRepository implements NotificationRepositoryPort {
  constructor(private readonly db: Database) {}

  insert(notification: Notification): void {
    this.db
      .prepare(
        `INSERT INTO notifications (id, kind, message, created_at, read_at)
         VALUES (@id, @kind, @message, @createdAt, @readAt)`,
      )
      .run(notification);
  }

  list(limit: number): Notification[] {
    return this.db
      .prepare(
        `SELECT id, kind, message, created_at AS createdAt, read_at AS readAt
         FROM notifications ORDER BY created_at DESC LIMIT ?`,
      )
      .all(limit) as Notification[];
  }

  markRead(id: string, readAt: string): void {
    this.db.prepare('UPDATE notifications SET read_at = ? WHERE id = ?').run(readAt, id);
  }

  dismiss(id: string): void {
    this.db.prepare('DELETE FROM notifications WHERE id = ?').run(id);
  }
}
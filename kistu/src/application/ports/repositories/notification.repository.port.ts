import type { Notification } from '../../../domain/settings/settings.types';

export interface NotificationRepositoryPort {
  insert(notification: Notification): void;
  list(limit: number): Notification[];
  markRead(id: string, readAt: string): void;
  dismiss(id: string): void;
}
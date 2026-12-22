import type { PhantomaDatabase } from './phantoma-database.service';

export type DeviceRecord = { id: string; [key: string]: unknown };

export class DeviceRegistryService {
  constructor(private readonly store: PhantomaDatabase) {}

  list(): DeviceRecord[] {
    const rows = this.store.db.prepare('SELECT data FROM devices ORDER BY sort_order').all() as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as DeviceRecord);
  }

  replaceAll(items: DeviceRecord[]): void {
    const { db } = this.store;
    const insert = db.prepare('INSERT INTO devices (id, data, sort_order, updated_at) VALUES (?, ?, ?, ?)');
    db.transaction(() => {
      db.exec('DELETE FROM devices');
      const now = Date.now();
      items.forEach((d, i) => insert.run(d.id, JSON.stringify(d), i, now));
    })();
  }
}
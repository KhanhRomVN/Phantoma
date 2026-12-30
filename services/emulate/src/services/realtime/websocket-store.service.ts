const MAX_CONNECTIONS = 500;
const MAX_FRAMES = 1000;

interface Connection {
  targetId: string;
  info: any;
  frames: any[];
}

class WebSocketStore {
  private connections = new Map<string, Connection>();

  handle(channel: string, data: any, targetId: string): void {
    if (channel === 'ws:connect' && data?.id) {
      this.connections.set(data.id, { targetId, info: data, frames: [] });
      if (this.connections.size > MAX_CONNECTIONS) {
        this.connections.delete(this.connections.keys().next().value as string);
      }
      return;
    }
    const connection = this.connections.get(data?.connectionId ?? data?.id);
    if (!connection) return;
    if (channel === 'ws:message') {
      connection.frames.push(data);
      if (connection.frames.length > MAX_FRAMES) connection.frames.shift();
    } else {
      connection.info = { ...connection.info, ...data };
    }
  }

  list(targetId?: string): Connection[] {
    return [...this.connections.values()].filter((c) => !targetId || c.targetId === 'default' || c.targetId === targetId);
  }
}

export const webSocketStore = new WebSocketStore();

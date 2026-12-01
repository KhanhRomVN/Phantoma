import net from 'net';
import type {
  DapSocket,
  DapSocketListener,
  DapSocketPort,
} from '../../application/ports/debug/debug-adapter.port';

const ADAPTER_HOST = '127.0.0.1';
const MAX_BUFFER_BYTES = 64 * 1024 * 1024;

export class DapSocketAdapter implements DapSocketPort {
  connect(port: number, listener: DapSocketListener): Promise<DapSocket> {
    return new Promise((resolve, reject) => {
      const socket = net.connect(port, ADAPTER_HOST);
      let buffer = Buffer.alloc(0);
      let connected = false;

      const drain = (): void => {
        while (true) {
          const headerEnd = buffer.indexOf('\r\n\r\n');
          if (headerEnd < 0) return;
          const header = buffer.subarray(0, headerEnd).toString('ascii');
          const match = header.match(/Content-Length:\s*(\d+)/i);
          if (!match) {
            buffer = buffer.subarray(headerEnd + 4);
            continue;
          }
          const length = Number(match[1]);
          const bodyStart = headerEnd + 4;
          if (buffer.length < bodyStart + length) return;
          const body = buffer.subarray(bodyStart, bodyStart + length).toString('utf8');
          buffer = buffer.subarray(bodyStart + length);
          try {
            listener.onMessage(JSON.parse(body));
          } catch {
            continue;
          }
        }
      };

      socket.once('connect', () => {
        connected = true;
        resolve({
          send: (message) => {
            if (socket.destroyed) return false;
            const body = Buffer.from(JSON.stringify(message), 'utf8');
            socket.write(Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, 'ascii'), body]));
            return true;
          },
          close: () => socket.destroy(),
        });
      });
      socket.on('error', (err) => {
        if (!connected) reject(err);
      });
      socket.on('data', (chunk: Buffer) => {
        buffer = Buffer.concat([buffer, chunk]);
        if (buffer.length > MAX_BUFFER_BYTES) {
          socket.destroy();
          return;
        }
        drain();
      });
      socket.on('close', () => {
        if (connected) listener.onClose();
      });
    });
  }
}
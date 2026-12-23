import type { RealtimeGateway } from '../../application/ports';

export class BrowserRealtimeGateway implements RealtimeGateway {
  subscribe(roomId: string, onChange: () => void): () => void {
    let active = true;
    let socket: WebSocket | undefined;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let retryDelay = 1000;

    const connect = () => {
      const url = new URL('/api/realtime', window.location.origin);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      url.searchParams.set('room', roomId);
      socket = new WebSocket(url);
      socket.addEventListener('message', (event) => {
        if (event.data === 'ready') retryDelay = 1000;
        if (event.data === 'ready' || event.data === 'changed') onChange();
      });
      socket.addEventListener('error', () => {
        console.error('Realtime connection failed.');
        socket?.close();
      });
      socket.addEventListener('close', () => {
        if (!active) return;
        retryTimer = setTimeout(connect, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 30000);
      });
    };
    connect();

    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
      socket?.close();
    };
  }
}

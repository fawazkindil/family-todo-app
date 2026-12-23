import { createClient } from '@supabase/supabase-js';
import type { SupabaseConfig } from '../../domain/config.ts';
import { errorResponse } from '../../domain/http.ts';

const roomIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function openSupabaseRealtime(
  request: Request,
  config: SupabaseConfig,
  ctx: ExecutionContext,
): Response {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
    return errorResponse('A WebSocket connection is required.', 426);
  }

  const roomId = new URL(request.url).searchParams.get('room');
  if (!roomId || !roomIdPattern.test(roomId)) {
    return errorResponse('A valid room ID is required.', 400);
  }

  const client = createClient(config.url.href, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const pair = new WebSocketPair();
  const browser = pair[0];
  const server = pair[1];
  server.accept();

  const channel = client.channel(`room-todos-${roomId}`)
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'todos',
      filter: `room_id=eq.${roomId}`,
    }, () => {
      if (server.readyState === WebSocket.OPEN) server.send('changed');
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        if (server.readyState === WebSocket.OPEN) server.send('ready');
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        if (server.readyState === WebSocket.OPEN) {
          console.error(`Realtime subscription failed: ${status}`);
          server.close(1011, 'Realtime unavailable');
        }
      }
    });

  server.addEventListener('close', () => {
    ctx.waitUntil(client.removeChannel(channel));
  });
  server.addEventListener('error', () => {
    console.error('Realtime client connection failed.');
    if (server.readyState === WebSocket.OPEN) server.close(1011, 'Realtime unavailable');
  });

  return new Response(null, { status: 101, webSocket: browser });
}

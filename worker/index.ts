import { createClient } from '@supabase/supabase-js';

interface Env {
  ASSETS: Fetcher;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
}

const routes: Record<string, readonly string[]> = {
  '/api/rest/v1/todos': ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'],
  '/api/rest/v1/rpc/create_room': ['POST'],
  '/api/rest/v1/rpc/get_room_status': ['POST'],
  '/api/rest/v1/rpc/get_room_names': ['POST'],
  '/api/rest/v1/rpc/set_room_name': ['POST'],
};

const roomIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function errorResponse(message: string, status: number): Response {
  return Response.json({ message }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function getSupabaseUrl(env: Env): { url: URL } | { error: string } {
  if (typeof env.SUPABASE_URL !== 'string' || !env.SUPABASE_URL.trim()) {
    return { error: 'SUPABASE_URL is missing from Worker runtime settings.' };
  }
  if (typeof env.SUPABASE_ANON_KEY !== 'string' || !env.SUPABASE_ANON_KEY) {
    return { error: 'SUPABASE_ANON_KEY is missing from Worker runtime settings.' };
  }
  if (
    !env.SUPABASE_ANON_KEY.startsWith('sb_publishable_') ||
    env.SUPABASE_ANON_KEY.length === 'sb_publishable_'.length ||
    env.SUPABASE_ANON_KEY.trim() !== env.SUPABASE_ANON_KEY
  ) {
    return { error: 'SUPABASE_ANON_KEY must be a publishable key without surrounding whitespace.' };
  }

  try {
    const url = new URL(env.SUPABASE_URL);
    const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (
      (url.protocol !== 'https:' && !(isLocal && url.protocol === 'http:')) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash
    ) {
      return { error: 'SUPABASE_URL must be an HTTPS project origin without a path or query.' };
    }
    return { url };
  } catch {
    return { error: 'SUPABASE_URL is not a valid URL.' };
  }
}

async function proxyRest(request: Request, env: Env, baseUrl: URL): Promise<Response> {
  const incomingUrl = new URL(request.url);
  const upstreamUrl = new URL(incomingUrl.pathname.slice('/api/'.length), baseUrl);
  upstreamUrl.search = incomingUrl.search;

  const headers = new Headers();
  for (const name of ['accept', 'content-type', 'prefer', 'x-room-pin']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set('apikey', env.SUPABASE_ANON_KEY);
  headers.set('authorization', `Bearer ${env.SUPABASE_ANON_KEY}`);

  try {
    const response = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
      redirect: 'manual',
    });
    if (response.status >= 300 && response.status < 400) {
      console.error('Supabase proxy rejected an upstream redirect.');
      return errorResponse('Task service returned an unexpected redirect.', 502);
    }
    const responseHeaders = new Headers({ 'Cache-Control': 'no-store' });
    for (const name of ['content-type', 'content-range']) {
      const value = response.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch {
    console.error('Supabase proxy request failed.');
    return errorResponse('Could not reach the task service.', 502);
  }
}

function realtime(request: Request, env: Env, baseUrl: URL, ctx: ExecutionContext): Response {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
    return errorResponse('A WebSocket connection is required.', 426);
  }

  const roomId = new URL(request.url).searchParams.get('room');
  if (!roomId || !roomIdPattern.test(roomId)) {
    return errorResponse('A valid room ID is required.', 400);
  }

  const client = createClient(baseUrl.href, env.SUPABASE_ANON_KEY, {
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

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);

    const methods = routes[pathname];
    if (pathname !== '/api/realtime' && !methods) return errorResponse('Not found.', 404);
    if (pathname === '/api/realtime' ? request.method !== 'GET' : !methods.includes(request.method)) {
      return errorResponse('Method not allowed.', 405);
    }

    const config = getSupabaseUrl(env);
    if ('error' in config) {
      console.error(`Task service is not configured: ${config.error}`);
      return errorResponse(`Task service is not configured: ${config.error}`, 503);
    }
    if (pathname === '/api/realtime') return realtime(request, env, config.url, ctx);
    return proxyRest(request, env, config.url);
  },
};

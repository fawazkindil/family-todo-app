import type { SupabaseConfig } from '../../domain/config.ts';
import { errorResponse } from '../../domain/http.ts';

export async function proxySupabaseRest(
  request: Request,
  config: SupabaseConfig,
): Promise<Response> {
  const incomingUrl = new URL(request.url);
  const upstreamUrl = new URL(incomingUrl.pathname.slice('/api/'.length), config.url);
  upstreamUrl.search = incomingUrl.search;

  const headers = new Headers();
  for (const name of ['accept', 'content-type', 'prefer', 'x-room-id', 'x-room-pin']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set('apikey', config.publishableKey);
  headers.set('authorization', `Bearer ${config.publishableKey}`);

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

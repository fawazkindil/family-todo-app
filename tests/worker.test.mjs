import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../worker/index.ts';

const key = 'sb_publishable_test_key';
const env = {
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: key,
  ASSETS: { fetch: async () => new Response('asset') },
};
const ctx = { waitUntil() {} };

test('proxies allowed requests with server credentials and room access headers', async (t) => {
  const upstream = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.href, 'https://example.supabase.co/rest/v1/todos?room_id=eq.test');
    assert.equal(options.headers.get('apikey'), key);
    assert.equal(options.headers.get('authorization'), `Bearer ${key}`);
    assert.equal(options.headers.get('x-room-id'), 'test-room-id');
    assert.equal(options.headers.get('x-room-pin'), '1234');
    assert.equal(options.headers.get('cookie'), null);
    assert.equal(await new Response(options.body).text(), '{"title":"task"}');
    assert.equal(options.redirect, 'manual');
    return Response.json({ id: 'todo' }, { headers: { 'content-range': '0-0/1' } });
  });
  const request = new Request('https://app.example/api/rest/v1/todos?room_id=eq.test', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-room-id': 'test-room-id',
      'x-room-pin': '1234',
      apikey: 'untrusted',
      authorization: 'Bearer untrusted',
      cookie: 'untrusted',
    },
    body: '{"title":"task"}',
  });

  const response = await worker.fetch(request, env, ctx);
  assert.equal(upstream.mock.callCount(), 1);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('content-range'), '0-0/1');
  assert.deepEqual(await response.json(), { id: 'todo' });
});

test('rejects unsupported routes and methods without contacting Supabase', async (t) => {
  const upstream = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('Unexpected upstream request');
  });
  for (const [path, method, status] of [
    ['/api/rest/v1/rooms', 'GET', 404],
    ['/api/rest/v1/rpc/create_room', 'GET', 405],
    ['/api/rest/v1/rpc/get_room_names', 'GET', 405],
    ['/api/rest/v1/rpc/set_room_name', 'GET', 405],
    ['/api/realtime', 'POST', 405],
  ]) {
    const response = await worker.fetch(new Request(`https://app.example${path}`, { method }), env, ctx);
    assert.equal(response.status, status);
  }
  assert.equal(upstream.mock.callCount(), 0);
});

test('reports invalid runtime settings without exposing their values', async (t) => {
  t.mock.method(console, 'error', () => {});
  const upstream = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('Unexpected upstream request');
  });
  for (const [invalid, message] of [
    [{ ...env, SUPABASE_URL: '' }, 'SUPABASE_URL is missing'],
    [{ ...env, SUPABASE_ANON_KEY: '' }, 'SUPABASE_ANON_KEY is missing'],
    [{ ...env, SUPABASE_ANON_KEY: 'sb_secret_do_not_use' }, 'must be a publishable key'],
    [{ ...env, SUPABASE_ANON_KEY: 'sb_publishable_' }, 'must be a publishable key'],
    [{ ...env, SUPABASE_ANON_KEY: 'sb_publishable_test_key ' }, 'without surrounding whitespace'],
    [{ ...env, SUPABASE_URL: 'http://example.supabase.co' }, 'HTTPS project origin'],
    [{ ...env, SUPABASE_URL: 'https://example.supabase.co/rest/v1' }, 'without a path or query'],
    [{ ...env, SUPABASE_URL: 'not-a-url' }, 'not a valid URL'],
  ]) {
    const response = await worker.fetch(
      new Request('https://app.example/api/rest/v1/todos'),
      invalid,
      ctx,
    );
    assert.equal(response.status, 503);
    const body = await response.text();
    assert.ok(body.includes(message));
    assert.equal(body.includes('sb_secret_do_not_use'), false);
    assert.equal(body.includes(key), false);
  }
  assert.equal(upstream.mock.callCount(), 0);
});

test('does not expose an upstream redirect or a network failure', async (t) => {
  t.mock.method(console, 'error', () => {});
  const upstream = t.mock.method(globalThis, 'fetch', async () =>
    new Response(null, { status: 302, headers: { location: `https://example.test/?apikey=${key}` } }),
  );
  const request = new Request('https://app.example/api/rest/v1/todos');
  const redirect = await worker.fetch(request, env, ctx);
  assert.equal(redirect.status, 502);
  assert.equal(redirect.headers.get('location'), null);
  assert.equal((await redirect.text()).includes(key), false);

  upstream.mock.mockImplementation(async () => { throw new Error(key); });
  const failed = await worker.fetch(request, env, ctx);
  assert.equal(failed.status, 502);
  assert.equal((await failed.text()).includes(key), false);
});

test('validates realtime upgrades and room IDs', async () => {
  const notWebSocket = await worker.fetch(new Request('https://app.example/api/realtime'), env, ctx);
  assert.equal(notWebSocket.status, 426);
  const invalidRoom = await worker.fetch(new Request('https://app.example/api/realtime?room=invalid', {
    headers: { upgrade: 'websocket' },
  }), env, ctx);
  assert.equal(invalidRoom.status, 400);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { SupabaseFamilyTodoRepository } from '../src/infrastructure/supabase/SupabaseFamilyTodoRepository.ts';

test('adding a todo accepts an empty successful insert response', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async (_url, options) => {
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.get('prefer'), 'return=minimal');
    assert.equal(options.headers.get('x-room-id'), 'room-id');
    assert.equal(JSON.parse(options.body).remark, 'Bring bags');
    return new Response(null, { status: 201 });
  });
  const repository = new SupabaseFamilyTodoRepository(() => '');

  await assert.doesNotReject(() =>
    repository.add('room-id', {
      title: 'New task',
      remark: 'Bring bags',
      assignee: null,
      priority: 'medium',
      due_date: null,
    }),
  );
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('updating a todo saves and clears remarks without changing its state', async (t) => {
  const bodies = [];
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    assert.equal(options.method, 'PATCH');
    bodies.push(JSON.parse(options.body));
    return new Response(null, { status: 204 });
  });
  const repository = new SupabaseFamilyTodoRepository(() => '');
  const input = {
    id: '1', title: 'Task', assignee: null, priority: 'medium', due_date: null,
  };
  await repository.update('room-id', { ...input, remark: 'A note' });
  await repository.update('room-id', { ...input, remark: null });
  assert.deepEqual(bodies, [
    { title: 'Task', remark: 'A note', assignee: null, priority: 'medium', due_date: null },
    { title: 'Task', remark: null, assignee: null, priority: 'medium', due_date: null },
  ]);
});

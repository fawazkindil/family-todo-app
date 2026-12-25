import assert from 'node:assert/strict';
import test from 'node:test';
import { SupabaseFamilyTodoRepository } from '../src/infrastructure/supabase/SupabaseFamilyTodoRepository.ts';

test('adding a todo accepts an empty successful insert response', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async (_url, options) => {
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.get('prefer'), 'return=minimal');
    assert.equal(options.headers.get('x-room-id'), 'room-id');
    return new Response(null, { status: 201 });
  });
  const repository = new SupabaseFamilyTodoRepository(() => '');

  await assert.doesNotReject(() =>
    repository.add('room-id', {
      title: 'New task',
      assignee: null,
      priority: 'medium',
      due_date: null,
    }),
  );
  assert.equal(fetchMock.mock.callCount(), 1);
});

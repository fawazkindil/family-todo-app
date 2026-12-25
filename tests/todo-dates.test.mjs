import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let server;
let TodoTable;
let EditTodoRow;
let SupabaseFamilyTodoRepository;

before(async () => {
  server = await createServer({
    configFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });
  ({ TodoTable } = await server.ssrLoadModule('/src/components/TodoTable.tsx'));
  ({ EditTodoRow } = await server.ssrLoadModule('/src/components/EditTodoRow.tsx'));
  ({ SupabaseFamilyTodoRepository } = await server.ssrLoadModule(
    '/src/infrastructure/supabase/SupabaseFamilyTodoRepository.ts',
  ));
});

after(async () => {
  await server?.close();
});

const todo = {
  id: '1',
  room_id: 'room',
  title: 'A task',
  remark: null,
  assignee: null,
  priority: 'medium',
  due_date: null,
  completed: false,
  completed_at: null,
  archived: false,
  archived_at: null,
  created_at: '2026-12-23T12:15:00Z',
};

function renderTable(item, filter) {
  return renderToStaticMarkup(React.createElement(TodoTable, {
    todos: [item],
    filter,
    isLoading: false,
    hasError: false,
    isSaving: false,
    onToggle() {},
    onUpdate() {},
    onDelete() {},
    onArchive() {},
    onRestore() {},
    onDeleteArchived() {},
  }));
}

test('includes local creation time in task details and editing', () => {
  const expected = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    .format(new Date(todo.created_at));
  const html = renderTable(todo, 'all');
  assert.match(html, /Created: <time dateTime="2026-12-23T12:15:00Z">/);
  assert.ok(html.includes(expected));
  assert.doesNotMatch(html, /Archived:/);

  const edit = renderToStaticMarkup(React.createElement(EditTodoRow, {
    todo, onSave() {}, onCancel() {}, onToggle() {},
  }));
  assert.ok(edit.includes(expected));
});

test('includes archived time or an explicit unavailable value in details', () => {
  const archived = {
    ...todo,
    completed: true,
    completed_at: '2026-12-23T13:00:00Z',
    archived: true,
    archived_at: '2026-12-23T13:30:00Z',
  };
  const html = renderTable(archived, 'archived');
  const expected = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    .format(new Date(archived.archived_at));
  const completedExpected = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    .format(new Date(archived.completed_at));
  assert.match(html, /Completed: <time dateTime="2026-12-23T13:00:00Z">/);
  assert.ok(html.includes(completedExpected));
  assert.match(html, /Archived: <time dateTime="2026-12-23T13:30:00Z">/);
  assert.ok(html.includes(expected));
  const unavailable = renderTable({ ...archived, completed_at: null, archived_at: null }, 'archived');
  assert.match(unavailable, /Completed: Date unavailable/);
  assert.match(unavailable, /Archived: Date unavailable/);
  assert.doesNotMatch(renderTable(todo, 'all'), /Completed:/);
});

test('shows remarks and editing controls in every task state', () => {
  for (const [item, filter] of [
    [todo, 'active'],
    [{ ...todo, completed: true }, 'completed'],
    [{ ...todo, completed: true, archived: true }, 'archived'],
  ]) {
    const withRemark = { ...item, remark: 'First line\nSecond line' };
    const html = renderTable(withRemark, filter);
    assert.match(html, /<details class="task-details"><summary>/);
    assert.match(html, /class="task-remark-preview">First line\nSecond line<\/span>/);
    assert.match(html, /class="task-remark">First line\nSecond line<\/p>/);
    assert.match(html, /<dt>Assignee<\/dt>/);
    assert.match(html, /<dt>Priority<\/dt>/);
    assert.match(html, /<dt>Due<\/dt>/);
    assert.match(html, /aria-label="Edit task"/);
    const edit = renderToStaticMarkup(React.createElement(EditTodoRow, {
      todo: withRemark, onSave() {}, onCancel() {}, onToggle() {},
    }));
    assert.match(edit, /aria-label="Edit task remark"/);
    assert.match(edit, /First line\nSecond line<\/textarea>/);
    if (item.archived) assert.doesNotMatch(edit, /aria-label="Mark task as not completed"/);
  }
  assert.doesNotMatch(renderTable(todo, 'all'), /class="task-remark"/);
});

test('persists and clears the completion timestamp with the completed state', async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (input, init) => {
    requests.push({ input, init });
    return new Response(null, { status: 204 });
  };

  try {
    const repository = new SupabaseFamilyTodoRepository(() => '');
    const completedAt = '2026-12-23T13:00:00.000Z';
    await repository.toggle('room', '1', true, completedAt);
    await repository.toggle('room', '1', false, null);

    assert.deepEqual(
      requests.map(({ init }) => JSON.parse(init.body)),
      [
        { completed: true, completed_at: completedAt },
        { completed: false, completed_at: null },
      ],
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let server;
let TodoTable;
let EditTodoRow;

before(async () => {
  server = await createServer({
    configFile: false,
    server: { middlewareMode: true },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
  });
  ({ TodoTable } = await server.ssrLoadModule('/src/components/TodoTable.tsx'));
  ({ EditTodoRow } = await server.ssrLoadModule('/src/components/EditTodoRow.tsx'));
});

after(async () => {
  await server?.close();
});

const todo = {
  id: '1',
  room_id: 'room',
  title: 'A task',
  assignee: null,
  priority: 'medium',
  due_date: null,
  completed: false,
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

test('shows local creation time for active and editing tasks', () => {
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

test('shows archived time or an explicit unavailable value', () => {
  const archived = { ...todo, completed: true, archived: true, archived_at: '2026-12-23T13:30:00Z' };
  const html = renderTable(archived, 'archived');
  const expected = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    .format(new Date(archived.archived_at));
  assert.match(html, /Archived: <time dateTime="2026-12-23T13:30:00Z">/);
  assert.ok(html.includes(expected));
  assert.match(renderTable({ ...archived, archived_at: null }, 'archived'), /Archived: Date unavailable/);
});

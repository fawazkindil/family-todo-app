import { useMemo, useState } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table';
import { Archive, ArrowDown, ArrowUp, ArrowUpDown, CheckCircle2, ChevronDown, Circle, ClipboardList, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import type { Todo, TodoUpdate } from '../domain/todo';
import { EditTodoRow } from './EditTodoRow';
import { TodoDates } from './TodoDates';

type Props = {
  todos: Todo[];
  filter: 'all' | 'active' | 'completed' | 'archived';
  isLoading: boolean;
  hasError: boolean;
  isSaving: boolean;
  onToggle: (input: { id: string; completed: boolean; completedAt: string | null }) => void;
  onUpdate: (input: TodoUpdate) => Promise<void>;
  onDelete: (id: string) => void;
  onArchive: (id: string) => void;
  onRestore: (id: string) => void;
  onDeleteArchived: (id: string) => void;
};

const col = createColumnHelper<Todo>();
export function TodoTable({ todos, filter, isLoading, hasError, isSaving, onToggle, onUpdate, onDelete, onArchive, onRestore, onDeleteArchived }: Props) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  const columns = useMemo(
    () => [
      col.accessor('completed', {
        header: '',
        enableSorting: false,
        cell: (info) => (
          filter === 'archived' ? (
            <CheckCircle2 size={21} className="check-done"/>
          ) : (
          <button
            type="button"
            aria-label={info.getValue() ? 'Mark task as not completed' : 'Mark task completed'}
            className="check-button"
            onClick={() => {
              const completed = !info.getValue();
              onToggle({
                id: info.row.original.id,
                completed,
                completedAt: completed ? new Date().toISOString() : null,
              });
            }}
          >
            {info.getValue() ? (
              <CheckCircle2 size={21} className="check-done"/>
            ) : (
              <Circle size={21}/>
            )}
          </button>
          )
        ),
      }),
      col.accessor('title', {
        header: 'Task',
        cell: (info) => (
          <details className="task-details">
            <summary>
              <span className="task-summary-text">
                <span className={`task-title ${info.row.original.completed ? 'is-completed' : ''}`}>
                  {info.getValue()}
                </span>
                {info.row.original.remark && <span className="task-remark-preview">{info.row.original.remark}</span>}
              </span>
              <ChevronDown size={16} className="task-details-chevron" aria-hidden="true"/>
            </summary>
            <div className="task-details-content">
              {info.row.original.remark && <p className="task-remark">{info.row.original.remark}</p>}
              <dl className="task-metadata">
                <div><dt>Assignee</dt><dd>{info.row.original.assignee || '—'}</dd></div>
                <div><dt>Priority</dt><dd>
                  <span className={`priority-badge priority-${info.row.original.priority}`}>
                    <span aria-hidden="true"/>{info.row.original.priority}
                  </span>
                </dd></div>
                <div><dt>Due</dt><dd>{info.row.original.due_date || '—'}</dd></div>
              </dl>
              <TodoDates todo={info.row.original} />
            </div>
          </details>
        ),
      }),
      col.accessor('assignee', { header: 'Assignee' }),
      col.accessor('priority', { header: 'Priority' }),
      col.accessor('due_date', { header: 'Due' }),
      col.display({
        id: 'actions',
        cell: (info) => (
          <div className="task-actions">
            <button
              type="button"
              aria-label="Edit task"
              disabled={isSaving}
              onClick={() => setEditingId(info.row.original.id)}
              className="icon-button"
              title="Edit task"
            >
              <Pencil size={16}/>
            </button>
            {filter === 'archived' ? (
              <>
                <button
                  type="button"
                  aria-label="Restore task"
                  onClick={() => onRestore(info.row.original.id)}
                  className="icon-button"
                  title="Restore task"
                >
                  <RotateCcw size={16}/>
                </button>
                <button
                  type="button"
                  aria-label="Delete archived task"
                  onClick={() => onDeleteArchived(info.row.original.id)}
                  className="icon-button icon-button-danger"
                  title="Delete permanently"
                >
                  <Trash2 size={16}/>
                </button>
              </>
            ) : (
              <>
            {info.row.original.completed && (
              <button
                type="button"
                aria-label="Archive task"
                onClick={() => onArchive(info.row.original.id)}
                className="icon-button"
                title="Archive task"
              >
                <Archive size={16}/>
              </button>
            )}
            <button
              type="button"
              aria-label="Delete task"
              onClick={() => onDelete(info.row.original.id)}
              className="icon-button icon-button-danger"
              title="Delete task"
            >
              <Trash2 size={16}/>
            </button>
              </>
            )}
          </div>
        ),
      }),
    ],
    [filter, isSaving, onToggle, onDelete, onArchive, onRestore, onDeleteArchived]
  );

  // TanStack Table intentionally exposes mutable table functions.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: todos,
    columns,
    state: { sorting },
    initialState: { columnVisibility: { assignee: false, priority: false, due_date: false } },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (row) => row.id,
  });

  return (
    <div className="table-wrap">
      {isLoading ? (
        <p className="table-message" aria-live="polite">Loading your list...</p>
      ) : hasError ? (
        <p className="table-message">Your tasks couldn&apos;t be loaded.</p>
      ) : todos.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon"><ClipboardList size={23}/></span>
          <h3>{filter === 'archived' ? 'No archived tasks' : filter === 'completed' ? 'Nothing checked off yet' : filter === 'active' ? 'All caught up' : 'A fresh start'}</h3>
          <p>
            {filter === 'archived'
              ? 'Completed tasks you archive will stay here.'
              : filter === 'completed'
              ? 'Completed tasks will find their way here.'
              : filter === 'active'
                ? 'There are no tasks left to do right now.'
                : 'Your list is looking peaceful. Add your first task to get started.'}
          </p>
        </div>
      ) : (
        <>
        <label className="mobile-sort">
          <span>Sort by</span>
          <select
            aria-label="Sort tasks"
            value={sorting[0] ? `${sorting[0].id}:${sorting[0].desc ? 'desc' : 'asc'}` : ''}
            onChange={(event) => {
              const [id, direction] = event.target.value.split(':');
              setSorting(id ? [{ id, desc: direction === 'desc' }] : []);
            }}
          >
            <option value="">Recently added</option>
            <option value="title:asc">Task: A–Z</option>
            <option value="title:desc">Task: Z–A</option>
            <option value="assignee:asc">Assignee: A–Z</option>
            <option value="assignee:desc">Assignee: Z–A</option>
            <option value="priority:asc">Priority: A–Z</option>
            <option value="priority:desc">Priority: Z–A</option>
            <option value="due_date:asc">Due: earliest</option>
            <option value="due_date:desc">Due: latest</option>
          </select>
        </label>
        <table className="todo-table">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={header.column.getIsSorted() === 'asc' ? 'ascending' : header.column.getIsSorted() === 'desc' ? 'descending' : undefined}
                  >
                    {header.column.getCanSort() ? (
                      <>
                        <span className="mobile-header-label">{flexRender(header.column.columnDef.header, header.getContext())}</span>
                        <button type="button" className="sort-button" onClick={header.column.getToggleSortingHandler()}>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {header.column.getIsSorted() === 'asc' ? <ArrowUp size={12}/> :
                            header.column.getIsSorted() === 'desc' ? <ArrowDown size={12}/> : <ArrowUpDown size={12}/>}
                        </button>
                      </>
                    ) : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => row.original.id === editingId ? (
              <EditTodoRow
                key={row.id}
                todo={row.original}
                onSave={async (input) => {
                  await onUpdate(input);
                  setEditingId(null);
                }}
                onCancel={() => setEditingId(null)}
                onToggle={() => {
                  const completed = !row.original.completed;
                  onToggle({
                    id: row.original.id,
                    completed,
                    completedAt: completed ? new Date().toISOString() : null,
                  });
                }}
              />
            ) : (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} data-column={cell.column.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        </>
      )}
    </div>
  );
}

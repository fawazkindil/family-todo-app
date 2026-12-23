import type { Todo } from '../domain/todo';

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function TodoDates({ todo }: { todo: Todo }) {
  return (
    <span className="task-dates">
      <span>Created: <time dateTime={todo.created_at}>{dateTimeFormatter.format(new Date(todo.created_at))}</time></span>
      {todo.completed && (
        <span>
          Completed: {todo.completed_at
            ? <time dateTime={todo.completed_at}>{dateTimeFormatter.format(new Date(todo.completed_at))}</time>
            : 'Date unavailable'}
        </span>
      )}
      {todo.archived && (
        <span>
          Archived: {todo.archived_at
            ? <time dateTime={todo.archived_at}>{dateTimeFormatter.format(new Date(todo.archived_at))}</time>
            : 'Date unavailable'}
        </span>
      )}
    </span>
  );
}

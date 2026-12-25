import { useState, type FormEvent, type RefObject } from 'react';
import { Plus } from 'lucide-react';
import { getErrorMessage } from '../lib/errors';
import type { Priority, TodoInput } from '../domain/todo';

type Props = {
  isPending: boolean;
  onAdd: (input: TodoInput) => Promise<void>;
  inputRef: RefObject<HTMLInputElement | null>;
};

export function TodoForm({ isPending, onAdd, inputRef }: Props) {
  const [title, setTitle] = useState('');
  const [remark, setRemark] = useState('');
  const [assignee, setAssignee] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || isPending) return;
    setError(null);
    try {
      await onAdd({
        title: title.trim(),
        remark: remark.trim() || null,
        assignee: assignee.trim() || null,
        priority,
        due_date: dueDate || null,
      });
      setTitle('');
      setRemark('');
      setAssignee('');
      setDueDate('');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not add task. Please try again.'));
    }
  };

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="todo-form">
      <label className="field">
        <span className="field-label">What needs doing?</span>
        <input
          ref={inputRef}
          placeholder="e.g. Pick up groceries"
          disabled={isPending}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className="field">
        <span className="field-label">Remark <span className="optional">Optional</span></span>
        <textarea
          placeholder="Add a note"
          rows={2}
          disabled={isPending}
          value={remark}
          onChange={(event) => setRemark(event.target.value)}
        />
      </label>
      <label className="field">
        <span className="field-label">Assignee <span className="optional">Optional</span></span>
        <input
          placeholder="Who's on it?"
          disabled={isPending}
          value={assignee}
          onChange={(event) => setAssignee(event.target.value)}
        />
      </label>
      <div className="todo-form-row">
        <label className="field">
          <span className="field-label">Priority</span>
          <select
            disabled={isPending}
            value={priority}
            onChange={(event) => setPriority(event.target.value as Priority)}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">Due date</span>
          <input
            type="date"
            disabled={isPending}
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
          />
        </label>
      </div>
      <button
        type="submit"
        disabled={isPending || !title.trim()}
        className="button button-primary button-wide"
      >
        <Plus size={17}/> {isPending ? 'Adding task...' : 'Add to list'}
      </button>
      {error && <p role="alert" className="form-error">{error}</p>}
    </form>
  );
}

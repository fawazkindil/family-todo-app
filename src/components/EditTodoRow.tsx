import { useState } from 'react';
import { Check, CheckCircle2, Circle, X } from 'lucide-react';
import { getErrorMessage } from '../lib/errors';
import type { Priority, Todo, TodoUpdate } from '../domain/todo';
import { TodoDates } from './TodoDates';

type Props = {
  todo: Todo;
  onSave: (input: TodoUpdate) => Promise<void>;
  onCancel: () => void;
  onToggle: () => void;
};

export function EditTodoRow({ todo, onSave, onCancel, onToggle }: Props) {
  const [title, setTitle] = useState(todo.title);
  const [remark, setRemark] = useState(todo.remark ?? '');
  const [assignee, setAssignee] = useState(todo.assignee ?? '');
  const [priority, setPriority] = useState(todo.priority);
  const [dueDate, setDueDate] = useState(todo.due_date ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!title.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({
        id: todo.id,
        title: title.trim(),
        remark: remark.trim() || null,
        assignee: assignee.trim() || null,
        priority,
        due_date: dueDate || null,
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save task. Please try again.'));
      setSaving(false);
    }
  };

  return (
    <>
      <tr className="edit-row">
        <td data-column="completed">
          {todo.archived ? <CheckCircle2 size={21} className="check-done"/> : (
            <button type="button" aria-label={todo.completed ? 'Mark task as not completed' : 'Mark task completed'} className="check-button" onClick={onToggle} disabled={saving}>
              {todo.completed ? <CheckCircle2 size={21} className="check-done"/> : <Circle size={21}/>}
            </button>
          )}
        </td>
        <td data-column="title">
          <input aria-label="Edit task title" className="edit-input" disabled={saving}
            value={title} onChange={(event) => setTitle(event.target.value)} />
          <textarea aria-label="Edit task remark" className="edit-input edit-remark" rows={2} disabled={saving}
            placeholder="Add a note" value={remark} onChange={(event) => setRemark(event.target.value)} />
          <div className="edit-fields">
            <label>
              <span>Assignee</span>
              <input aria-label="Edit task assignee" className="edit-input" disabled={saving}
                value={assignee} onChange={(event) => setAssignee(event.target.value)} />
            </label>
            <label>
              <span>Priority</span>
              <select aria-label="Edit task priority" className="edit-input" value={priority} disabled={saving}
                onChange={(event) => setPriority(event.target.value as Priority)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <label>
              <span>Due date</span>
              <input type="date" aria-label="Edit task due date" className="edit-input" disabled={saving}
                value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
            </label>
          </div>
          <TodoDates todo={todo} />
        </td>
        <td data-column="actions">
          <div className="task-actions">
            <button type="button" aria-label="Save task" disabled={!title.trim() || saving}
              onClick={() => void save()} className="icon-button icon-button-save" title="Save task">
              <Check size={16}/>
            </button>
            <button type="button" aria-label="Cancel editing" disabled={saving} onClick={onCancel}
              className="icon-button" title="Cancel editing">
              <X size={16}/>
            </button>
          </div>
        </td>
      </tr>
      {error && <tr className="edit-error-row"><td colSpan={3} role="alert" className="form-error">{error}</td></tr>}
    </>
  );
}

export type Priority = 'low' | 'medium' | 'high';

export type Todo = {
  id: string;
  room_id: string;
  title: string;
  assignee: string | null;
  priority: Priority;
  due_date: string | null;
  completed: boolean;
  completed_at: string | null;
  archived: boolean;
  archived_at: string | null;
  created_at: string;
};

export type TodoInput = Pick<Todo, 'title' | 'assignee' | 'priority' | 'due_date'>;
export type TodoUpdate = TodoInput & Pick<Todo, 'id'>;

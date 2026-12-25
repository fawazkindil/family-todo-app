import { useEffect, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appContainer } from '../application/container';
import type { Todo, TodoInput, TodoUpdate } from '../domain/todo';

export function useRoomTodos(roomId: string, pinVersion: number) {
  const queryClient = useQueryClient();
  const queryKey = useMemo(
    () => ['todos', roomId, pinVersion] as const,
    [roomId, pinVersion],
  );
  const statusQuery = useQuery({
    queryKey: ['room-status', roomId],
    queryFn: () => appContainer.roomUseCases.getStatus(roomId),
    enabled: Boolean(roomId),
  });

  const todosQuery = useQuery({
    queryKey,
    queryFn: (): Promise<Todo[]> => appContainer.todoUseCases.listActive(roomId),
    enabled: Boolean(roomId) && statusQuery.data?.exists === true,
    refetchInterval: statusQuery.data?.requiresPin ? 15000 : false,
  });

  const archivedTodosQuery = useQuery({
    queryKey: [...queryKey, 'archived'] as const,
    queryFn: (): Promise<Todo[]> => appContainer.todoUseCases.listArchived(roomId),
    enabled: Boolean(roomId) && statusQuery.data?.exists === true,
  });

  useEffect(() => {
    if (!roomId || !statusQuery.data?.exists || statusQuery.data.requiresPin) return;
    return appContainer.realtime.subscribe(roomId, () => {
      void queryClient.invalidateQueries({ queryKey });
    });
  }, [
    queryClient,
    queryKey,
    roomId,
    statusQuery.data?.exists,
    statusQuery.data?.requiresPin,
  ]);

  const addTodo = useMutation({
    mutationFn: (input: TodoInput) => appContainer.todoUseCases.add(roomId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const toggleTodo = useMutation({
    mutationFn: ({ id, completed, completedAt }: { id: string; completed: boolean; completedAt: string | null }) =>
      appContainer.todoUseCases.toggle(roomId, id, completed, completedAt),
    onMutate: async ({ id, completed, completedAt }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Todo[]>(queryKey);
      queryClient.setQueryData<Todo[]>(queryKey, (old) =>
        (old ?? []).map((item) => (item.id === id ? { ...item, completed, completed_at: completedAt } : item))
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(queryKey, ctx.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const updateTodo = useMutation({
    mutationFn: (input: TodoUpdate) => appContainer.todoUseCases.update(roomId, input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey });
      const archivedKey = [...queryKey, 'archived'] as const;
      const previous = queryClient.getQueryData<Todo[]>(queryKey);
      const previousArchived = queryClient.getQueryData<Todo[]>(archivedKey);
      const updateItems = (old: Todo[]) =>
        old.map((item) =>
          item.id === input.id
            ? {
                ...item,
                title: input.title,
                remark: input.remark,
                assignee: input.assignee,
                priority: input.priority,
                due_date: input.due_date,
              }
            : item
        );
      if (previous) queryClient.setQueryData(queryKey, updateItems(previous));
      if (previousArchived) queryClient.setQueryData(archivedKey, updateItems(previousArchived));
      return { previous, previousArchived };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(queryKey, ctx.previous);
      }
      if (ctx?.previousArchived) {
        queryClient.setQueryData([...queryKey, 'archived'], ctx.previousArchived);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const deleteTodo = useMutation({
    mutationFn: (id: string) => appContainer.todoUseCases.delete(roomId, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const clearCompleted = useMutation({
    mutationFn: () => appContainer.todoUseCases.clearCompleted(roomId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const archiveTodo = useMutation({
    mutationFn: (id: string) => appContainer.todoUseCases.archive(roomId, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: [...queryKey, 'archived'] });
    },
  });

  const restoreTodo = useMutation({
    mutationFn: (id: string) => appContainer.todoUseCases.restore(roomId, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: [...queryKey, 'archived'] });
    },
  });

  const deleteArchivedTodo = useMutation({
    mutationFn: (id: string) => appContainer.todoUseCases.deleteArchived(roomId, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...queryKey, 'archived'] });
    },
  });

  return {
    status: statusQuery.data,
    statusLoading: statusQuery.isLoading,
    statusError: statusQuery.error,
    refetchStatus: statusQuery.refetch,
    todos: todosQuery.data ?? [],
    archivedTodos: archivedTodosQuery.data ?? [],
    isLoading: todosQuery.isLoading,
    isArchivedLoading: archivedTodosQuery.isLoading,
    error: todosQuery.error,
    refetch: todosQuery.refetch,
    addTodo,
    toggleTodo,
    updateTodo,
    deleteTodo,
    clearCompleted,
    archiveTodo,
    restoreTodo,
    deleteArchivedTodo,
  };
}
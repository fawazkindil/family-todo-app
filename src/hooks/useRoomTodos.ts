import { useEffect, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  baseSupabase,
  createRoomClient,
} from '../lib/supabase';
import type { Todo, TodoInput, TodoUpdate } from '../lib/todo';

export function useRoomTodos(roomId: string, pinVersion: number) {
  const queryClient = useQueryClient();
  const queryKey = useMemo(
    () => ['todos', roomId, pinVersion] as const,
    [roomId, pinVersion],
  );
  const client = useMemo(() => {
    void pinVersion;
    return createRoomClient(roomId);
  }, [roomId, pinVersion]);

  const statusQuery = useQuery({
    queryKey: ['room-status', roomId],
    queryFn: async () => {
      const { data, error } = await baseSupabase.rpc('get_room_status', {
        target_room: roomId,
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : null;
      return {
        exists: Boolean(row?.exists_flag),
        requiresPin: Boolean(row?.requires_pin),
      };
    },
    enabled: Boolean(roomId),
  });

  const todosQuery = useQuery({
    queryKey,
    queryFn: async (): Promise<Todo[]> => {
      const { data, error } = await client
        .from('todos')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data ?? []) as Todo[];
    },
    enabled: Boolean(roomId) && statusQuery.data?.exists === true,
    refetchInterval: statusQuery.data?.requiresPin ? 15000 : false,
  });

  useEffect(() => {
    if (!roomId || !statusQuery.data?.exists || statusQuery.data.requiresPin) return;

    const channel = client
      .channel(`room-todos-${roomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'todos',
          filter: `room_id=eq.${roomId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey });
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [
    client,
    queryClient,
    queryKey,
    roomId,
    statusQuery.data?.exists,
    statusQuery.data?.requiresPin,
  ]);

  const addTodo = useMutation({
    mutationFn: async (input: TodoInput) => {
      const { error } = await client.from('todos').insert({
        room_id: roomId,
        title: input.title,
        assignee: input.assignee,
        priority: input.priority,
        due_date: input.due_date,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const toggleTodo = useMutation({
    mutationFn: async ({ id, completed }: { id: string; completed: boolean }) => {
      const { error } = await client.from('todos').update({ completed }).eq('id', id);
      if (error) throw error;
    },
    onMutate: async ({ id, completed }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Todo[]>(queryKey);
      queryClient.setQueryData<Todo[]>(queryKey, (old) =>
        (old ?? []).map((item) => (item.id === id ? { ...item, completed } : item))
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
    mutationFn: async ({
      id,
      title,
      assignee,
      priority,
      due_date,
    }: TodoUpdate) => {
      const { error } = await client
        .from('todos')
        .update({ title, assignee, priority, due_date })
        .eq('id', id);
      if (error) throw error;
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Todo[]>(queryKey);
      queryClient.setQueryData<Todo[]>(queryKey, (old) =>
        (old ?? []).map((item) =>
          item.id === input.id
            ? {
                ...item,
                title: input.title,
                assignee: input.assignee,
                priority: input.priority,
                due_date: input.due_date,
              }
            : item
        )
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

  const deleteTodo = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await client.from('todos').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const clearCompleted = useMutation({
    mutationFn: async () => {
      const { error } = await client
        .from('todos')
        .delete()
        .eq('room_id', roomId)
        .eq('completed', true);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  return {
    status: statusQuery.data,
    statusLoading: statusQuery.isLoading,
    statusError: statusQuery.error,
    refetchStatus: statusQuery.refetch,
    todos: todosQuery.data ?? [],
    isLoading: todosQuery.isLoading,
    error: todosQuery.error,
    refetch: todosQuery.refetch,
    addTodo,
    toggleTodo,
    updateTodo,
    deleteTodo,
    clearCompleted,
  };
}
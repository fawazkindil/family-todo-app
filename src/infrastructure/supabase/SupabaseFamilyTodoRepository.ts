import type { RoomRepository, TodoRepository } from '../../application/ports';
import type { RoomStatus } from '../../domain/room';
import type { Todo, TodoInput, TodoUpdate } from '../../domain/todo';

async function checkResponse(response: Response): Promise<void> {
  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const body = await response.json() as { message?: string };
      if (body.message) message = body.message;
    } catch {
      // Keep the status-based fallback when the proxy has no JSON error body.
    }
    throw new Error(message);
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  await checkResponse(response);
  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}

export class SupabaseFamilyTodoRepository implements RoomRepository, TodoRepository {
  private readonly getSavedPin: (roomId: string) => string;

  constructor(getSavedPin: (roomId: string) => string) {
    this.getSavedPin = getSavedPin;
  }

  private request(path: string, init: RequestInit = {}, roomId?: string): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    if (init.body) headers.set('Content-Type', 'application/json');
    if (roomId) {
      headers.set('x-room-id', roomId);
      const pin = this.getSavedPin(roomId);
      if (pin) headers.set('x-room-pin', pin);
    }
    return fetch(`/api/rest/v1${path}`, { ...init, headers });
  }

  private rpc<T>(name: string, body: object): Promise<T> {
    return this.request(`/rpc/${name}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }).then((response) => parseResponse<T>(response));
  }

  async getStatus(roomId: string): Promise<RoomStatus> {
    const data = await this.rpc<Array<{ exists_flag: boolean; requires_pin: boolean }>>(
      'get_room_status',
      { target_room: roomId },
    );
    const row = data[0] ?? null;
    return {
      exists: Boolean(row?.exists_flag),
      requiresPin: Boolean(row?.requires_pin),
    };
  }

  async create(pin: string | null): Promise<string> {
    const data = await this.rpc<string>('create_room', { optional_pin: pin });
    return String(data);
  }

  async getNames(roomIds: string[]): Promise<Record<string, string>> {
    const validRoomIds = roomIds.filter((id) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id),
    );
    if (validRoomIds.length === 0) return {};
    const data = await this.rpc<{ room_id: string; name: string }[]>(
      'get_room_names',
      { target_rooms: validRoomIds },
    );
    return Object.fromEntries(
      data.map(({ room_id, name }) => [room_id, name]),
    );
  }

  async setName(roomId: string, name: string): Promise<void> {
    await this.rpc<unknown>('set_room_name', { target_room: roomId, room_name: name });
  }

  async listActive(roomId: string): Promise<Todo[]> {
    const params = new URLSearchParams({
      select: '*',
      room_id: `eq.${roomId}`,
      archived: 'eq.false',
      order: 'created_at.desc',
    });
    return parseResponse(await this.request(`/todos?${params}`, {}, roomId));
  }

  async listArchived(roomId: string): Promise<Todo[]> {
    const params = new URLSearchParams({
      select: '*',
      room_id: `eq.${roomId}`,
      archived: 'eq.true',
      order: 'archived_at.desc',
    });
    return parseResponse(await this.request(`/todos?${params}`, {}, roomId));
  }

  async add(roomId: string, input: TodoInput): Promise<void> {
    await checkResponse(await this.request('/todos', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
      room_id: roomId, title: input.title, remark: input.remark, assignee: input.assignee,
      priority: input.priority, due_date: input.due_date,
      }),
    }, roomId));
  }

  async toggle(roomId: string, id: string, completed: boolean, completedAt: string | null): Promise<void> {
    await checkResponse(await this.request(`/todos?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ completed, completed_at: completedAt }),
    }, roomId));
  }

  async update(roomId: string, input: TodoUpdate): Promise<void> {
    await checkResponse(await this.request(`/todos?id=eq.${encodeURIComponent(input.id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        title: input.title, remark: input.remark, assignee: input.assignee, priority: input.priority, due_date: input.due_date,
      }),
    }, roomId));
  }

  async delete(roomId: string, id: string): Promise<void> {
    await checkResponse(await this.request(`/todos?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }, roomId));
  }

  async archive(roomId: string, id: string): Promise<void> {
    await checkResponse(await this.request(
      `/todos?id=eq.${encodeURIComponent(id)}&completed=eq.true&archived=eq.false`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ archived: true, archived_at: new Date().toISOString() }),
      },
      roomId,
    ));
  }

  async clearCompleted(roomId: string): Promise<void> {
    await checkResponse(await this.request(
      `/todos?room_id=eq.${encodeURIComponent(roomId)}&completed=eq.true&archived=eq.false`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ archived: true, archived_at: new Date().toISOString() }),
      },
      roomId,
    ));
  }

  async restore(roomId: string, id: string): Promise<void> {
    await checkResponse(await this.request(`/todos?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ archived: false, archived_at: null }),
    }, roomId));
  }

  async deleteArchived(roomId: string, id: string): Promise<void> {
    await checkResponse(await this.request(
      `/todos?id=eq.${encodeURIComponent(id)}&archived=eq.true`,
      { method: 'DELETE' },
      roomId,
    ));
  }
}

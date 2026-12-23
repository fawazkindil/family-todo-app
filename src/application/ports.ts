import type { RoomStatus } from '../domain/room';
import type { Todo, TodoInput, TodoUpdate } from '../domain/todo';

export interface RoomRepository {
  getStatus(roomId: string): Promise<RoomStatus>;
  create(pin: string | null): Promise<string>;
  getNames(roomIds: string[]): Promise<Record<string, string>>;
  setName(roomId: string, name: string): Promise<void>;
}

export interface TodoRepository {
  listActive(roomId: string): Promise<Todo[]>;
  listArchived(roomId: string): Promise<Todo[]>;
  add(roomId: string, input: TodoInput): Promise<void>;
  toggle(roomId: string, id: string, completed: boolean, completedAt: string | null): Promise<void>;
  update(roomId: string, input: TodoUpdate): Promise<void>;
  delete(roomId: string, id: string): Promise<void>;
  archive(roomId: string, id: string): Promise<void>;
  clearCompleted(roomId: string): Promise<void>;
  restore(roomId: string, id: string): Promise<void>;
  deleteArchived(roomId: string, id: string): Promise<void>;
}

export interface RoomStorage {
  getPin(roomId: string): string;
  setPin(roomId: string, pin: string): void;
  getRecentRooms(): string[];
  recordRecentRoom(roomId: string): void;
}

export interface RealtimeGateway {
  subscribe(roomId: string, onChange: () => void): () => void;
}

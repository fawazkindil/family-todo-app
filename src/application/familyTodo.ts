import type { RoomRepository, RoomStorage, TodoRepository } from './ports';
import type { TodoInput, TodoUpdate } from '../domain/todo';

export class RoomUseCases {
  private readonly rooms: RoomRepository;
  private readonly storage: RoomStorage;

  constructor(rooms: RoomRepository, storage: RoomStorage) {
    this.rooms = rooms;
    this.storage = storage;
  }

  getStatus(roomId: string) {
    return this.rooms.getStatus(roomId);
  }

  getRecentRooms() {
    return this.storage.getRecentRooms();
  }

  async createRoom(name: string, pin: string) {
    const roomId = await this.rooms.create(pin.trim() || null);
    this.storage.recordRecentRoom(roomId);
    if (pin.trim()) this.storage.setPin(roomId, pin);
    await this.rooms.setName(roomId, name.trim());
    return roomId;
  }

  getNames(roomIds: string[]) {
    return this.rooms.getNames(roomIds);
  }

  renameRoom(roomId: string, name: string) {
    return this.rooms.setName(roomId, name.trim());
  }

  getSavedPin(roomId: string) {
    return this.storage.getPin(roomId);
  }

  savePin(roomId: string, pin: string) {
    this.storage.setPin(roomId, pin);
  }

  recordRecentRoom(roomId: string) {
    this.storage.recordRecentRoom(roomId);
  }
}

export class TodoUseCases {
  private readonly todos: TodoRepository;

  constructor(todos: TodoRepository) {
    this.todos = todos;
  }

  listActive(roomId: string) {
    return this.todos.listActive(roomId);
  }

  listArchived(roomId: string) {
    return this.todos.listArchived(roomId);
  }

  add(roomId: string, input: TodoInput) {
    return this.todos.add(roomId, input);
  }

  toggle(roomId: string, id: string, completed: boolean, completedAt: string | null) {
    return this.todos.toggle(roomId, id, completed, completedAt);
  }

  update(roomId: string, input: TodoUpdate) {
    return this.todos.update(roomId, input);
  }

  delete(roomId: string, id: string) {
    return this.todos.delete(roomId, id);
  }

  archive(roomId: string, id: string) {
    return this.todos.archive(roomId, id);
  }

  clearCompleted(roomId: string) {
    return this.todos.clearCompleted(roomId);
  }

  restore(roomId: string, id: string) {
    return this.todos.restore(roomId, id);
  }

  deleteArchived(roomId: string, id: string) {
    return this.todos.deleteArchived(roomId, id);
  }
}

import type { RoomStorage } from '../../application/ports';

export const MAX_ROOM_NAME_LENGTH = 80;

export class BrowserRoomStorage implements RoomStorage {
  private readonly pinStorageKey = (roomId: string) => `family_todo_pin_${roomId}`;
  private readonly recentRoomsKey = 'family_todo_recent_rooms';

  getPin(roomId: string): string {
    return localStorage.getItem(this.pinStorageKey(roomId)) ?? '';
  }

  setPin(roomId: string, pin: string): void {
    if (pin.trim()) localStorage.setItem(this.pinStorageKey(roomId), pin.trim());
    else localStorage.removeItem(this.pinStorageKey(roomId));
  }

  getRecentRooms(): string[] {
    try {
      const raw = localStorage.getItem(this.recentRoomsKey);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
    } catch {
      return [];
    }
  }

  recordRecentRoom(roomId: string): void {
    const existing = this.getRecentRooms().filter((id) => id !== roomId);
    localStorage.setItem(this.recentRoomsKey, JSON.stringify([roomId, ...existing].slice(0, 10)));
  }
}

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const proxyUrl = new URL('/api/', window.location.origin).href;
const proxyKey = 'sb_publishable_proxy';

// Base client for RPCs that do not need a per-room PIN header
export const baseSupabase: SupabaseClient = createClient(proxyUrl, proxyKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const pinStorageKey = (roomId: string) => `family_todo_pin_${roomId}`;
const recentRoomsKey = 'family_todo_recent_rooms';
export const MAX_ROOM_NAME_LENGTH = 80;

export function getSavedPin(roomId: string): string {
  return localStorage.getItem(pinStorageKey(roomId)) ?? '';
}

export function setSavedPin(roomId: string, pin: string): void {
  if (pin.trim()) {
    localStorage.setItem(pinStorageKey(roomId), pin.trim());
  } else {
    localStorage.removeItem(pinStorageKey(roomId));
  }
}

export function getRecentRooms(): string[] {
  try {
    const raw = localStorage.getItem(recentRoomsKey);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function recordRecentRoom(roomId: string): void {
  const existing = getRecentRooms().filter((id) => id !== roomId);
  localStorage.setItem(recentRoomsKey, JSON.stringify([roomId, ...existing].slice(0, 10)));
}

export async function setRoomName(roomId: string, name: string): Promise<void> {
  const { error } = await baseSupabase.rpc('set_room_name', {
    target_room: roomId,
    room_name: name,
  });
  if (error) throw error;
}

export async function getRoomNames(roomIds: string[]): Promise<Record<string, string>> {
  const validRoomIds = roomIds.filter((id) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id),
  );
  if (validRoomIds.length === 0) return {};

  const { data, error } = await baseSupabase.rpc('get_room_names', {
    target_rooms: validRoomIds,
  });
  if (error) throw error;

  return Object.fromEntries(
    (data as { room_id: string; name: string }[]).map(({ room_id, name }) => [room_id, name]),
  );
}

const roomClients = new Map<string, SupabaseClient>();

export function createRoomClient(roomId: string): SupabaseClient {
  const pin = getSavedPin(roomId);
  const cacheKey = `${roomId}:${pin}`;
  const cachedClient = roomClients.get(cacheKey);
  if (cachedClient) return cachedClient;

  if (!pin) return baseSupabase;

  const client = createClient(proxyUrl, proxyKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { 'x-room-pin': pin },
    },
  });
  roomClients.set(cacheKey, client);
  return client;
}
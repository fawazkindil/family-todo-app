import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const configuredUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const configuredKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ??
  (import.meta.env.VITE_SUPABASE_KEY as string | undefined);

if (!configuredUrl || !configuredKey) {
  throw new Error(
    'Missing Supabase configuration. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
  );
}

const supabaseUrl = configuredUrl;
const supabaseAnonKey = configuredKey;

// Base client for RPCs that do not need a per-room PIN header
export const baseSupabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey);

const pinStorageKey = (roomId: string) => `family_todo_pin_${roomId}`;
const recentRoomsKey = 'family_todo_recent_rooms';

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

const roomClients = new Map<string, SupabaseClient>();

export function createRoomClient(roomId: string): SupabaseClient {
  const pin = getSavedPin(roomId);
  const cacheKey = `${roomId}:${pin}`;
  const cachedClient = roomClients.get(cacheKey);
  if (cachedClient) return cachedClient;

  if (!pin) return baseSupabase;

  const client = createClient(supabaseUrl, supabaseAnonKey, {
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
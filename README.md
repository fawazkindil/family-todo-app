# Shared Family Todo

A React/Vite PWA for shared task rooms backed by Supabase.

Create a room and share its link with your family. In a room, add and edit
tasks, filter or sort the list, and mark tasks complete. The room summary
shows the total, remaining, and completed task counts.

## Development

1. Install dependencies with `npm install`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`.
   The key must be a publishable/anon key, never a service-role key.
3. Run `npm run dev`. Use `npm run lint` and `npm run build` to validate changes.

The backend must provide a `todos` table and the `create_room(optional_pin)` and
`get_room_status(target_room)` RPCs expected by the app. Link-only rooms use
Supabase Realtime; PIN-protected rooms poll for changes. PINs are stored in the
browser's local storage.

Database grants alone do not secure rooms. Before applying the included
permissions migration, verify that row-level security is enabled and that
the database policies enforce the intended room and PIN access for every
operation. The migration does not create those policies.

## Code structure

- `src/pages` coordinates the routes and room-level UI.
- `src/components` contains the task form, table, and inline editing row.
- `src/hooks/useRoomTodos.ts` manages Supabase queries, mutations, and cache updates.
- `src/lib` contains shared task types, error handling, and Supabase setup.

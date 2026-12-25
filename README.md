# Shared Family Todo

A React/Vite PWA for shared task rooms backed by Supabase.

Create a room and share its link with your family. In a room, add and edit
tasks (including completed and archived tasks), add optional remarks, filter
or sort the list, and mark tasks complete. Select a task to expand its details
and timestamps; select it again to collapse them. The room summary
shows the total, remaining, and completed task counts. Each task shows its
creation date and time; completed tasks show when they were completed, and
archived tasks show when they were archived. Dates and times use the viewer's
local timezone. Reopening a completed task clears its completion time.
Restoring a task clears its archive date, and archiving it again records a new one.

## Development

1. Install dependencies with `npm install`.
2. Copy `.dev.vars.example` to `.dev.vars` and set `SUPABASE_URL` and
   `SUPABASE_ANON_KEY`. Use a Supabase publishable key, never a service-role
   or secret key. Do not commit `.dev.vars`.
3. Run `npm run build` once to generate the static assets Wrangler needs.
4. Run `npm run dev:api` and `npm run dev` in separate terminals. Vite proxies
   API and realtime requests to the local Worker.
5. Use `npm test`, `npm run lint`, and `npm run build` to validate changes.

The backend must provide a `todos` table and the `create_room(optional_pin)` and
`get_room_status(target_room)` RPCs expected by the app. Link-only rooms use
Supabase Realtime via the Worker; PIN-protected rooms poll for changes. PINs are
stored in the browser's local storage.

Apply the migrations in `supabase/migrations` to enable the included database
permissions and shared room-name RPCs. Room names are saved in Supabase and
shown for recently visited rooms on the homepage. You can edit a room's name
from its room page. The current room-name RPCs allow anyone with the room ID
to read or change its name; the room PIN does not protect room names.
Apply `20261225180000_add_todo_remark.sql` before deploying the remark feature.

The `todos` table must have row-level security enabled and a policy that calls
`public.can_access_room(room_id)` for reads and writes. Deploy the app and
Worker changes before applying
`20261225171000_bind_todo_access_to_request_room.sql`: it makes that helper
require an `x-room-id` header matching each row's room, preventing an
unfiltered request from reading or changing tasks across link-only rooms.
PIN-protected rooms also require the matching `x-room-pin`.

Room UUIDs are bearer capabilities: anyone who obtains a room link can access
that room. The public browser app cannot securely distinguish its own requests
from direct API requests, so room isolation is enforced by Supabase RLS rather
than by hiding the Worker endpoint. Do not treat CORS, the publishable key, or
an app-embedded token as authentication. The room-name RPCs likewise allow
reading or changing a name when the caller knows its UUID.

## Cloudflare Workers deployment

The Wrangler configuration serves `dist` as a single-page application, so
direct room links work without a `_redirects` rewrite. In Workers Builds, set:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`

Under the Worker's **Settings > Variables and Secrets**, add `SUPABASE_URL` as
a runtime variable and `SUPABASE_ANON_KEY` as a runtime secret. The latter must
be a Supabase publishable key (`sb_publishable_...`), not a service-role or
secret key. The `VITE_SUPABASE_*` build variables are no longer needed.
If the app reports that the task service is not configured, its error identifies
the missing or invalid runtime setting without displaying its value. Update the
Worker's runtime settings and select **Deploy** in Cloudflare.

The Worker adds the publishable key to allowed Supabase requests and sends
realtime change notifications without forwarding its key to the browser. The
proxy is public and does not replace RLS. Apply suitable rate limits to the
public API and realtime endpoint.

The Wrangler configuration preserves dashboard-managed variables and enables
the app's `workers.dev` URL. Preview URLs remain disabled. Review your
Cloudflare routes and bindings before deploying.

## Code structure

- `src/pages` coordinates the routes and room-level UI.
- `src/components` contains the task form, table, and inline editing row.
- `src/hooks/useRoomTodos.ts` manages React Query state and cache updates.
- `src/domain` contains framework-independent application models.
- `src/application` defines repository ports and room/todo use cases.
- `src/infrastructure` adapts browser storage, realtime, and Supabase access.
- `worker/domain` contains Worker configuration and HTTP domain types.
- `worker/application` contains route policy and request use cases.
- `worker/infrastructure/supabase` validates configuration and implements REST/realtime adapters.
- `worker/presentation` contains the Cloudflare Worker entrypoint.
- `src/lib` contains shared task types, error handling, and Supabase setup.

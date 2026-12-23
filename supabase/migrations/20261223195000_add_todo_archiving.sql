alter table public.todos
  add column if not exists archived boolean not null default false,
  add column if not exists archived_at timestamptz;

update public.todos
set archived = false
where archived is null;

create index if not exists todos_room_archived_idx
  on public.todos (room_id, archived, created_at desc);

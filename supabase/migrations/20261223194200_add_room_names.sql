create table if not exists public.room_names (
  room_id uuid primary key,
  name text not null check (
    char_length(name) between 1 and 80
    and name = btrim(name)
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.room_names enable row level security;
revoke all on table public.room_names from anon, authenticated;
grant usage on schema public to anon;

create or replace function public.set_room_name(target_room uuid, room_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if target_room is null then
    raise exception 'A room ID is required.';
  end if;
  if room_name is null
    or pg_catalog.char_length(pg_catalog.btrim(room_name)) not between 1 and 80 then
    raise exception 'Room names must be between 1 and 80 characters.';
  end if;

  insert into public.room_names (room_id, name)
  values (target_room, pg_catalog.btrim(room_name))
  on conflict (room_id) do update
  set name = excluded.name,
      updated_at = pg_catalog.now();
end;
$function$;

create or replace function public.get_room_names(target_rooms uuid[])
returns table (room_id uuid, name text)
language sql
security definer
set search_path = ''
as $function$
  select stored.room_id, stored.name
  from public.room_names as stored
  where stored.room_id = any(target_rooms);
$function$;

revoke all on function public.set_room_name(uuid, text) from public, anon, authenticated;
revoke all on function public.get_room_names(uuid[]) from public, anon, authenticated;
grant execute on function public.set_room_name(uuid, text) to anon;
grant execute on function public.get_room_names(uuid[]) to anon;

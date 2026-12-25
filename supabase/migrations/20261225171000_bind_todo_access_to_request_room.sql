create or replace function public.can_access_room(target_room uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select target_room is not null
    and target_room::text = pg_catalog.lower(coalesce(
      nullif(pg_catalog.current_setting('request.headers', true), '')::pg_catalog.jsonb ->> 'x-room-id',
      ''
    ))
    and exists (
      select 1
      from public.rooms as r
      where r.id = target_room
        and (
          r.pin_hash is null
          or (
            public.get_request_pin() is not null
            and r.pin_hash = extensions.crypt(public.get_request_pin(), r.pin_hash)
          )
        )
    );
$function$;

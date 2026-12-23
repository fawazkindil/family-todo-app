-- Allow the anonymous app client to use the existing room access policies.
grant usage on schema public to anon;
grant select, insert, update, delete on table public.todos to anon;

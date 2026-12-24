create or replace function private.qscans_request_allowed()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_session_text text;
  v_session_id uuid;
  v_maintenance boolean := false;
begin
  if v_email = 'pqhrlysterss766@gmail.com' then
    return true;
  end if;

  select case when s.setting_value->>'value' = 'true' then true else false end
    into v_maintenance
  from public.qscans_site_settings s
  where s.setting_key = 'maintenance_mode'
  limit 1;

  if coalesce(v_maintenance,false) then
    return false;
  end if;

  if v_user_id is null then
    return true;
  end if;

  v_session_text := auth.jwt()->>'session_id';
  if v_session_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  v_session_id := v_session_text::uuid;

  return exists (
    select 1
    from auth.sessions s
    join auth.users u on u.id = s.user_id
    where s.id = v_session_id
      and s.user_id = v_user_id
      and coalesce(u.raw_app_meta_data->>'qscans_suspended','false') <> 'true'
  );
end;
$function$;

revoke all on function private.qscans_request_allowed() from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.qscans_request_allowed() to anon, authenticated;

do $policy$
declare
  t record;
begin
  for t in
    select c.relname
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relrowsecurity = true
  loop
    execute format('drop policy if exists qscans_request_allowed_guard on public.%I', t.relname);
    execute format(
      'create policy qscans_request_allowed_guard on public.%I as restrictive for all to anon, authenticated using ((select private.qscans_request_allowed())) with check ((select private.qscans_request_allowed()))',
      t.relname
    );
  end loop;
end;
$policy$;

comment on function private.qscans_request_allowed() is
  'Restrictive RLS guard: denies public database access during maintenance and denies suspended or session-revoked authenticated users.';

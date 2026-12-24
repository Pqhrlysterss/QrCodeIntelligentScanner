do $$
begin
  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='storage' and c.relname='objects' and c.relrowsecurity=true
  ) then
    drop policy if exists qscans_request_allowed_guard on storage.objects;
    create policy qscans_request_allowed_guard
      on storage.objects as restrictive
      for all to anon, authenticated
      using ((select private.qscans_request_allowed()))
      with check ((select private.qscans_request_allowed()));
  end if;
end $$;

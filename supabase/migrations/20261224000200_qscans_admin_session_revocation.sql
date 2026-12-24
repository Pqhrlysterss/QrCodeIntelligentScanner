create or replace function public.qscans_admin_revoke_sessions(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  revoked_count integer;
begin
  delete from auth.sessions
  where user_id = p_user_id;
  get diagnostics revoked_count = row_count;
  return revoked_count;
end;
$$;

revoke all on function public.qscans_admin_revoke_sessions(uuid) from public, anon, authenticated;
grant execute on function public.qscans_admin_revoke_sessions(uuid) to service_role;

comment on function public.qscans_admin_revoke_sessions(uuid) is
  'Server-only helper for the QScans owner control API to revoke refresh sessions when an account is suspended.';

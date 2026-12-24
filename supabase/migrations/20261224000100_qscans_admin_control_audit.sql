create table if not exists public.qscans_admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_email text not null,
  action text not null,
  target_user_id uuid references auth.users(id) on delete set null,
  target_email text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists qscans_admin_audit_created_idx
  on public.qscans_admin_audit_logs (created_at desc);
create index if not exists qscans_admin_audit_target_idx
  on public.qscans_admin_audit_logs (target_user_id, created_at desc);

alter table public.qscans_admin_audit_logs enable row level security;
revoke all on table public.qscans_admin_audit_logs from anon, authenticated;
grant select on table public.qscans_admin_audit_logs to authenticated;
drop policy if exists "QScans owner reads admin audit logs" on public.qscans_admin_audit_logs;
create policy "QScans owner reads admin audit logs"
  on public.qscans_admin_audit_logs
  for select to authenticated
  using ((select private.is_qscans_admin()));

comment on table public.qscans_admin_audit_logs is
  'Immutable audit trail for owner-initiated QScans account, subscription, and site-control actions.';

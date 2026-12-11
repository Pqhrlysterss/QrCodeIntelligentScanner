-- Email invitations for QScans global communications. Invites do not create accounts or contacts until the recipient signs in with the invited email and accepts.
create table if not exists public.qscans_comms_invites(
 id uuid primary key default gen_random_uuid(),
 inviter_id uuid not null references auth.users(id) on delete cascade,
 invitee_email text not null,
 token uuid not null unique default gen_random_uuid(),
 status text not null default 'pending' check(status in('pending','accepted','revoked')),
 accepted_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 accepted_at timestamptz,
 expires_at timestamptz not null default (now()+interval '30 days'),
 check(invitee_email=lower(trim(invitee_email)))
);
create index if not exists qscans_comms_invites_email_idx on public.qscans_comms_invites(invitee_email,status,expires_at);
alter table public.qscans_comms_invites enable row level security;
create policy "inviter creates own invitations" on public.qscans_comms_invites for insert to authenticated with check(inviter_id=(select auth.uid()) and invitee_email<>(select lower(email) from auth.users where id=(select auth.uid())));
create policy "inviter or invited email reads invitation" on public.qscans_comms_invites for select to authenticated using(inviter_id=(select auth.uid()) or (invitee_email=(select lower(email) from auth.users where id=(select auth.uid())) and status='pending' and expires_at>now()));
create policy "invited recipient accepts invitation" on public.qscans_comms_invites for update to authenticated using(invitee_email=(select lower(email) from auth.users where id=(select auth.uid())) and status='pending' and expires_at>now()) with check(invitee_email=(select lower(email) from auth.users where id=(select auth.uid())) and status='accepted' and accepted_by=(select auth.uid()));
grant select,insert,update on public.qscans_comms_invites to authenticated;

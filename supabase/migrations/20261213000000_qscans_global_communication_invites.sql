-- Email invitations for QScans global communications. Invitees must verify the invited email and explicitly accept.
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
drop policy if exists "inviter creates own invitations" on public.qscans_comms_invites;
drop policy if exists "inviter or invited email reads invitation" on public.qscans_comms_invites;
drop policy if exists "invited recipient accepts invitation" on public.qscans_comms_invites;
create policy "inviter creates own invitations" on public.qscans_comms_invites for insert to authenticated with check(inviter_id=(select auth.uid()) and invitee_email<>lower(auth.jwt()->>'email'));
create policy "inviter or invited email reads invitation" on public.qscans_comms_invites for select to authenticated using(inviter_id=(select auth.uid()) or (invitee_email=lower(auth.jwt()->>'email') and status='pending' and expires_at>now()));
create policy "invited recipient accepts invitation" on public.qscans_comms_invites for update to authenticated using(invitee_email=lower(auth.jwt()->>'email') and status='pending' and expires_at>now()) with check(invitee_email=lower(auth.jwt()->>'email') and status='accepted' and accepted_by=(select auth.uid()));
revoke update on public.qscans_comms_invites from authenticated;
grant select,insert on public.qscans_comms_invites to authenticated;
grant update(status,accepted_by,accepted_at) on public.qscans_comms_invites to authenticated;
create or replace function public.qscans_accept_comms_invite_contacts()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.status='accepted' and old.status='pending' and new.accepted_by is not null then
  insert into public.qscans_comms_contacts(owner_id,contact_user_id) values(new.inviter_id,new.accepted_by) on conflict do nothing;
  insert into public.qscans_comms_contacts(owner_id,contact_user_id) values(new.accepted_by,new.inviter_id) on conflict do nothing;
 end if;
 return new;
end; $$;
drop trigger if exists qscans_comms_invite_accept_contacts on public.qscans_comms_invites;
create trigger qscans_comms_invite_accept_contacts after update of status on public.qscans_comms_invites for each row execute function public.qscans_accept_comms_invite_contacts();

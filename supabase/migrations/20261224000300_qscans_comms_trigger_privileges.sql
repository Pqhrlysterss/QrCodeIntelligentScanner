create or replace function public.qscans_accept_comms_invite_contacts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
 if new.status='accepted' and old.status='pending' and new.accepted_by is not null then
  insert into public.qscans_comms_contacts(owner_id,contact_user_id)
  values(new.inviter_id,new.accepted_by) on conflict do nothing;
  insert into public.qscans_comms_contacts(owner_id,contact_user_id)
  values(new.accepted_by,new.inviter_id) on conflict do nothing;
 end if;
 return new;
end;
$function$;

revoke all on function public.qscans_accept_comms_invite_contacts() from public, anon, authenticated;

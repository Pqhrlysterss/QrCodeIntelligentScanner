-- QScans internal communications: registered-user directory, messaging, extensions, WebRTC calls and voicemail.
create table if not exists public.qscans_comms_profiles(
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default 'QScans member',
 extension text unique,
 directory_visible boolean not null default false,
 availability text not null default 'available' check(availability in('available','busy','away','offline')),
 updated_at timestamptz not null default now()
);
create table if not exists public.qscans_comms_contacts(
 owner_id uuid not null references auth.users(id) on delete cascade,
 contact_user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(owner_id,contact_user_id),
 check(owner_id<>contact_user_id)
);
create table if not exists public.qscans_comms_messages(
 id uuid primary key default gen_random_uuid(),
 sender_id uuid not null references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 body text not null default '',
 message_type text not null default 'text' check(message_type in('text','voicemail')),
 file_path text,
 created_at timestamptz not null default now(),
 check(sender_id<>recipient_id),
 check((message_type='text' and length(body) between 1 and 4000) or (message_type='voicemail' and file_path is not null))
);
create index if not exists qscans_comms_messages_pair_idx on public.qscans_comms_messages(sender_id,recipient_id,created_at);
create table if not exists public.qscans_comms_calls(
 id uuid primary key default gen_random_uuid(),
 caller_id uuid not null references auth.users(id) on delete cascade,
 callee_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'ringing' check(status in('ringing','accepted','declined','missed','ended')),
 call_type text not null default 'audio' check(call_type='audio'),
 offer jsonb,
 answer jsonb,
 created_at timestamptz not null default now(),
 accepted_at timestamptz,
 ended_at timestamptz,
 check(caller_id<>callee_id)
);
create index if not exists qscans_comms_calls_caller_idx on public.qscans_comms_calls(caller_id,created_at desc);
create index if not exists qscans_comms_calls_callee_idx on public.qscans_comms_calls(callee_id,created_at desc);
create table if not exists public.qscans_comms_call_signals(
 id uuid primary key default gen_random_uuid(),
 call_id uuid not null references public.qscans_comms_calls(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 signal_type text not null check(signal_type='ice'),
 payload jsonb not null,
 created_at timestamptz not null default now()
);
alter table public.qscans_comms_profiles enable row level security;
alter table public.qscans_comms_contacts enable row level security;
alter table public.qscans_comms_messages enable row level security;
alter table public.qscans_comms_calls enable row level security;
alter table public.qscans_comms_call_signals enable row level security;
create policy "profiles visible to directory and self" on public.qscans_comms_profiles for select to authenticated using(user_id=(select auth.uid()) or directory_visible=true);
create policy "users manage own comms profile" on public.qscans_comms_profiles for insert to authenticated with check(user_id=(select auth.uid()));
create policy "users update own comms profile" on public.qscans_comms_profiles for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy "contacts private to owner" on public.qscans_comms_contacts for select to authenticated using(owner_id=(select auth.uid()));
create policy "users add own contacts" on public.qscans_comms_contacts for insert to authenticated with check(owner_id=(select auth.uid()));
create policy "users remove own contacts" on public.qscans_comms_contacts for delete to authenticated using(owner_id=(select auth.uid()));
create policy "messages visible to participants" on public.qscans_comms_messages for select to authenticated using(sender_id=(select auth.uid()) or recipient_id=(select auth.uid()));
create policy "sender sends message to registered recipient" on public.qscans_comms_messages for insert to authenticated with check(sender_id=(select auth.uid()));
create policy "call participants can view calls" on public.qscans_comms_calls for select to authenticated using(caller_id=(select auth.uid()) or callee_id=(select auth.uid()));
create policy "caller initiates call" on public.qscans_comms_calls for insert to authenticated with check(caller_id=(select auth.uid()));
create policy "participants update call" on public.qscans_comms_calls for update to authenticated using(caller_id=(select auth.uid()) or callee_id=(select auth.uid())) with check(caller_id=(select auth.uid()) or callee_id=(select auth.uid()));
create policy "call participants read signals" on public.qscans_comms_call_signals for select to authenticated using(exists(select 1 from public.qscans_comms_calls c where c.id=call_id and (c.caller_id=(select auth.uid()) or c.callee_id=(select auth.uid()))));
create policy "call participants send signals" on public.qscans_comms_call_signals for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.qscans_comms_calls c where c.id=call_id and (c.caller_id=(select auth.uid()) or c.callee_id=(select auth.uid()))));
grant select,insert,update on public.qscans_comms_profiles to authenticated;
grant select,insert,delete on public.qscans_comms_contacts to authenticated;
grant select,insert on public.qscans_comms_messages to authenticated;
grant select,insert on public.qscans_comms_calls to authenticated;
grant update(status,answer,accepted_at,ended_at) on public.qscans_comms_calls to authenticated;
grant select,insert on public.qscans_comms_call_signals to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('qscans-comms-voicemail','qscans-comms-voicemail',false,10485760,array['audio/webm','audio/ogg','audio/mp4','audio/mpeg'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
create policy "users upload own voicemail" on storage.objects for insert to authenticated with check(bucket_id='qscans-comms-voicemail' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "voicemail files visible to participants" on storage.objects for select to authenticated using(
 bucket_id='qscans-comms-voicemail' and (
  (storage.foldername(name))[1]=(select auth.uid())::text
  or exists(select 1 from public.qscans_comms_messages m where m.file_path=name and m.recipient_id=(select auth.uid()))
 )
);
do $body$
begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='qscans_comms_calls') then
  alter publication supabase_realtime add table public.qscans_comms_calls;
 end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='qscans_comms_messages') then
  alter publication supabase_realtime add table public.qscans_comms_messages;
 end if;
end $body$;

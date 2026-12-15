-- QScans shared Office documents, role-based workspace access and live collaboration.
alter table public.qscans_documents
  add column if not exists workspace_id uuid references public.qscans_workspaces(id) on delete set null;
create index if not exists qscans_documents_workspace_id_idx
  on public.qscans_documents(workspace_id) where workspace_id is not null;

drop policy if exists "Workspace members read shared QScans documents" on public.qscans_documents;
create policy "Workspace members read shared QScans documents"
on public.qscans_documents for select to authenticated
using (workspace_id is not null and (
  exists (select 1 from public.qscans_workspaces w where w.id=qscans_documents.workspace_id and w.owner_id=(select auth.uid()))
  or exists (select 1 from public.qscans_workspace_members m where m.workspace_id=qscans_documents.workspace_id and m.user_id=(select auth.uid()) and m.status='active')
));

drop policy if exists "Workspace editors update shared QScans documents" on public.qscans_documents;
create policy "Workspace editors update shared QScans documents"
on public.qscans_documents for update to authenticated
using (workspace_id is not null and (
  exists (select 1 from public.qscans_workspaces w where w.id=qscans_documents.workspace_id and w.owner_id=(select auth.uid()))
  or exists (select 1 from public.qscans_workspace_members m where m.workspace_id=qscans_documents.workspace_id and m.user_id=(select auth.uid()) and m.status='active' and m.role in ('admin','member'))
))
with check (workspace_id is not null and (
  exists (select 1 from public.qscans_workspaces w where w.id=qscans_documents.workspace_id and w.owner_id=(select auth.uid()))
  or exists (select 1 from public.qscans_workspace_members m where m.workspace_id=qscans_documents.workspace_id and m.user_id=(select auth.uid()) and m.status='active' and m.role in ('admin','member'))
));

create or replace function public.qscans_guard_shared_document_owner()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.user_id <> (select auth.uid()) then
    if new.user_id is distinct from old.user_id
       or new.storage_path is distinct from old.storage_path
       or new.workspace_id is distinct from old.workspace_id then
      raise exception 'Only the document owner can change ownership, storage path or workspace assignment.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists qscans_guard_shared_document_owner_trigger on public.qscans_documents;
create trigger qscans_guard_shared_document_owner_trigger
before update on public.qscans_documents
for each row execute function public.qscans_guard_shared_document_owner();

drop policy if exists "Workspace members read shared QScans private files" on storage.objects;
create policy "Workspace members read shared QScans private files"
on storage.objects for select to authenticated
using (bucket_id='qscans-private' and exists (
  select 1 from public.qscans_documents d where d.storage_path=storage.objects.name and d.workspace_id is not null
));

drop policy if exists "Workspace editors update shared QScans private files" on storage.objects;
create policy "Workspace editors update shared QScans private files"
on storage.objects for update to authenticated
using (bucket_id='qscans-private' and exists (
  select 1 from public.qscans_documents d
  join public.qscans_workspaces w on w.id=d.workspace_id
  where d.storage_path=storage.objects.name and (
    w.owner_id=(select auth.uid()) or exists (
      select 1 from public.qscans_workspace_members m
      where m.workspace_id=d.workspace_id and m.user_id=(select auth.uid()) and m.status='active' and m.role in ('admin','member')
    )
  )
))
with check (bucket_id='qscans-private' and exists (
  select 1 from public.qscans_documents d
  join public.qscans_workspaces w on w.id=d.workspace_id
  where d.storage_path=storage.objects.name and (
    w.owner_id=(select auth.uid()) or exists (
      select 1 from public.qscans_workspace_members m
      where m.workspace_id=d.workspace_id and m.user_id=(select auth.uid()) and m.status='active' and m.role in ('admin','member')
    )
  )
));

drop policy if exists "Workspace members read shared Office comments" on public.qscans_office_comments;
create policy "Workspace members read shared Office comments"
on public.qscans_office_comments for select to authenticated
using (exists (
  select 1 from public.qscans_documents d where d.id=qscans_office_comments.document_id and (
    d.user_id=(select auth.uid()) or (d.workspace_id is not null and (
      exists (select 1 from public.qscans_workspaces w where w.id=d.workspace_id and w.owner_id=(select auth.uid()))
      or exists (select 1 from public.qscans_workspace_members m where m.workspace_id=d.workspace_id and m.user_id=(select auth.uid()) and m.status='active')
    ))
  )
));

drop policy if exists "Workspace members add Office comments" on public.qscans_office_comments;
create policy "Workspace members add Office comments"
on public.qscans_office_comments for insert to authenticated
with check (user_id=(select auth.uid()) and exists (
  select 1 from public.qscans_documents d where d.id=qscans_office_comments.document_id and (
    d.user_id=(select auth.uid()) or (d.workspace_id is not null and (
      exists (select 1 from public.qscans_workspaces w where w.id=d.workspace_id and w.owner_id=(select auth.uid()))
      or exists (select 1 from public.qscans_workspace_members m where m.workspace_id=d.workspace_id and m.user_id=(select auth.uid()) and m.status='active')
    ))
  )
));

drop policy if exists "Workspace members update Office comments" on public.qscans_office_comments;
create policy "Workspace members update Office comments"
on public.qscans_office_comments for update to authenticated
using (exists (
  select 1 from public.qscans_documents d where d.id=qscans_office_comments.document_id and (
    d.user_id=(select auth.uid()) or exists (
      select 1 from public.qscans_workspace_members m where m.workspace_id=d.workspace_id and m.user_id=(select auth.uid()) and m.status='active'
    )
  )
))
with check (user_id=(select auth.uid()));

drop policy if exists "Workspace owners admins delete Office comments" on public.qscans_office_comments;
create policy "Workspace owners admins delete Office comments"
on public.qscans_office_comments for delete to authenticated
using (user_id=(select auth.uid()) or exists (
  select 1 from public.qscans_documents d join public.qscans_workspaces w on w.id=d.workspace_id
  where d.id=qscans_office_comments.document_id and (
    w.owner_id=(select auth.uid()) or exists (
      select 1 from public.qscans_workspace_members m where m.workspace_id=d.workspace_id and m.user_id=(select auth.uid()) and m.status='active' and m.role='admin'
    )
  )
));

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='qscans_documents') then
    alter publication supabase_realtime add table public.qscans_documents;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='qscans_office_comments') then
    alter publication supabase_realtime add table public.qscans_office_comments;
  end if;
end $$;

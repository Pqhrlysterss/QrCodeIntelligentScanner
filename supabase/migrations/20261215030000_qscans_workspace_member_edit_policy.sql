-- Workspace members and admins can edit shared Office documents; viewers remain read-only.
drop policy if exists "Workspace editors update shared QScans documents" on public.qscans_documents;
create policy "Workspace editors update shared QScans documents"
on public.qscans_documents for update to authenticated
using (
  workspace_id is not null and (
    exists (select 1 from public.qscans_workspaces w where w.id=qscans_documents.workspace_id and w.owner_id=(select auth.uid()))
    or exists (select 1 from public.qscans_workspace_members m where m.workspace_id=qscans_documents.workspace_id and m.user_id=(select auth.uid()) and m.status='active' and m.role in ('admin','member'))
  )
)
with check (
  workspace_id is not null and (
    exists (select 1 from public.qscans_workspaces w where w.id=qscans_documents.workspace_id and w.owner_id=(select auth.uid()))
    or exists (select 1 from public.qscans_workspace_members m where m.workspace_id=qscans_documents.workspace_id and m.user_id=(select auth.uid()) and m.status='active' and m.role in ('admin','member'))
  )
);

drop policy if exists "Workspace editors update shared QScans private files" on storage.objects;
create policy "Workspace editors update shared QScans private files"
on storage.objects for update to authenticated
using (
  bucket_id='qscans-private' and exists (
    select 1 from public.qscans_documents d join public.qscans_workspaces w on w.id=d.workspace_id
    where d.storage_path=storage.objects.name and (
      w.owner_id=(select auth.uid()) or exists (
        select 1 from public.qscans_workspace_members m where m.workspace_id=d.workspace_id and m.user_id=(select auth.uid()) and m.status='active' and m.role in ('admin','member')
      )
    )
  )
)
with check (
  bucket_id='qscans-private' and exists (
    select 1 from public.qscans_documents d join public.qscans_workspaces w on w.id=d.workspace_id
    where d.storage_path=storage.objects.name and (
      w.owner_id=(select auth.uid()) or exists (
        select 1 from public.qscans_workspace_members m where m.workspace_id=d.workspace_id and m.user_id=(select auth.uid()) and m.status='active' and m.role in ('admin','member')
      )
    )
  )
);

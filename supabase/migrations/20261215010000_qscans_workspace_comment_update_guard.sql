-- Keep Office comments bound to a document the updating user can still access.
drop policy if exists "Workspace members update Office comments" on public.qscans_office_comments;
create policy "Workspace members update Office comments"
on public.qscans_office_comments for update to authenticated
using (
  exists (select 1 from public.qscans_documents d
    where d.id=qscans_office_comments.document_id and (
      d.user_id=(select auth.uid()) or exists (
        select 1 from public.qscans_workspace_members m
        where m.workspace_id=d.workspace_id and m.user_id=(select auth.uid()) and m.status='active'
      )
    )
  )
)
with check (
  user_id=(select auth.uid()) and exists (
    select 1 from public.qscans_documents d
    where d.id=qscans_office_comments.document_id and (
      d.user_id=(select auth.uid()) or exists (
        select 1 from public.qscans_workspace_members m
        where m.workspace_id=d.workspace_id and m.user_id=(select auth.uid()) and m.status='active'
      )
    )
  )
);

-- QScans company workspaces, team invitations and projects
create table if not exists public.qscans_workspaces (
 id uuid primary key default gen_random_uuid(),
 name text not null check (char_length(name) between 2 and 160),
 owner_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table if not exists public.qscans_workspace_members (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.qscans_workspaces(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade,
 email text not null,
 role text not null default 'member' check (role in ('owner','admin','member','viewer')),
 status text not null default 'invited' check (status in ('invited','active','suspended')),
 invited_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 unique(workspace_id,email)
);
create table if not exists public.qscans_projects (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.qscans_workspaces(id) on delete cascade,
 name text not null check (char_length(name) between 2 and 160),
 status text not null default 'active',
 created_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);
alter table public.qscans_workspaces enable row level security;
alter table public.qscans_workspace_members enable row level security;
alter table public.qscans_projects enable row level security;
drop policy if exists "workspace owners and members can read" on public.qscans_workspaces;
create policy "workspace owners and members can read" on public.qscans_workspaces for select to authenticated using (owner_id=auth.uid() or exists(select 1 from public.qscans_workspace_members m where m.workspace_id=id and m.user_id=auth.uid() and m.status='active'));
drop policy if exists "users create own workspaces" on public.qscans_workspaces;
create policy "users create own workspaces" on public.qscans_workspaces for insert to authenticated with check (owner_id=auth.uid());
drop policy if exists "owners update workspaces" on public.qscans_workspaces;
create policy "owners update workspaces" on public.qscans_workspaces for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists "workspace members read membership" on public.qscans_workspace_members;
create policy "workspace members read membership" on public.qscans_workspace_members for select to authenticated using(user_id=auth.uid() or exists(select 1 from public.qscans_workspaces w where w.id=workspace_id and w.owner_id=auth.uid()));
drop policy if exists "workspace owners invite members" on public.qscans_workspace_members;
create policy "workspace owners invite members" on public.qscans_workspace_members for insert to authenticated with check(invited_by=auth.uid() and exists(select 1 from public.qscans_workspaces w where w.id=workspace_id and w.owner_id=auth.uid()));
drop policy if exists "workspace owners update members" on public.qscans_workspace_members;
create policy "workspace owners update members" on public.qscans_workspace_members for update to authenticated using(exists(select 1 from public.qscans_workspaces w where w.id=workspace_id and w.owner_id=auth.uid())) with check(exists(select 1 from public.qscans_workspaces w where w.id=workspace_id and w.owner_id=auth.uid()));
drop policy if exists "workspace members read projects" on public.qscans_projects;
create policy "workspace members read projects" on public.qscans_projects for select to authenticated using(exists(select 1 from public.qscans_workspaces w where w.id=workspace_id and w.owner_id=auth.uid()) or exists(select 1 from public.qscans_workspace_members m where m.workspace_id=workspace_id and m.user_id=auth.uid() and m.status='active'));
drop policy if exists "workspace owners create projects" on public.qscans_projects;
create policy "workspace owners create projects" on public.qscans_projects for insert to authenticated with check(created_by=auth.uid() and exists(select 1 from public.qscans_workspaces w where w.id=workspace_id and w.owner_id=auth.uid()));

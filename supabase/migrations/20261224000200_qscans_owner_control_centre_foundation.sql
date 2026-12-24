-- QScans owner control centre foundation
-- Adds persistent feature switches, plan catalogue, page revision history and scoped admin roles.
-- The designated owner remains the only account allowed to mutate these records directly.

create table if not exists public.qscans_feature_flags (
  feature_key text primary key check (feature_key ~ '^[a-z0-9][a-z0-9._-]{1,100}$'),
  enabled boolean not null default true,
  config jsonb not null default '{}'::jsonb,
  description text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create table if not exists public.qscans_plan_catalog (
  plan_code text primary key check (plan_code ~ '^[a-z0-9][a-z0-9_-]{1,80}$'),
  display_name text not null,
  description text not null default '',
  amount numeric(12,2) not null default 0 check (amount >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  billing_interval text not null default 'month' check (billing_interval in ('day','week','month','year','one_time')),
  provider_price_ids jsonb not null default '{}'::jsonb,
  feature_access jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  sort_order integer not null default 0,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create table if not exists public.qscans_page_revisions (
  id uuid primary key default gen_random_uuid(),
  page_slug text not null,
  revision_number bigint not null,
  snapshot jsonb not null,
  note text not null default 'Automatic revision before save',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(page_slug, revision_number)
);
create index if not exists qscans_page_revisions_page_created_idx on public.qscans_page_revisions(page_slug, created_at desc);
create table if not exists public.qscans_admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','administrator','editor','support','finance','viewer')),
  permissions jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.qscans_feature_flags enable row level security;
alter table public.qscans_plan_catalog enable row level security;
alter table public.qscans_page_revisions enable row level security;
alter table public.qscans_admin_roles enable row level security;
drop policy if exists "QScans feature flags readable" on public.qscans_feature_flags;
create policy "QScans feature flags readable" on public.qscans_feature_flags for select to anon, authenticated using (true);
drop policy if exists "QScans owner manages feature flags" on public.qscans_feature_flags;
create policy "QScans owner manages feature flags" on public.qscans_feature_flags for all to authenticated using (lower(coalesce(auth.jwt()->>'email',''))='pqhrlysterss766@gmail.com') with check (lower(coalesce(auth.jwt()->>'email',''))='pqhrlysterss766@gmail.com');
drop policy if exists "QScans active plans readable" on public.qscans_plan_catalog;
create policy "QScans active plans readable" on public.qscans_plan_catalog for select to anon, authenticated using (active = true);
drop policy if exists "QScans owner manages plan catalog" on public.qscans_plan_catalog;
create policy "QScans owner manages plan catalog" on public.qscans_plan_catalog for all to authenticated using (lower(coalesce(auth.jwt()->>'email',''))='pqhrlysterss766@gmail.com') with check (lower(coalesce(auth.jwt()->>'email',''))='pqhrlysterss766@gmail.com');
drop policy if exists "QScans owner reads page revisions" on public.qscans_page_revisions;
create policy "QScans owner reads page revisions" on public.qscans_page_revisions for select to authenticated using (lower(coalesce(auth.jwt()->>'email',''))='pqhrlysterss766@gmail.com');
drop policy if exists "QScans owner manages page revisions" on public.qscans_page_revisions;
create policy "QScans owner manages page revisions" on public.qscans_page_revisions for all to authenticated using (lower(coalesce(auth.jwt()->>'email',''))='pqhrlysterss766@gmail.com') with check (lower(coalesce(auth.jwt()->>'email',''))='pqhrlysterss766@gmail.com');
drop policy if exists "QScans owner manages admin roles" on public.qscans_admin_roles;
create policy "QScans owner manages admin roles" on public.qscans_admin_roles for all to authenticated using (lower(coalesce(auth.jwt()->>'email',''))='pqhrlysterss766@gmail.com') with check (lower(coalesce(auth.jwt()->>'email',''))='pqhrlysterss766@gmail.com');

create or replace function public.qscans_capture_page_revision()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare next_revision bigint;
begin
  select coalesce(max(revision_number),0)+1 into next_revision
  from public.qscans_page_revisions
  where page_slug = old.page_slug;
  insert into public.qscans_page_revisions(page_slug,revision_number,snapshot,note,created_by)
  values (old.page_slug,next_revision,to_jsonb(old),'Automatic revision before content update',auth.uid());
  return new;
end;
$$;
drop trigger if exists qscans_site_content_revision_before_update on public.qscans_site_content;
create trigger qscans_site_content_revision_before_update
before update on public.qscans_site_content
for each row execute function public.qscans_capture_page_revision();

insert into public.qscans_feature_flags(feature_key,enabled,description) values
 ('qr-scanner',true,'QR scanning workspace'),
 ('barcode-scanner',true,'Barcode scanning workspace'),
 ('office-suite',true,'Office document suite'),
 ('word-studio',true,'Word document editor'),
 ('pdf-studio',true,'PDF editor'),
 ('spreadsheet-studio',true,'Spreadsheet editor'),
 ('slide-studio',true,'Presentation editor'),
 ('creative-studio',true,'Creative design workspace'),
 ('vecta-studio',true,'Vector design workspace'),
 ('sound-detector',true,'Sound recognition workspace'),
 ('qheystv',true,'QheysTV entertainment workspace'),
 ('business-workspaces',true,'Business collaboration workspace'),
 ('domain-management',true,'Cloudflare domain management'),
 ('document-scanner',true,'Document scanner workspace'),
 ('document-converter',true,'Document conversion tools'),
 ('document-resizer',true,'Document and image resizing tools'),
 ('document-reader',true,'Document reader workspace'),
 ('electronic-signature',true,'Electronic signature tools'),
 ('document-combiner',true,'Document combine and merge tools'),
 ('video-downloader',true,'Video downloader workspace'),
 ('social-media-downloader',true,'Social media downloader workspace'),
 ('passport-photo',true,'Passport photo creator'),
 ('template-library',true,'Template library'),
 ('virtual-office',true,'Virtual office services'),
 ('communications',true,'Communications and messaging tools'),
 ('qiz-financial-banks',true,'Private owner-only Qiz Financial Banks module'),
 ('business-services',true,'Business service requests'),
 ('qr-docs-suite',true,'QR Docs Suite')
on conflict (feature_key) do nothing;

insert into public.qscans_plan_catalog(plan_code,display_name,description,amount,currency,billing_interval,provider_price_ids,active,sort_order) values
 ('free','Free','$0 forever plan',0,'USD','month','{}'::jsonb,true,0),
 ('starter','Starter','Starter workspace access',0,'USD','month','{"stripe":["price_1UdrzqGrbR3TORVSTxJ2RwbU","price_1UdqoAGrbR3TORVSEigsSrSm"]}'::jsonb,true,5),
 ('scanner','Scanner','Scanner subscription access',0,'USD','month','{"stripe":["price_1UfKlcGrbR3TORVSBUbKo5zd"]}'::jsonb,true,8),
 ('premium','Premium','Premium workspace access',20,'USD','month','{"stripe":["price_1UdryWGrbR3TORVSYfKBvd0Y","price_1Udqn7GrbR3TORVSIHD8uKEp","price_1UdqnYGrbR3TORVSGOflYGNQ"]}'::jsonb,true,10),
 ('all_tools_premium','All-Tools Premium','Complete advanced workspace access',20,'USD','month','{"stripe":["price_1UlSu2GrbR3TORVSwdssAU1l","price_1UlSu6GrbR3TORVSIkABkX3N"]}'::jsonb,true,20),
 ('virtual_office','Virtual Office','Virtual office services',100,'USD','month','{"stripe":["price_1UewHdGrbR3TORVS8mc6IPCF","price_1UewDJGrbR3TORVSFkLN0hK4"]}'::jsonb,true,30)
on conflict (plan_code) do nothing;

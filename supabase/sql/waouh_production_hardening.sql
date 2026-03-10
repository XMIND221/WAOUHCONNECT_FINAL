-- WAOUH CONNECT - Bloc 10 hardening production
-- Safe to run multiple times.

create extension if not exists "pgcrypto";

create or replace function public.current_user_company_id()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select up.company_id
  from public.user_profiles up
  where up.user_id = auth.uid()
  limit 1
$$;

create or replace function public.current_user_role()
returns text
language sql
security definer
set search_path = public
stable
as $$
  select up.role
  from public.user_profiles up
  where up.user_id = auth.uid()
  limit 1
$$;

create or replace function public.current_user_is_active()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(up.is_active, false)
  from public.user_profiles up
  where up.user_id = auth.uid()
  limit 1
$$;

grant execute on function public.current_user_company_id() to authenticated;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.current_user_is_active() to authenticated;

-- Normalize legacy role values to internal roles.
update public.user_profiles
set role = 'directeur'
where role = 'directeur_general';

update public.user_profiles
set role = 'com_digital'
where role in ('responsable_com_digital', 'communication_digital');

update public.user_profiles
set role = 'achat_vente'
where role = 'responsable_achat_vente';

update public.user_profiles
set role = 'rh'
where role = 'ressources_humaines';

alter table public.user_profiles
  drop constraint if exists user_profiles_role_check;

alter table public.user_profiles
  add constraint user_profiles_role_check
  check (
    role in (
      -- New internal roles
      'super_admin', 'directeur', 'admin', 'designer', 'commercial', 'com_digital', 'comptabilite', 'achat_vente', 'rh',
      -- Legacy roles tolerated during migration
      'directeur_general', 'responsable_com_digital', 'communication_digital', 'responsable_achat_vente', 'ressources_humaines'
    )
  );

alter table public.user_profiles add column if not exists full_name text;
alter table public.user_profiles add column if not exists email text;

update public.user_profiles up
set email = au.email
from auth.users au
where up.user_id = au.id
  and (up.email is null or up.email = '');

-- Tighten to new-only roles when data is fully normalized.
do $$
begin
  if not exists (
    select 1
    from public.user_profiles
    where role not in ('super_admin', 'directeur', 'admin', 'designer', 'commercial', 'com_digital', 'comptabilite', 'achat_vente', 'rh')
  ) then
    alter table public.user_profiles
      drop constraint if exists user_profiles_role_check;

    alter table public.user_profiles
      add constraint user_profiles_role_check
      check (role in ('super_admin', 'directeur', 'admin', 'designer', 'commercial', 'com_digital', 'comptabilite', 'achat_vente', 'rh'));
  end if;
end $$;

-- Promote designated owner account as super admin.
update public.user_profiles
set role = 'super_admin'
where lower(coalesce(email, '')) = 'adminm@waouh.com';

-- 1) Ensure RLS is enabled on critical tables.
alter table public.user_profiles enable row level security;
alter table public.messages enable row level security;
alter table public.tasks enable row level security;
alter table public.files enable row level security;
alter table public.notifications enable row level security;
alter table public.daily_reports enable row level security;
do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'activities'
  ) then
    alter table public.activities enable row level security;
  end if;
end $$;

-- Fix user_profiles/companies RLS to avoid recursive policy evaluation.
drop policy if exists "companies_select_by_company_membership" on public.companies;
create policy "companies_select_by_company_membership"
on public.companies
for select
using (
  auth.uid() is not null
  and public.current_user_is_active() = true
  and public.current_user_company_id() = companies.id
);

drop policy if exists "user_profiles_select_same_company" on public.user_profiles;
create policy "user_profiles_select_same_company"
on public.user_profiles
for select
using (
  auth.uid() = user_profiles.user_id
  or (
    auth.uid() is not null
    and public.current_user_is_active() = true
    and public.current_user_company_id() = user_profiles.company_id
  )
);

drop policy if exists "user_profiles_insert_by_admin_roles" on public.user_profiles;
create policy "user_profiles_insert_by_admin_roles"
on public.user_profiles
for insert
with check (
  auth.uid() is not null
  and public.current_user_is_active() = true
  and public.current_user_company_id() = user_profiles.company_id
  and public.current_user_role() in ('super_admin', 'directeur', 'admin', 'rh')
  and (user_profiles.role <> 'super_admin' or public.current_user_role() = 'super_admin')
);

drop policy if exists "user_profiles_update_by_admin_roles" on public.user_profiles;
create policy "user_profiles_update_by_admin_roles"
on public.user_profiles
for update
using (
  auth.uid() is not null
  and public.current_user_is_active() = true
  and public.current_user_company_id() = user_profiles.company_id
  and public.current_user_role() in ('super_admin', 'directeur', 'admin', 'rh')
  and (user_profiles.role <> 'super_admin' or public.current_user_role() = 'super_admin')
)
with check (
  auth.uid() is not null
  and public.current_user_is_active() = true
  and public.current_user_company_id() = user_profiles.company_id
  and public.current_user_role() in ('super_admin', 'directeur', 'admin', 'rh')
  and (user_profiles.role <> 'super_admin' or public.current_user_role() = 'super_admin')
);

-- 2) Audit logs table for critical actions.
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  action text not null,
  entity_type text,
  entity_id uuid,
  level text not null default 'info' check (level in ('info', 'warning', 'error')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_company_created_at on public.audit_logs(company_id, created_at desc);
create index if not exists idx_audit_logs_user_created_at on public.audit_logs(user_id, created_at desc);
create index if not exists idx_audit_logs_action on public.audit_logs(action);

alter table public.audit_logs enable row level security;

drop policy if exists "audit_logs_insert_same_company" on public.audit_logs;
create policy "audit_logs_insert_same_company"
on public.audit_logs
for insert
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = audit_logs.company_id
      and me.is_active = true
  )
);

drop policy if exists "audit_logs_select_admin_manager_same_company" on public.audit_logs;
create policy "audit_logs_select_admin_manager_same_company"
on public.audit_logs
for select
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = audit_logs.company_id
      and me.is_active = true
      and me.role in (
        'super_admin',
        'directeur',
        'admin',
        'com_digital',
        'achat_vente',
        'rh'
      )
  )
);

-- 3) Performance indexes for production traffic.
create index if not exists idx_user_profiles_company_role_active
  on public.user_profiles(company_id, role, is_active);

create index if not exists idx_user_profiles_email
  on public.user_profiles(email);

create index if not exists idx_messages_sender_created
  on public.messages(sender_id, created_at desc);

create index if not exists idx_tasks_company_status_due
  on public.tasks(company_id, status, due_date);

create index if not exists idx_tasks_company_assigned_status
  on public.tasks(company_id, assigned_to, status);

create index if not exists idx_files_company_uploader_created
  on public.files(company_id, uploaded_by, created_at desc);

create index if not exists idx_notifications_user_read_created
  on public.notifications(user_id, is_read, created_at desc);

create index if not exists idx_daily_reports_company_date
  on public.daily_reports(company_id, report_date desc);

create index if not exists idx_daily_reports_company_user_date
  on public.daily_reports(company_id, user_id, report_date desc);

-- 4) Keep role_permissions module constraint aligned with app modules.
do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'role_permissions'
  ) then
    alter table public.role_permissions
      drop constraint if exists role_permissions_module_check;

    alter table public.role_permissions
      add constraint role_permissions_module_check
      check (module in ('dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'crm', 'admin_members', 'notifications'));
  end if;
end $$;

-- 5) Work Hub performance indexes.
do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'activities'
  ) then
    create index if not exists idx_activities_user_created_at
      on public.activities(user_id, created_at desc);

    create index if not exists idx_activities_type
      on public.activities(type);
  end if;
end $$;

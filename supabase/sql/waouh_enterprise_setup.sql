create extension if not exists "pgcrypto";

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.user_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email text,
  full_name text,
  company_id uuid not null references public.companies(id) on delete restrict,
  role text not null check (
    role in (
      'super_admin',
      'directeur',
      'admin',
      'designer',
      'commercial',
      'com_digital',
      'comptabilite',
      'achat_vente',
      'rh'
    )
  ),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.user_profiles add column if not exists full_name text;
alter table public.user_profiles add column if not exists email text;

alter table public.user_profiles
  drop constraint if exists user_profiles_role_check;

alter table public.user_profiles
  add constraint user_profiles_role_check
  check (
    role in (
      -- New internal roles
      'super_admin', 'directeur', 'admin', 'designer', 'commercial', 'com_digital', 'comptabilite', 'achat_vente', 'rh',
      -- Legacy roles kept temporarily for safe migration
      'directeur_general', 'responsable_com_digital', 'communication_digital', 'responsable_achat_vente', 'ressources_humaines'
    )
  );

create index if not exists idx_user_profiles_company_id on public.user_profiles(company_id);
create index if not exists idx_user_profiles_user_id on public.user_profiles(user_id);
create index if not exists idx_user_profiles_email on public.user_profiles(email);

insert into public.companies (name, slug)
values ('WAOUH', 'waouh')
on conflict (slug) do nothing;

alter table public.companies enable row level security;
alter table public.user_profiles enable row level security;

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

drop policy if exists "companies_select_by_company_membership" on public.companies;
create policy "companies_select_by_company_membership"
on public.companies
for select
using (
  auth.uid() is not null
  and public.current_user_is_active() = true
  and public.current_user_company_id() = companies.id
);

drop policy if exists "companies_select_waouh_bootstrap" on public.companies;
create policy "companies_select_waouh_bootstrap"
on public.companies
for select
using (
  auth.uid() is not null
  and slug = 'waouh'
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

drop policy if exists "user_profiles_insert_self_bootstrap" on public.user_profiles;
create policy "user_profiles_insert_self_bootstrap"
on public.user_profiles
for insert
with check (
  auth.uid() = user_id
  and role = 'directeur'
  and is_active = true
  and company_id in (
    select id
    from public.companies c
    where c.slug = 'waouh'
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

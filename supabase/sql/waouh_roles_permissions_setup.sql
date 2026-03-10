create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.role_permissions (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.roles(id) on delete cascade,
  module text not null check (module in ('dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'crm', 'admin_members', 'notifications')),
  can_read boolean not null default false,
  can_write boolean not null default false,
  created_at timestamptz not null default now(),
  unique (role_id, module)
);

-- Migration-safe: if table already existed with old CHECK (without 'reports'),
-- force replace the module constraint.
alter table public.role_permissions
  drop constraint if exists role_permissions_module_check;

alter table public.role_permissions
  add constraint role_permissions_module_check
  check (module in ('dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'crm', 'admin_members', 'notifications'));

create index if not exists idx_role_permissions_role_id on public.role_permissions(role_id);
create index if not exists idx_role_permissions_module on public.role_permissions(module);

insert into public.roles (name) values
  ('super_admin'),
  ('directeur'),
  ('admin'),
  ('designer'),
  ('commercial'),
  ('com_digital'),
  ('comptabilite'),
  ('achat_vente'),
  ('rh')
on conflict (name) do nothing;

alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;

drop policy if exists "roles_select_authenticated" on public.roles;
create policy "roles_select_authenticated"
on public.roles
for select
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.is_active = true
  )
);

drop policy if exists "roles_admin_manage" on public.roles;
create policy "roles_admin_manage"
on public.roles
for all
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.is_active = true
      and me.role in ('super_admin')
  )
)
with check (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.is_active = true
      and me.role in ('super_admin')
  )
);

drop policy if exists "role_permissions_select_authenticated" on public.role_permissions;
create policy "role_permissions_select_authenticated"
on public.role_permissions
for select
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.is_active = true
  )
);

drop policy if exists "role_permissions_admin_manage" on public.role_permissions;
create policy "role_permissions_admin_manage"
on public.role_permissions
for all
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.is_active = true
      and me.role in ('super_admin')
  )
)
with check (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.is_active = true
      and me.role in ('super_admin')
  )
);

insert into public.role_permissions (role_id, module, can_read, can_write)
select r.id, p.module, p.can_read, p.can_write
from public.roles r
join (
  values
    ('super_admin', 'dashboard', true, true),
    ('super_admin', 'workhub', true, true),
    ('super_admin', 'messages', true, true),
    ('super_admin', 'tasks', true, true),
    ('super_admin', 'files', true, true),
    ('super_admin', 'reports', true, true),
    ('super_admin', 'crm', true, true),
    ('super_admin', 'admin_members', true, true),
    ('super_admin', 'notifications', true, true),

    ('directeur', 'dashboard', true, true),
    ('directeur', 'workhub', true, true),
    ('directeur', 'messages', true, true),
    ('directeur', 'tasks', true, true),
    ('directeur', 'files', true, true),
    ('directeur', 'reports', true, true),
    ('directeur', 'crm', true, true),
    ('directeur', 'admin_members', true, true),
    ('directeur', 'notifications', true, true),

    ('admin', 'dashboard', true, true),
    ('admin', 'workhub', true, true),
    ('admin', 'messages', true, true),
    ('admin', 'tasks', true, true),
    ('admin', 'files', true, true),
    ('admin', 'reports', true, true),
    ('admin', 'crm', true, true),
    ('admin', 'admin_members', true, true),
    ('admin', 'notifications', true, true),

    ('designer', 'dashboard', true, false),
    ('designer', 'workhub', true, true),
    ('designer', 'messages', true, true),
    ('designer', 'tasks', true, false),
    ('designer', 'files', true, false),
    ('designer', 'reports', true, true),
    ('designer', 'crm', true, true),
    ('designer', 'admin_members', false, false),
    ('designer', 'notifications', true, true),

    ('commercial', 'dashboard', true, false),
    ('commercial', 'workhub', true, true),
    ('commercial', 'messages', true, true),
    ('commercial', 'tasks', true, false),
    ('commercial', 'files', true, false),
    ('commercial', 'reports', true, true),
    ('commercial', 'crm', true, true),
    ('commercial', 'admin_members', false, false),
    ('commercial', 'notifications', true, true),

    ('com_digital', 'dashboard', true, false),
    ('com_digital', 'workhub', true, true),
    ('com_digital', 'messages', true, true),
    ('com_digital', 'tasks', true, true),
    ('com_digital', 'files', true, true),
    ('com_digital', 'reports', true, true),
    ('com_digital', 'crm', true, true),
    ('com_digital', 'admin_members', false, false),
    ('com_digital', 'notifications', true, true),

    ('comptabilite', 'dashboard', true, false),
    ('comptabilite', 'workhub', true, true),
    ('comptabilite', 'messages', true, true),
    ('comptabilite', 'tasks', true, false),
    ('comptabilite', 'files', true, false),
    ('comptabilite', 'reports', true, true),
    ('comptabilite', 'crm', true, true),
    ('comptabilite', 'admin_members', false, false),
    ('comptabilite', 'notifications', true, true),

    ('achat_vente', 'dashboard', true, false),
    ('achat_vente', 'workhub', true, true),
    ('achat_vente', 'messages', true, true),
    ('achat_vente', 'tasks', true, true),
    ('achat_vente', 'files', true, true),
    ('achat_vente', 'reports', true, true),
    ('achat_vente', 'crm', true, true),
    ('achat_vente', 'admin_members', false, false),
    ('achat_vente', 'notifications', true, true),

    ('rh', 'dashboard', true, true),
    ('rh', 'workhub', true, true),
    ('rh', 'messages', true, true),
    ('rh', 'tasks', true, true),
    ('rh', 'files', true, true),
    ('rh', 'reports', true, true),
    ('rh', 'crm', true, true),
    ('rh', 'admin_members', true, true),
    ('rh', 'notifications', true, true)
) as p(role_name, module, can_read, can_write)
on r.name = p.role_name
on conflict (role_id, module) do update
set can_read = excluded.can_read,
    can_write = excluded.can_write;

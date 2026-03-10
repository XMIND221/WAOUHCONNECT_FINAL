-- WAOUH CONNECT - Super admin setup
-- Objective: promote adminm@waouh.com as unique super admin operator
-- Safe to run multiple times.

-- 1) Ensure role exists in roles catalog.
insert into public.roles (name)
values ('super_admin')
on conflict (name) do nothing;

-- 2) Promote target account to super_admin.
update public.user_profiles
set role = 'super_admin'
where lower(coalesce(email, '')) = 'adminm@waouh.com';

-- 3) Ensure super_admin has full module permissions.
insert into public.role_permissions (role_id, module, can_read, can_write)
select r.id, p.module, true, true
from public.roles r
join (
  values
    ('dashboard'),
    ('workhub'),
    ('messages'),
    ('tasks'),
    ('files'),
    ('reports'),
    ('admin_members'),
    ('notifications')
) as p(module)
  on true
where r.name = 'super_admin'
on conflict (role_id, module) do update
set can_read = excluded.can_read,
    can_write = excluded.can_write;

-- 4) Verification query
select user_id, email, full_name, role, is_active
from public.user_profiles
where lower(coalesce(email, '')) = 'adminm@waouh.com';

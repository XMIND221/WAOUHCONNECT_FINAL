-- WAOUH CONNECT - Post deployment verification queries
-- Run after all setup scripts.

-- 1) Count users by role
select role, count(*) as total
from public.user_profiles
group by role
order by role;

-- 2) Profiles without auth user link
select id, email, full_name, role, is_active
from public.user_profiles
where user_id is null;

-- 3) Profiles without company link
select id, email, full_name, role, is_active
from public.user_profiles
where company_id is null;

-- 4) Unknown roles (must return 0 rows)
select id, email, role
from public.user_profiles
where role not in ('super_admin', 'directeur', 'admin', 'designer', 'commercial', 'com_digital', 'comptabilite', 'achat_vente', 'rh');

-- 4b) Ensure owner account is super_admin
select user_id, email, full_name, role
from public.user_profiles
where lower(email) = 'adminm@waouh.com';

-- 5) Work Hub activity distribution
select type, count(*) as total
from public.activities
group by type
order by type;

-- 6) Latest activities sample
select id, type, user_id, related_id, message, created_at
from public.activities
order by created_at desc
limit 50;

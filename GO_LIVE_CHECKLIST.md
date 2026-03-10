# WAOUH CONNECT - Go Live Checklist

## 1) Run SQL migrations in this order

1. `supabase/sql/waouh_enterprise_setup.sql`
2. `supabase/sql/waouh_messages_setup.sql`
3. `supabase/sql/waouh_tasks_setup.sql`
4. `supabase/sql/waouh_tasks_multi_assign_setup.sql`
5. `supabase/sql/waouh_files_setup.sql`
6. `supabase/sql/waouh_notifications_setup.sql`
7. `supabase/sql/waouh_daily_reports_setup.sql`
8. `supabase/sql/waouh_daily_reports_activity_enhancement.sql`
9. `supabase/sql/waouh_daily_report_reminders_setup.sql`
10. `supabase/sql/waouh_roles_permissions_setup.sql`
11. `supabase/sql/waouh_workhub_setup.sql`
12. `supabase/sql/waouh_crm_setup.sql`
13. `supabase/sql/waouh_production_hardening.sql`
14. `supabase/sql/waouh_super_admin_setup.sql`

All scripts are idempotent and can be rerun.

## 2) Verify data integrity

- `user_profiles.user_id` is filled for every internal user.
- `user_profiles.company_id` is filled and points to WAOUH company.
- `user_profiles.role` is one of:
  - `super_admin`, `directeur`, `admin`, `designer`, `commercial`, `com_digital`, `comptabilite`, `achat_vente`, `rh`

## 3) Smoke test multi-roles

- Login with at least: `directeur`, `admin`, `designer`.
- Verify sidebar modules match role.
- Create one message, one task assignment, one completed task, one file upload.
- Check:
  - target users receive notifications
  - Work Hub shows activities in descending `created_at`
  - task/file/message screens refresh in realtime

## 4) Production checks

- Run automated preflight:
  - `npm run go-live:preflight`
- `APP_ENV=production` and `EXPO_PUBLIC_APP_ENV=production` on production builds.
- Build with `npm run build:preview` then `npm run build:production`.
- Confirm no runtime errors in login, dashboard, messages, tasks, files, notifications, reports, work hub.

## 5) Support baseline

- If login loops: verify `user_profiles` row exists for user email and `is_active = true`.
- If 500 on `user_profiles`: rerun `waouh_production_hardening.sql`.
- If Work Hub empty after actions: rerun `waouh_workhub_setup.sql` and confirm triggers were created.

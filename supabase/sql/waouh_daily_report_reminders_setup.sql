create or replace function public.send_daily_report_reminders()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted_count int := 0;
begin
  with missing_reports as (
    select up.company_id, up.user_id
    from public.user_profiles up
    where up.is_active = true
      and up.role not in ('super_admin', 'directeur')
      and not exists (
        select 1
        from public.daily_reports dr
        where dr.company_id = up.company_id
          and dr.user_id = up.user_id
          and dr.report_date = current_date
      )
      and not exists (
        select 1
        from public.notifications n
        where n.company_id = up.company_id
          and n.user_id = up.user_id
          and n.type = 'daily_report_reminder'
          and n.created_at::date = current_date
      )
  )
  insert into public.notifications (company_id, user_id, type, title, content, entity_type, entity_id)
  select
    mr.company_id,
    mr.user_id,
    'daily_report_reminder',
    'Rappel rapport journalier',
    'Merci de soumettre votre rapport du jour avant la fin de la journee.',
    'daily_report',
    null
  from missing_reports mr;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$$;

grant execute on function public.send_daily_report_reminders() to authenticated;

-- Optional auto-scheduling (requires pg_cron on Supabase project):
-- select cron.schedule(
--   'waouh-daily-report-reminder',
--   '0 17 * * *',
--   $$select public.send_daily_report_reminders();$$
-- );

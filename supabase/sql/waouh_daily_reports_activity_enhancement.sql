alter table public.daily_reports add column if not exists meetings_count int not null default 0;
alter table public.daily_reports add column if not exists calls_count int not null default 0;
alter table public.daily_reports add column if not exists messages_count int not null default 0;
alter table public.daily_reports add column if not exists files_shared_count int not null default 0;
alter table public.daily_reports add column if not exists sales_amount numeric(12,2) not null default 0;
alter table public.daily_reports add column if not exists incidents text not null default '';
alter table public.daily_reports add column if not exists next_day_plan text not null default '';

create or replace function public.notify_on_daily_report_upsert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (company_id, user_id, type, title, content, entity_type, entity_id)
  select
    new.company_id,
    up.user_id,
    'daily_report_submitted',
    'Rapport journalier recu',
    coalesce(new.summary, 'Rapport du jour') || ' - Auteur: ' || coalesce(new.user_id::text, ''),
    'daily_report',
    new.id
  from public.user_profiles up
  where up.company_id = new.company_id
    and up.is_active = true
    and up.role = 'directeur'
    and up.user_id <> new.user_id;

  return new;
end;
$$;

drop trigger if exists trg_notify_daily_report_upsert on public.daily_reports;
create trigger trg_notify_daily_report_upsert
after insert or update on public.daily_reports
for each row execute function public.notify_on_daily_report_upsert();

create table if not exists public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  report_date date not null,
  tasks_done int not null default 0,
  tasks_in_progress int not null default 0,
  meetings_count int not null default 0,
  calls_count int not null default 0,
  messages_count int not null default 0,
  files_shared_count int not null default 0,
  sales_amount numeric(12,2) not null default 0,
  summary text not null default '',
  blockers text not null default '',
  incidents text not null default '',
  next_day_plan text not null default '',
  created_at timestamptz not null default now(),
  unique (company_id, user_id, report_date)
);

create index if not exists idx_daily_reports_company_id on public.daily_reports(company_id);
create index if not exists idx_daily_reports_user_id on public.daily_reports(user_id);
create index if not exists idx_daily_reports_report_date on public.daily_reports(report_date desc);

alter table public.daily_reports enable row level security;

drop policy if exists "daily_reports_select_own_or_manager_same_company" on public.daily_reports;
create policy "daily_reports_select_own_or_manager_same_company"
on public.daily_reports
for select
using (
  (
    user_id = auth.uid()
    and exists (
      select 1
      from public.user_profiles me
      where me.user_id = auth.uid()
        and me.company_id = daily_reports.company_id
        and me.is_active = true
    )
  )
  or exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = daily_reports.company_id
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

drop policy if exists "daily_reports_insert_own_same_company" on public.daily_reports;
create policy "daily_reports_insert_own_same_company"
on public.daily_reports
for insert
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = daily_reports.company_id
      and me.is_active = true
  )
);

drop policy if exists "daily_reports_update_own_or_manager_same_company" on public.daily_reports;
create policy "daily_reports_update_own_or_manager_same_company"
on public.daily_reports
for update
using (
  (
    user_id = auth.uid()
    and exists (
      select 1
      from public.user_profiles me
      where me.user_id = auth.uid()
        and me.company_id = daily_reports.company_id
        and me.is_active = true
    )
  )
  or exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = daily_reports.company_id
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
)
with check (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = daily_reports.company_id
      and me.is_active = true
  )
);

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

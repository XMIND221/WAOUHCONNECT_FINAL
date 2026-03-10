create or replace view public.dashboard_stats as
select
  c.id as company_id,
  (
    select count(*)
    from public.user_profiles up
    where up.company_id = c.id
      and up.is_active = true
  )::bigint as total_members,
  (
    select count(*)
    from public.tasks t
    where t.company_id = c.id
  )::bigint as total_tasks,
  (
    select count(*)
    from public.tasks t
    where t.company_id = c.id
      and t.status = 'done'
  )::bigint as tasks_done,
  (
    select count(*)
    from public.tasks t
    where t.company_id = c.id
      and t.status = 'in_progress'
  )::bigint as tasks_in_progress,
  (
    select count(*)
    from public.tasks t
    where t.company_id = c.id
      and t.status <> 'done'
      and t.due_date is not null
      and t.due_date < now()
  )::bigint as tasks_overdue,
  (
    select count(*)
    from public.messages m
    join public.user_profiles up on up.user_id = m.sender_id
    where up.company_id = c.id
      and m.created_at::date = current_date
  )::bigint as messages_today
from public.companies c;

create or replace view public.tasks_by_user as
select
  up.company_id,
  up.user_id,
  count(t.id)::bigint as tasks_assigned,
  count(*) filter (where t.status = 'done')::bigint as tasks_done
from public.user_profiles up
left join public.tasks t on t.assigned_to = up.user_id
  and t.company_id = up.company_id
where up.is_active = true
group by up.company_id, up.user_id;

create or replace view public.activity_today as
select
  c.id as company_id,
  (
    select count(*)
    from public.messages m
    join public.user_profiles up on up.user_id = m.sender_id
    where up.company_id = c.id
      and m.created_at::date = current_date
  )::bigint as messages_today,
  (
    select count(*)
    from public.tasks t
    where t.company_id = c.id
      and t.created_at::date = current_date
  )::bigint as tasks_created_today
from public.companies c;

create or replace view public.dashboard_messages_trend_7d as
with days as (
  select generate_series(current_date - interval '6 day', current_date, interval '1 day')::date as day
)
select
  c.id as company_id,
  d.day,
  coalesce((
    select count(*)
    from public.messages m
    join public.user_profiles up on up.user_id = m.sender_id
    where up.company_id = c.id
      and m.created_at::date = d.day
  ), 0)::bigint as messages_count
from public.companies c
cross join days d;

create or replace view public.dashboard_tasks_trend_7d as
with days as (
  select generate_series(current_date - interval '6 day', current_date, interval '1 day')::date as day
)
select
  c.id as company_id,
  d.day,
  coalesce((
    select count(*)
    from public.tasks t
    where t.company_id = c.id
      and t.created_at::date = d.day
  ), 0)::bigint as tasks_created_count
from public.companies c
cross join days d;

grant select on public.dashboard_stats to authenticated;
grant select on public.tasks_by_user to authenticated;
grant select on public.activity_today to authenticated;
grant select on public.dashboard_messages_trend_7d to authenticated;
grant select on public.dashboard_tasks_trend_7d to authenticated;

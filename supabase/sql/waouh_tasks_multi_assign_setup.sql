create table if not exists public.task_assignees (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  assigned_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (task_id, user_id)
);

create index if not exists idx_task_assignees_task on public.task_assignees(task_id);
create index if not exists idx_task_assignees_user on public.task_assignees(user_id);
create index if not exists idx_task_assignees_company on public.task_assignees(company_id);

-- Backfill old single assignee data.
insert into public.task_assignees (task_id, user_id, company_id, assigned_by)
select t.id, t.assigned_to, t.company_id, t.created_by
from public.tasks t
where t.assigned_to is not null
on conflict (task_id, user_id) do nothing;

alter table public.task_assignees enable row level security;

drop policy if exists "task_assignees_select_same_company" on public.task_assignees;
create policy "task_assignees_select_same_company"
on public.task_assignees
for select
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = task_assignees.company_id
      and me.is_active = true
  )
);

drop policy if exists "task_assignees_insert_admin_manager_same_company" on public.task_assignees;
create policy "task_assignees_insert_admin_manager_same_company"
on public.task_assignees
for insert
with check (
  assigned_by = auth.uid()
  and exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = task_assignees.company_id
      and me.is_active = true
      and me.role in ('super_admin', 'directeur', 'admin', 'com_digital', 'achat_vente', 'rh')
  )
);

drop policy if exists "task_assignees_delete_admin_manager_same_company" on public.task_assignees;
create policy "task_assignees_delete_admin_manager_same_company"
on public.task_assignees
for delete
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = task_assignees.company_id
      and me.is_active = true
      and me.role in ('super_admin', 'directeur', 'admin', 'com_digital', 'achat_vente', 'rh')
  )
);

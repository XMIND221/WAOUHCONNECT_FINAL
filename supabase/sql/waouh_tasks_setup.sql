create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  title text not null,
  description text not null default '',
  status text not null check (status in ('todo', 'in_progress', 'done', 'blocked')),
  priority text not null check (priority in ('low', 'medium', 'high')),
  created_by uuid not null references auth.users(id) on delete restrict,
  assigned_to uuid references auth.users(id) on delete set null,
  due_date timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.task_activity (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_tasks_company_id on public.tasks(company_id);
create index if not exists idx_tasks_status on public.tasks(status);
create index if not exists idx_tasks_assigned_to on public.tasks(assigned_to);
create index if not exists idx_tasks_due_date on public.tasks(due_date);
create index if not exists idx_task_comments_task_id on public.task_comments(task_id);
create index if not exists idx_task_activity_task_id on public.task_activity(task_id);

alter table public.tasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.task_activity enable row level security;

drop policy if exists "tasks_select_same_company" on public.tasks;
create policy "tasks_select_same_company"
on public.tasks
for select
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = tasks.company_id
      and me.is_active = true
  )
);

drop policy if exists "tasks_insert_admin_manager_same_company" on public.tasks;
create policy "tasks_insert_admin_manager_same_company"
on public.tasks
for insert
with check (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = tasks.company_id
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
  and created_by = auth.uid()
);

drop policy if exists "tasks_update_admin_manager_same_company" on public.tasks;
create policy "tasks_update_admin_manager_same_company"
on public.tasks
for update
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = tasks.company_id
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
      and me.company_id = tasks.company_id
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

drop policy if exists "task_comments_select_same_company" on public.task_comments;
create policy "task_comments_select_same_company"
on public.task_comments
for select
using (
  exists (
    select 1
    from public.tasks t
    join public.user_profiles me on me.company_id = t.company_id
    where t.id = task_comments.task_id
      and me.user_id = auth.uid()
      and me.is_active = true
  )
);

drop policy if exists "task_comments_insert_same_company" on public.task_comments;
create policy "task_comments_insert_same_company"
on public.task_comments
for insert
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.tasks t
    join public.user_profiles me on me.company_id = t.company_id
    where t.id = task_comments.task_id
      and me.user_id = auth.uid()
      and me.is_active = true
  )
);

drop policy if exists "task_activity_select_same_company" on public.task_activity;
create policy "task_activity_select_same_company"
on public.task_activity
for select
using (
  exists (
    select 1
    from public.tasks t
    join public.user_profiles me on me.company_id = t.company_id
    where t.id = task_activity.task_id
      and me.user_id = auth.uid()
      and me.is_active = true
  )
);

drop policy if exists "task_activity_insert_same_company" on public.task_activity;
create policy "task_activity_insert_same_company"
on public.task_activity
for insert
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.tasks t
    join public.user_profiles me on me.company_id = t.company_id
    where t.id = task_activity.task_id
      and me.user_id = auth.uid()
      and me.is_active = true
  )
);

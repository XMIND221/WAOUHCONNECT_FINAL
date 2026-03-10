create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('message', 'task_assigned', 'task_completed', 'file_uploaded', 'notification')),
  user_id uuid not null references auth.users(id) on delete cascade,
  related_id uuid,
  message text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_activities_user_created_at on public.activities(user_id, created_at desc);
create index if not exists idx_activities_type on public.activities(type);

alter table public.activities enable row level security;

drop policy if exists "activities_select_own" on public.activities;
create policy "activities_select_own"
on public.activities
for select
using (user_id = auth.uid());

create or replace function public.activity_on_message_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.activities (type, user_id, related_id, message)
  select
    'message',
    cp.user_id,
    new.id,
    left(new.content, 300)
  from public.conversation_participants cp
  where cp.conversation_id = new.conversation_id
    and cp.user_id <> new.sender_id;

  return new;
end;
$$;

create or replace function public.activity_on_task_assigned()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.assigned_to is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and new.assigned_to is not distinct from old.assigned_to then
    return new;
  end if;

  insert into public.activities (type, user_id, related_id, message)
  values (
    'task_assigned',
    new.assigned_to,
    new.id,
    'Tache assignee: ' || coalesce(new.title, 'Sans titre')
  );

  return new;
end;
$$;

create or replace function public.activity_on_task_completed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_user_id uuid;
begin
  if tg_op <> 'UPDATE' then
    return new;
  end if;

  if old.status is not distinct from new.status or new.status <> 'done' then
    return new;
  end if;

  target_user_id := coalesce(new.assigned_to, new.created_by);
  if target_user_id is null then
    return new;
  end if;

  insert into public.activities (type, user_id, related_id, message)
  values (
    'task_completed',
    target_user_id,
    new.id,
    'Tache terminee: ' || coalesce(new.title, 'Sans titre')
  );

  return new;
end;
$$;

create or replace function public.activity_on_file_uploaded_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.activities (type, user_id, related_id, message)
  select
    'file_uploaded',
    up.user_id,
    new.id,
    'Nouveau fichier: ' || coalesce(new.name, 'Sans nom')
  from public.user_profiles up
  where up.company_id = new.company_id
    and up.is_active = true;

  return new;
end;
$$;

create or replace function public.activity_on_notification_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.activities (type, user_id, related_id, message)
  values (
    'notification',
    new.user_id,
    new.id,
    coalesce(new.title, 'Notification') || ': ' || coalesce(new.content, '')
  );

  return new;
end;
$$;

drop trigger if exists trg_activity_message_insert on public.messages;
create trigger trg_activity_message_insert
after insert on public.messages
for each row execute function public.activity_on_message_insert();

drop trigger if exists trg_activity_task_assigned on public.tasks;
create trigger trg_activity_task_assigned
after insert or update of assigned_to on public.tasks
for each row execute function public.activity_on_task_assigned();

drop trigger if exists trg_activity_task_completed on public.tasks;
create trigger trg_activity_task_completed
after update of status on public.tasks
for each row execute function public.activity_on_task_completed();

drop trigger if exists trg_activity_file_uploaded_insert on public.files;
create trigger trg_activity_file_uploaded_insert
after insert on public.files
for each row execute function public.activity_on_file_uploaded_insert();

drop trigger if exists trg_activity_notification_insert on public.notifications;
create trigger trg_activity_notification_insert
after insert on public.notifications
for each row execute function public.activity_on_notification_insert();

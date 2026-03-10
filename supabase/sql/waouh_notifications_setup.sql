create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  title text not null,
  content text not null,
  entity_type text,
  entity_id uuid,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_company_id on public.notifications(company_id);
create index if not exists idx_notifications_user_id on public.notifications(user_id);
create index if not exists idx_notifications_is_read on public.notifications(is_read);
create index if not exists idx_notifications_created_at on public.notifications(created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "notifications_select_own_same_company" on public.notifications;
create policy "notifications_select_own_same_company"
on public.notifications
for select
using (
  user_id = auth.uid()
  and exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = notifications.company_id
      and me.is_active = true
  )
);

drop policy if exists "notifications_update_own_same_company" on public.notifications;
create policy "notifications_update_own_same_company"
on public.notifications
for update
using (
  user_id = auth.uid()
  and exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = notifications.company_id
      and me.is_active = true
  )
)
with check (
  user_id = auth.uid()
);

create or replace function public.notify_on_message_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sender_company_id uuid;
begin
  select up.company_id into sender_company_id
  from public.user_profiles up
  where up.user_id = new.sender_id
  limit 1;

  if sender_company_id is null then
    return new;
  end if;

  insert into public.notifications (company_id, user_id, type, title, content, entity_type, entity_id)
  select
    sender_company_id,
    cp.user_id,
    'message',
    'Nouveau message',
    left(new.content, 300),
    'message',
    new.id
  from public.conversation_participants cp
  where cp.conversation_id = new.conversation_id
    and cp.user_id <> new.sender_id
    and exists (
      select 1
      from public.user_profiles up
      where up.user_id = cp.user_id
        and up.company_id = sender_company_id
        and up.is_active = true
    );

  return new;
end;
$$;

create or replace function public.notify_on_task_assigned()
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

  insert into public.notifications (company_id, user_id, type, title, content, entity_type, entity_id)
  values (
    new.company_id,
    new.assigned_to,
    'task_assigned',
    'Nouvelle tache assignee',
    'Tache: ' || new.title,
    'task',
    new.id
  );

  return new;
end;
$$;

create or replace function public.notify_on_task_comment_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_company_id uuid;
  target_assigned_to uuid;
  target_created_by uuid;
  target_title text;
begin
  select t.company_id, t.assigned_to, t.created_by, t.title
  into target_company_id, target_assigned_to, target_created_by, target_title
  from public.tasks t
  where t.id = new.task_id
  limit 1;

  if target_company_id is null then
    return new;
  end if;

  insert into public.notifications (company_id, user_id, type, title, content, entity_type, entity_id)
  select
    target_company_id,
    recipient.user_id,
    'task_comment',
    'Nouveau commentaire de tache',
    'Tache: ' || coalesce(target_title, 'Sans titre'),
    'task_comment',
    new.id
  from (
    select target_assigned_to as user_id
    union
    select target_created_by as user_id
  ) recipient
  where recipient.user_id is not null
    and recipient.user_id <> new.user_id;

  return new;
end;
$$;

create or replace function public.notify_on_file_uploaded_insert()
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
    'file_uploaded',
    'Nouveau fichier partage',
    'Fichier: ' || new.name,
    'file',
    new.id
  from public.user_profiles up
  where up.company_id = new.company_id
    and up.is_active = true
    and up.user_id <> new.uploaded_by;

  return new;
end;
$$;

drop trigger if exists trg_notify_message_insert on public.messages;
create trigger trg_notify_message_insert
after insert on public.messages
for each row execute function public.notify_on_message_insert();

drop trigger if exists trg_notify_task_assigned on public.tasks;
create trigger trg_notify_task_assigned
after insert or update of assigned_to on public.tasks
for each row execute function public.notify_on_task_assigned();

drop trigger if exists trg_notify_task_comment_insert on public.task_comments;
create trigger trg_notify_task_comment_insert
after insert on public.task_comments
for each row execute function public.notify_on_task_comment_insert();

drop trigger if exists trg_notify_file_uploaded_insert on public.files;
create trigger trg_notify_file_uploaded_insert
after insert on public.files
for each row execute function public.notify_on_file_uploaded_insert();

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  name text,
  is_group boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_participants (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_conversation_participants_user on public.conversation_participants(user_id);
create index if not exists idx_conversation_participants_conversation on public.conversation_participants(conversation_id);
create index if not exists idx_messages_conversation on public.messages(conversation_id, created_at desc);

alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;

create or replace function public.can_access_conversation(target_conversation_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.conversation_participants cp
    where cp.conversation_id = target_conversation_id
      and cp.user_id = auth.uid()
  );
$$;

grant execute on function public.can_access_conversation(uuid) to authenticated;

drop policy if exists "conversations_select_if_participant" on public.conversations;
create policy "conversations_select_if_participant"
on public.conversations
for select
using (
  public.can_access_conversation(conversations.id)
);

drop policy if exists "conversations_insert_authenticated" on public.conversations;
create policy "conversations_insert_authenticated"
on public.conversations
for insert
with check (auth.uid() is not null);

drop policy if exists "conversation_participants_select_same_conversation" on public.conversation_participants;
create policy "conversation_participants_select_same_conversation"
on public.conversation_participants
for select
using (
  public.can_access_conversation(conversation_participants.conversation_id)
);

drop policy if exists "conversation_participants_insert_same_company" on public.conversation_participants;
create policy "conversation_participants_insert_same_company"
on public.conversation_participants
for insert
with check (
  auth.uid() is not null
  and (
    conversation_participants.user_id = auth.uid()
    or public.can_access_conversation(conversation_participants.conversation_id)
  )
  and exists (
    select 1
    from public.user_profiles me_profile
    join public.user_profiles target_profile on target_profile.user_id = conversation_participants.user_id
    where me_profile.user_id = auth.uid()
      and me_profile.company_id = target_profile.company_id
      and me_profile.is_active = true
      and target_profile.is_active = true
  )
);

drop policy if exists "messages_select_if_participant" on public.messages;
create policy "messages_select_if_participant"
on public.messages
for select
using (
  public.can_access_conversation(messages.conversation_id)
);

drop policy if exists "messages_insert_if_participant" on public.messages;
create policy "messages_insert_if_participant"
on public.messages
for insert
with check (
  sender_id = auth.uid()
  and public.can_access_conversation(messages.conversation_id)
);

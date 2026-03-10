create table if not exists public.crm_leads (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  company_name text,
  email text,
  phone text,
  status text not null default 'new' check (status in ('new', 'contacted', 'proposal', 'won', 'lost')),
  notes text,
  owner_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_crm_leads_company_created on public.crm_leads(company_id, created_at desc);
create index if not exists idx_crm_leads_status on public.crm_leads(status);

alter table public.crm_leads enable row level security;

drop policy if exists "crm_leads_select_same_company" on public.crm_leads;
create policy "crm_leads_select_same_company"
on public.crm_leads
for select
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = crm_leads.company_id
      and me.is_active = true
  )
);

drop policy if exists "crm_leads_insert_same_company" on public.crm_leads;
create policy "crm_leads_insert_same_company"
on public.crm_leads
for insert
with check (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = crm_leads.company_id
      and me.is_active = true
  )
);

drop policy if exists "crm_leads_update_same_company" on public.crm_leads;
create policy "crm_leads_update_same_company"
on public.crm_leads
for update
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = crm_leads.company_id
      and me.is_active = true
  )
)
with check (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = crm_leads.company_id
      and me.is_active = true
  )
);

do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'role_permissions'
  ) then
    alter table public.role_permissions
      drop constraint if exists role_permissions_module_check;

    alter table public.role_permissions
      add constraint role_permissions_module_check
      check (module in ('dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'crm', 'admin_members', 'notifications'));
  end if;
end $$;

create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete restrict,
  name text not null,
  path text not null default '',
  type text not null default 'application/octet-stream',
  size int not null default 0,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists idx_files_company_id on public.files(company_id);
create index if not exists idx_files_created_at on public.files(created_at desc);
create index if not exists idx_files_uploaded_by on public.files(uploaded_by);

alter table public.files enable row level security;

drop policy if exists "files_select_same_company" on public.files;
create policy "files_select_same_company"
on public.files
for select
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = files.company_id
      and me.is_active = true
  )
);

drop policy if exists "files_insert_admin_manager_same_company" on public.files;
create policy "files_insert_admin_manager_same_company"
on public.files
for insert
with check (
  uploaded_by = auth.uid()
  and exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = files.company_id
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

drop policy if exists "files_update_admin_manager_same_company" on public.files;
create policy "files_update_admin_manager_same_company"
on public.files
for update
using (
  exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.company_id = files.company_id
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
      and me.company_id = files.company_id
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

insert into storage.buckets (id, name, public)
values ('company-files', 'company-files', false)
on conflict (id) do nothing;

drop policy if exists "storage_company_files_select_same_company" on storage.objects;
create policy "storage_company_files_select_same_company"
on storage.objects
for select
using (
  bucket_id = 'company-files'
  and exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.is_active = true
      and split_part(storage.objects.name, '/', 1) = me.company_id::text
  )
);

drop policy if exists "storage_company_files_insert_admin_manager" on storage.objects;
create policy "storage_company_files_insert_admin_manager"
on storage.objects
for insert
with check (
  bucket_id = 'company-files'
  and auth.uid() is not null
  and split_part(storage.objects.name, '/', 1) <> ''
  and split_part(storage.objects.name, '/', 2) <> ''
  and split_part(storage.objects.name, '/', 3) <> ''
  and exists (
    select 1
    from public.user_profiles me
    where me.user_id = auth.uid()
      and me.is_active = true
      and me.role in (
        'super_admin',
        'directeur',
        'admin',
        'com_digital',
        'achat_vente',
        'rh'
      )
      and split_part(storage.objects.name, '/', 1) = me.company_id::text
  )
);

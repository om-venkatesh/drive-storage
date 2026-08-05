create table files (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('file', 'folder')),
  parent_id uuid references files(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text,
  is_trashed boolean not null default false,
  created_at timestamptz not null default now()
);

alter table files enable row level security;

create table shares (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references files(id) on delete cascade,
  shared_with_user_id uuid not null references auth.users(id) on delete cascade,
  permission text not null check (permission in ('read', 'write')),
  created_at timestamptz not null default now(),
  unique (file_id, shared_with_user_id)
);

alter table shares enable row level security;

create or replace function public.user_has_file_access(
  target_file_id uuid,
  required_permission text default 'read'
)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from shares
    where shares.file_id = target_file_id
    and shares.shared_with_user_id = auth.uid()
    and (required_permission = 'read' or shares.permission = 'write')
  );
$$;

create or replace function public.get_user_id_by_email(lookup_email text)
returns uuid
language sql
security definer
set search_path = public
as $$
  select id from auth.users where email = lookup_email limit 1;
$$;

create policy "Users can view their own files"
on files
for select
using (auth.uid() = owner_id);

create policy "Shared users can view files shared with them"
on files
for select
using (
  public.user_has_file_access(id, 'read')
);

create policy "Users can insert their own files"
on files
for insert
with check (auth.uid() = owner_id);

create policy "Users can update their own files"
on files
for update
using (auth.uid() = owner_id)
with check (auth.uid() = owner_id);

create policy "Write-shared users can update files shared with them"
on files
for update
using (
  public.user_has_file_access(id, 'write')
)
with check (
  public.user_has_file_access(id, 'write')
);

create policy "Users can delete their own files"
on files
for delete
using (auth.uid() = owner_id);

create policy "Owners can view shares on their files"
on shares
for select
using (
  exists (
    select 1 from files
    where files.id = shares.file_id
    and files.owner_id = auth.uid()
  )
);

create policy "Recipients can view shares directed at them"
on shares
for select
using (
  shared_with_user_id = auth.uid()
);

create policy "Owners can create shares on their files"
on shares
for insert
with check (
  exists (
    select 1 from files
    where files.id = shares.file_id
    and files.owner_id = auth.uid()
  )
);

create policy "Owners can update shares on their files"
on shares
for update
using (
  exists (
    select 1 from files
    where files.id = shares.file_id
    and files.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from files
    where files.id = shares.file_id
    and files.owner_id = auth.uid()
  )
);

create policy "Owners can delete shares on their files"
on shares
for delete
using (
  exists (
    select 1 from files
    where files.id = shares.file_id
    and files.owner_id = auth.uid()
  )
);

create policy "Users can view their own storage files"
on storage.objects
for select
using (
  bucket_id = 'files'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users can upload their own storage files"
on storage.objects
for insert
with check (
  bucket_id = 'files'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users can update their own storage files"
on storage.objects
for update
using (
  bucket_id = 'files'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users can delete their own storage files"
on storage.objects
for delete
using (
  bucket_id = 'files'
  and (storage.foldername(name))[1] = auth.uid()::text
);


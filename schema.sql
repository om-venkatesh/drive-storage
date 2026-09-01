create table files (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('file', 'folder')),
  parent_id uuid references files(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_path text,
  size bigint not null default 0,
  is_starred boolean not null default false,
  is_trashed boolean not null default false,
  trashed_at timestamptz,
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

-- Global application settings — single row (id = 1), controlled by the owner
-- from the /admin page. Updates are restricted to admins via RLS.
create table app_settings (
  id int primary key default 1 check (id = 1),
  default_quota_bytes bigint not null default 1073741824,
  trash_retention_days int not null default 30 check (trash_retention_days >= 1),
  auto_delete_enabled boolean not null default true,
  max_file_size_bytes bigint,
  admin_ids uuid[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table app_settings enable row level security;

insert into app_settings (id) values (1) on conflict (id) do nothing;

-- To unlock the /admin page for yourself, add your user id:
--   update app_settings set admin_ids = admin_ids || '<your-auth-user-id>';

-- Per-user storage usage counter (kept in sync by triggers on storage.objects)
-- with an optional per-user quota override (null = use the global default).
create table user_storage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  used_bytes bigint not null default 0,
  quota_bytes bigint
);

alter table user_storage enable row level security;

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

-- Effective quota for a user: per-user override, else the global default.
create or replace function public.get_user_quota(target_user_id uuid)
returns bigint
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (select quota_bytes from user_storage where user_id = target_user_id),
    (select default_quota_bytes from app_settings where id = 1),
    0
  );
$$;

create or replace function public.get_retention_days()
returns int
language sql
security definer
set search_path = public
stable
as $$
  select trash_retention_days from app_settings where id = 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from app_settings
    where id = 1 and auth.uid() = any (admin_ids)
  );
$$;

-- ---------------------------------------------------------------------------
-- Quota enforcement on storage.objects (bucket "files").
-- Runs inside the upload/delete transaction, so it cannot be bypassed from
-- the client and cannot drift from actual usage.
-- ---------------------------------------------------------------------------

-- BEFORE INSERT: reject uploads that exceed the user's quota.
create or replace function public.handle_storage_object_insert()
returns trigger
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  v_owner uuid;
  v_file_size bigint;
  v_used bigint;
  v_quota bigint;
  v_max_file_size bigint;
begin
  if new.bucket_id is distinct from 'files' then
    return new;
  end if;

  -- Owner is the first path segment: {owner_id}/{timestamp}-{name}
  begin
    v_owner := (storage.foldername(new.name))[1]::uuid;
  exception when others then
    raise exception 'INVALID_STORAGE_PATH: objects must live under {user_id}/';
  end;

  v_file_size := coalesce((new.metadata->>'size')::bigint, 0);

  -- Optional per-file size limit
  select max_file_size_bytes into v_max_file_size from app_settings where id = 1;
  if v_max_file_size is not null and v_file_size > v_max_file_size then
    raise exception 'FILE_TOO_LARGE: % is larger than the maximum allowed file size', new.name;
  end if;

  -- Ensure a counter row exists, then lock it (race-safe per user)
  insert into user_storage (user_id, used_bytes)
  values (v_owner, v_file_size)
  on conflict (user_id) do nothing;

  select used_bytes into v_used
  from user_storage
  where user_id = v_owner
  for update;

  if v_used is null then
    v_used := 0;
  end if;

  v_quota := public.get_user_quota(v_owner);

  if v_used + v_file_size > v_quota then
    raise exception 'STORAGE_QUOTA_EXCEEDED: not enough storage space for %', new.name;
  end if;

  update user_storage
  set used_bytes = used_bytes + v_file_size
  where user_id = v_owner;

  return new;
end;
$$;

-- AFTER DELETE: release the bytes.
create or replace function public.handle_storage_object_delete()
returns trigger
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  v_owner uuid;
begin
  if old.bucket_id is distinct from 'files' then
    return old;
  end if;

  begin
    v_owner := (storage.foldername(old.name))[1]::uuid;
  exception when others then
    return old; -- not a {user_id}/-prefixed object; nothing to release
  end;

  update user_storage
  set used_bytes = greatest(
        used_bytes - coalesce((old.metadata->>'size')::bigint, 0), 0)
  where user_id = v_owner;

  return old;
end;
$$;

-- AFTER UPDATE: adjust for size deltas (e.g. upserts/overwrites).
create or replace function public.handle_storage_object_update()
returns trigger
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  v_owner uuid;
  v_delta bigint;
begin
  if new.bucket_id is distinct from 'files' then
    return new;
  end if;

  begin
    v_owner := (storage.foldername(new.name))[1]::uuid;
  exception when others then
    return new;
  end;

  v_delta := coalesce((new.metadata->>'size')::bigint, 0)
           - coalesce((old.metadata->>'size')::bigint, 0);

  update user_storage
  set used_bytes = greatest(used_bytes + v_delta, 0)
  where user_id = v_owner;

  return new;
end;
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

-- ---------------------------------------------------------------------------
-- Trash lifecycle
-- ---------------------------------------------------------------------------

-- Maintain trashed_at automatically on is_trashed transitions.
create or replace function public.set_trashed_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.is_trashed then
      new.trashed_at := now();
    end if;
  elsif tg_op = 'UPDATE' then
    if new.is_trashed and not old.is_trashed then
      new.trashed_at := now();
    elsif not new.is_trashed and old.is_trashed then
      new.trashed_at := null;
    end if;
  end if;
  return new;
end;
$$;

-- Remove the Storage object whenever a files row is deleted. This also fires
-- for cascaded deletes of folder children, so purging a folder cleans up
-- every nested object. Without this trigger, permanently deleted rows would
-- leave orphaned objects behind that still consume quota.
create or replace function public.purge_file_storage_object()
returns trigger
language plpgsql
security definer
set search_path = public, storage
as $$
begin
  if old.storage_path is not null then
    delete from storage.objects
    where bucket_id = 'files'
      and name = old.storage_path;
  end if;
  return old;
end;
$$;

-- Permanently delete trashed items older than the configured retention.
-- Scheduled daily via pg_cron (see bottom of this file). Folder children are
-- removed by the cascade, and each row's Storage object by the trigger above.
create or replace function public.purge_expired_trash()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_enabled boolean;
  v_retention int;
begin
  select auto_delete_enabled, trash_retention_days
  into v_enabled, v_retention
  from app_settings
  where id = 1;

  if coalesce(v_enabled, false) then
    delete from files
    where is_trashed
      and trashed_at is not null
      and trashed_at < now() - make_interval(days => v_retention);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin helpers (each guards itself with is_admin())
-- ---------------------------------------------------------------------------

create or replace function public.list_user_storage()
returns table (
  user_id uuid,
  email text,
  used_bytes bigint,
  quota_bytes bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN: admin only';
  end if;

  return query
    select
      u.id,
      u.email,
      coalesce(us.used_bytes, 0),
      us.quota_bytes
    from auth.users u
    left join user_storage us on us.user_id = u.id
    order by u.email;
end;
$$;

create or replace function public.set_user_quota(
  target_user_id uuid,
  new_quota_bytes bigint
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN: admin only';
  end if;

  insert into user_storage (user_id, quota_bytes)
  values (target_user_id, new_quota_bytes)
  on conflict (user_id) do update
    set quota_bytes = excluded.quota_bytes;
end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create trigger files_set_trashed_at
before insert or update of is_trashed on files
for each row
execute function public.set_trashed_at();

create trigger files_purge_storage_object
after delete on files
for each row
execute function public.purge_file_storage_object();

create trigger storage_enforce_quota
before insert on storage.objects
for each row
execute function public.handle_storage_object_insert();

create trigger storage_usage_on_delete
after delete on storage.objects
for each row
execute function public.handle_storage_object_delete();

create trigger storage_usage_on_update
after update on storage.objects
for each row
execute function public.handle_storage_object_update();

-- ---------------------------------------------------------------------------
-- RLS policies for the new tables
-- ---------------------------------------------------------------------------
create policy "Authenticated users can view app settings"
on app_settings
for select
to authenticated
using (true);

create policy "Admins can update app settings"
on app_settings
for update
to authenticated
using (auth.uid() = any (admin_ids))
with check (auth.uid() = any (admin_ids));

create policy "Users can view their own storage usage"
on user_storage
for select
to authenticated
using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Auto-delete scheduler (pg_cron)
-- If pg_cron can't be enabled here, turn it on under Database -> Extensions
-- in the Supabase dashboard, then re-run this file — or schedule manually:
--   select cron.schedule('purge-expired-trash', '0 3 * * *',
--     $$select public.purge_expired_trash()$$);
-- ---------------------------------------------------------------------------
do $$
begin
  create extension if not exists pg_cron;
exception
  when others then
    raise notice 'pg_cron could not be enabled: %', sqlerrm;
end
$$;

do $cron$
begin
  if to_regclass('cron.job') is not null then
    perform cron.unschedule(jobid)
    from cron.job
    where jobname = 'purge-expired-trash';

    perform cron.schedule(
      'purge-expired-trash',
      '0 3 * * *',
      $$select public.purge_expired_trash()$$
    );
  else
    raise notice 'pg_cron is not enabled — auto-delete starts once you enable it and re-run this file';
  end if;
end
$cron$;

-- ---------------------------------------------------------------------------
-- Admin notifications (broadcast to all users)
-- ---------------------------------------------------------------------------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table notifications enable row level security;

-- Every authenticated user can read broadcasts
create policy "Authenticated users can view notifications"
on notifications
for select
to authenticated
using (true);

-- Only admins can broadcast
create policy "Admins can create notifications"
on notifications
for insert
to authenticated
with check (public.is_admin());

-- Only admins can remove broadcasts
create policy "Admins can delete notifications"
on notifications
for delete
to authenticated
using (public.is_admin());

-- Per-user read receipts so each user controls their own unread state
create table notification_reads (
  notification_id uuid not null references notifications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id, user_id)
);

alter table notification_reads enable row level security;

create policy "Users can view their own notification reads"
on notification_reads
for select
to authenticated
using (user_id = auth.uid());

create policy "Users can mark notifications as read"
on notification_reads
for insert
to authenticated
with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- File activity log (audit trail)
-- Events are written exclusively by the trigger below (security definer);
-- file_id is nullable and FK-free so events survive row deletion.
-- ---------------------------------------------------------------------------
create table file_events (
  id uuid primary key default gen_random_uuid(),
  file_id uuid,
  file_name text not null,
  owner_id uuid not null,
  actor_id uuid,
  action text not null
    check (action in ('upload', 'trash', 'restore', 'rename', 'move', 'delete')),
  detail text,
  created_at timestamptz not null default now()
);

alter table file_events enable row level security;

create policy "Admins can view all file activity"
on file_events
for select
to authenticated
using (public.is_admin());

create policy "Users can view their own file activity"
on file_events
for select
to authenticated
using (owner_id = auth.uid());

create or replace function public.log_file_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.type = 'file' then
      insert into file_events (file_id, file_name, owner_id, actor_id, action)
      values (new.id, new.name, new.owner_id, auth.uid(), 'upload');
    end if;
    return new;
  elsif tg_op = 'UPDATE' then
    if not old.is_trashed and new.is_trashed then
      insert into file_events (file_id, file_name, owner_id, actor_id, action)
      values (new.id, new.name, new.owner_id, auth.uid(), 'trash');
    elsif old.is_trashed and not new.is_trashed then
      insert into file_events (file_id, file_name, owner_id, actor_id, action)
      values (new.id, new.name, new.owner_id, auth.uid(), 'restore');
    elsif old.name is distinct from new.name then
      insert into file_events (file_id, file_name, owner_id, actor_id, action, detail)
      values (new.id, new.name, new.owner_id, auth.uid(), 'rename',
              old.name || ' -> ' || new.name);
    elsif old.parent_id is distinct from new.parent_id then
      insert into file_events (file_id, file_name, owner_id, actor_id, action, detail)
      values (new.id, new.name, new.owner_id, auth.uid(), 'move',
              'to ' || coalesce((select name from files where id = new.parent_id), 'My Drive'));
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    insert into file_events (file_name, owner_id, actor_id, action)
    values (old.name, old.owner_id, auth.uid(), 'delete');
    return old;
  end if;
  return null;
end;
$$;

create trigger files_log_activity
after insert or update or delete on files
for each row
execute function public.log_file_event();

create or replace function public.list_recent_events(limit_count int default 50)
returns table (
  id uuid,
  file_name text,
  action text,
  detail text,
  actor_email text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN: admin only';
  end if;

  return query
    select
      e.id,
      e.file_name,
      e.action,
      e.detail,
      u.email,
      e.created_at
    from file_events e
    left join auth.users u on u.id = e.actor_id
    order by e.created_at desc
    limit limit_count;
end;
$$;




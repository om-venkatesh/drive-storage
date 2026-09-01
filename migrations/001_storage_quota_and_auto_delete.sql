-- ============================================================================
-- Migration 001 — Storage quotas, auto-delete, and storage cleanup
--
-- Apply to an EXISTING project in the Supabase SQL Editor.
-- (Fresh projects can run schema.sql instead — it already includes all this.)
-- Safe to re-run.
--
-- Adds:
--   1. files.size / files.trashed_at columns (+ backfill)
--   2. app_settings  — owner-controlled global settings (single row)
--   3. user_storage  — per-user usage counter (kept in sync by triggers)
--   4. Quota enforcement on storage.objects (over-quota uploads are rejected)
--   5. Storage-object cleanup when file rows are deleted (fixes orphan leak)
--   6. purge_expired_trash() + pg_cron schedule for auto-delete
--   7. Admin helpers: is_admin(), list_user_storage(), set_user_quota()
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. New columns on files
-- ---------------------------------------------------------------------------
alter table files add column if not exists size bigint not null default 0;
alter table files add column if not exists trashed_at timestamptz;

-- Backfill sizes from Storage metadata (rows that still have size = 0)
update files f
set size = coalesce((o.metadata->>'size')::bigint, 0)
from storage.objects o
where f.type = 'file'
  and f.storage_path is not null
  and o.bucket_id = 'files'
  and o.name = f.storage_path
  and f.size = 0;

-- Best-effort: rows already in the trash get an estimated trashed_at so they
-- participate in auto-delete (their exact trash time was never recorded).
update files
set trashed_at = coalesce(trashed_at, created_at)
where is_trashed
  and trashed_at is null;

-- ---------------------------------------------------------------------------
-- 2. app_settings — global settings, controlled by the application owner
-- ---------------------------------------------------------------------------
create table if not exists app_settings (
  id int primary key default 1 check (id = 1),
  default_quota_bytes bigint not null default 1073741824, -- 1 GiB
  trash_retention_days int not null default 30 check (trash_retention_days >= 1),
  auto_delete_enabled boolean not null default true,
  max_file_size_bytes bigint,                             -- null = unlimited
  admin_ids uuid[] not null default '{}',                 -- application owners
  updated_at timestamptz not null default now()
);

alter table app_settings enable row level security;

insert into app_settings (id) values (1) on conflict (id) do nothing;

-- IMPORTANT — to unlock the /admin page for yourself, add your user id:
--   update app_settings set admin_ids = admin_ids || '<your-auth-user-id>';

-- ---------------------------------------------------------------------------
-- 3. user_storage — per-user usage counter + optional quota override
-- ---------------------------------------------------------------------------
create table if not exists user_storage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  used_bytes bigint not null default 0,
  quota_bytes bigint                                      -- null = use default
);

alter table user_storage enable row level security;

-- Initialize counters for existing users from the Storage bucket
insert into user_storage (user_id, used_bytes)
select
  (storage.foldername(o.name))[1]::uuid,
  sum(coalesce((o.metadata->>'size')::bigint, 0))
from storage.objects o
where o.bucket_id = 'files'
  and (storage.foldername(o.name))[1] ~*
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
group by 1
on conflict (user_id) do update set used_bytes = excluded.used_bytes;

-- ---------------------------------------------------------------------------
-- 4. Helper functions
-- ---------------------------------------------------------------------------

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
-- 5. Quota enforcement on storage.objects (bucket "files")
--    Runs inside the INSERT/UPDATE/DELETE transaction, so it cannot be
--    bypassed from the client and cannot drift from actual usage.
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

-- ---------------------------------------------------------------------------
-- 6. Trash lifecycle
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
-- Scheduled daily via pg_cron (section 10). Folder children are removed by
-- the cascade, and each row's Storage object by the trigger above.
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
-- 7. Admin helpers (each guards itself with is_admin())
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
-- 8. Triggers
-- ---------------------------------------------------------------------------
drop trigger if exists files_set_trashed_at on files;
create trigger files_set_trashed_at
before insert or update of is_trashed on files
for each row
execute function public.set_trashed_at();

drop trigger if exists files_purge_storage_object on files;
create trigger files_purge_storage_object
after delete on files
for each row
execute function public.purge_file_storage_object();

drop trigger if exists storage_enforce_quota on storage.objects;
create trigger storage_enforce_quota
before insert on storage.objects
for each row
execute function public.handle_storage_object_insert();

drop trigger if exists storage_usage_on_delete on storage.objects;
create trigger storage_usage_on_delete
after delete on storage.objects
for each row
execute function public.handle_storage_object_delete();

drop trigger if exists storage_usage_on_update on storage.objects;
create trigger storage_usage_on_update
after update on storage.objects
for each row
execute function public.handle_storage_object_update();

-- ---------------------------------------------------------------------------
-- 9. RLS policies for the new tables
-- ---------------------------------------------------------------------------
drop policy if exists "Authenticated users can view app settings" on app_settings;
create policy "Authenticated users can view app settings"
on app_settings
for select
to authenticated
using (true);

drop policy if exists "Admins can update app settings" on app_settings;
create policy "Admins can update app settings"
on app_settings
for update
to authenticated
using (auth.uid() = any (admin_ids))
with check (auth.uid() = any (admin_ids));

drop policy if exists "Users can view their own storage usage" on user_storage;
create policy "Users can view their own storage usage"
on user_storage
for select
to authenticated
using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 10. Auto-delete scheduler (pg_cron)
--     If pg_cron can't be enabled here, turn it on under Database ->
--     Extensions in the Supabase dashboard, then re-run this file — or
--     schedule the job manually with:
--       select cron.schedule('purge-expired-trash', '0 3 * * *',
--         $$select public.purge_expired_trash()$$);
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

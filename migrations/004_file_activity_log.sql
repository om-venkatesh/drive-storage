-- ============================================================================
-- Migration 004 — File activity log (audit trail)
--
-- Apply to an EXISTING project in the Supabase SQL Editor.
-- (Fresh projects: schema.sql already includes all this.) Safe to re-run.
--
--   file_events — every upload / trash / restore / rename / move / delete is
--   recorded by a trigger (security definer, so clients cannot write it).
--   Admins see all events; users see their own (RLS). file_id is
--   intentionally nullable and FK-free so events survive row deletion.
-- ============================================================================

create table if not exists file_events (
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

-- Events are written exclusively by the trigger; nobody inserts by hand.
drop policy if exists "Admins can view all file activity" on file_events;
create policy "Admins can view all file activity"
on file_events
for select
to authenticated
using (public.is_admin());

drop policy if exists "Users can view their own file activity" on file_events;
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

drop trigger if exists files_log_activity on files;
create trigger files_log_activity
after insert or update or delete on files
for each row
execute function public.log_file_event();

-- Admin-only feed for the /admin page.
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

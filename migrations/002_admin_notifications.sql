-- ============================================================================
-- Migration 002 — Admin notifications (broadcast to all users)
--
-- Apply to an EXISTING project in the Supabase SQL Editor.
-- (Fresh projects: schema.sql already includes all this.) Safe to re-run.
--
--   notifications      — broadcast messages, created by admins only (RLS)
--   notification_reads — per-user read receipts (unread badges, mark as read)
-- ============================================================================

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table notifications enable row level security;

-- Every authenticated user can read broadcasts
drop policy if exists "Authenticated users can view notifications" on notifications;
create policy "Authenticated users can view notifications"
on notifications
for select
to authenticated
using (true);

-- Only admins can broadcast
drop policy if exists "Admins can create notifications" on notifications;
create policy "Admins can create notifications"
on notifications
for insert
to authenticated
with check (public.is_admin());

-- Only admins can remove broadcasts
drop policy if exists "Admins can delete notifications" on notifications;
create policy "Admins can delete notifications"
on notifications
for delete
to authenticated
using (public.is_admin());

-- Per-user read receipts so each user controls their own unread state
create table if not exists notification_reads (
  notification_id uuid not null references notifications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id, user_id)
);

alter table notification_reads enable row level security;

drop policy if exists "Users can view their own notification reads" on notification_reads;
create policy "Users can view their own notification reads"
on notification_reads
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can mark notifications as read" on notification_reads;
create policy "Users can mark notifications as read"
on notification_reads
for insert
to authenticated
with check (user_id = auth.uid());

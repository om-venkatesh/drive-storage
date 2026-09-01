# Drive Clone

A full-stack Google Drive clone built to go beyond a basic file manager — real nested folder structures, user-to-user sharing with granular permissions, and security enforced at the database level, not just hidden in the UI.

**Live demo:** [https://drive-storage-seven.vercel.app](https://drive-storage-seven.vercel.app)

## Features

- **Nested folders** — folders inside folders, unlimited depth, with breadcrumb navigation
- **File management** — upload (single or multiple files), download, rename, move, preview (images & PDFs)
- **Trash** — soft-delete with restore, or permanently delete
- **Sharing & permissions** — share files/folders with other users by email, with **Read** or **Write** access levels
- **Database-level security** — every permission is enforced via PostgreSQL Row Level Security (RLS), not just hidden buttons in the frontend. Even a direct API call can't bypass access control.
- **Search** — live, debounced search across owned and shared files
- **Bulk actions** — multi-select and bulk delete
- **Starred files** — star anything from My Drive or folders and find it under Starred
- **Drag & drop upload** — drop files into the upload zone on My Drive or inside any folder (or click it to browse)
- **Storage page** — usage vs. quota with a per-type breakdown (images, videos, documents, ...)
- **Storage quotas** — per-user limits enforced by the database itself, with a live "X of Y used" meter in the sidebar (Google Drive style)
- **Auto-delete** — trashed items are permanently deleted after an owner-configured retention period (daily pg_cron job), with a "deletes in N days" badge in Trash
- **Admin settings** — the application owner controls the default quota, per-user quota overrides, retention days, auto-delete on/off, max file size, and admin management on the `/admin` page
- **Toast notifications** — non-blocking feedback for uploads, deletes, shares, stars and errors
- **Admin notifications** — the owner can broadcast messages to every user, shown in a notification bell in the navbar (per-user read state)
- **Permission-aware UI** — action buttons only appear if the current user is actually allowed to use them
- **Responsive design** — working mobile navigation, touch-friendly layouts, no horizontal overflow

## Tech Stack

- [Next.js](https://nextjs.org/) (App Router) — framework, routing, Server & Client Components
- [React](https://react.dev/) — UI
- [Tailwind CSS](https://tailwindcss.com/) — styling
- [Supabase](https://supabase.com/) — Postgres database, Auth, and Storage
- [Lucide React](https://lucide.dev/) — icons

## Architecture Highlights

- **Nested folders** are implemented with a single self-referencing `parent_id` column on the `files` table — no depth limit, no special-case logic.
- **Sharing** uses a dedicated many-to-many `shares` join table (`file_id`, `shared_with_user_id`, `permission`), enabling one file to be shared with many users at different permission levels.
- **Row Level Security** policies enforce ownership and sharing rules directly in Postgres. Two `SECURITY DEFINER` functions (`user_has_file_access`, `get_user_id_by_email`) handle cross-table permission checks safely — including resolving a circular RLS recursion issue that came up when the `files` and `shares` policies referenced each other.
- **Storage** access mirrors the same permission model — private bucket, path-based ownership (`{owner_id}/{filename}`), with RLS policies extended to also respect shared access.
- **Storage quotas** are enforced by triggers on `storage.objects`: a `user_storage.used_bytes` counter is maintained inside the upload/delete transaction, so an over-quota upload is rejected by Postgres itself — the client can't bypass it by calling the API directly. Trashed files still count against the quota until permanently deleted (like Google Drive).
- **Storage cleanup** — deleting a `files` row ("delete forever" or the auto-purge) removes the underlying Storage object via a trigger, so no orphaned bytes are left in the bucket.
- **Auto-delete** — `files.trashed_at` is set automatically when an item enters the trash; a daily `pg_cron` job runs `purge_expired_trash()`, using the retention window and on/off switch from `app_settings`.

## Getting Started

```bash
npm install
```

Create a `.env.local` file with your Supabase credentials:

```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

**Fresh project:** run the full schema in `schema.sql` in your Supabase project's SQL editor. **Existing project:** run the files in `migrations/` in order (001–003) — they add the quota/auto-delete tables, notifications, starred files, backfill file sizes and usage counters, and schedule the cleanup job. Then give yourself admin access (required to open `/admin`):

```sql
update app_settings
set admin_ids = admin_ids || '<your-auth-user-id>';
```

Auto-delete requires the `pg_cron` extension — if it isn't enabled automatically, turn it on under **Database → Extensions** in the Supabase dashboard and re-run the migration.

Then start the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deployment

Deployed on Cloudfare, connected to this repository for automatic deployment on every push to `main`.

## Admin access & authentication

There is **no separate admin login** — admins use the same Supabase Auth email/password sign-in as every other user. Authorization is data-driven and enforced at the database level:

- A user is an admin when their auth user id appears in `app_settings.admin_ids` (single row, seeded via SQL).
- The `/admin` page checks this server-side and redirects non-admins.
- More importantly, RLS enforces it everywhere: only `admin_ids` can update `app_settings`, and only `is_admin()` users can insert/delete `notifications` or call the admin functions (`list_user_storage`, `set_user_quota`). Even a direct API call with a non-admin session is rejected by Postgres.

To grant or revoke admin access, update the array in the SQL editor:

```sql
-- find the user id
select id, email from auth.users;

-- grant admin
update app_settings set admin_ids = admin_ids || '<user-id>';

-- revoke admin
update app_settings set admin_ids = array_remove(admin_ids, '<user-id>');
```

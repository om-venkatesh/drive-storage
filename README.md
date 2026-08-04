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

## Getting Started

```bash
npm install
```

Create a `.env.local` file with your Supabase credentials:

```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Run the full schema in `schema.sql` against your Supabase project's SQL editor, then start the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deployment

Deployed on [Vercel](https://vercel.com), connected to this repository for automatic deployment on every push to `main`.
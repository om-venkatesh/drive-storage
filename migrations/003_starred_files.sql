-- ============================================================================
-- Migration 003 — Starred files
--
-- Apply to an EXISTING project in the Supabase SQL Editor.
-- (Fresh projects: schema.sql already includes all this.) Safe to re-run.
--
--   files.is_starred — per-row star flag, toggled from My Drive / folder
--   views and listed on the /starred page. Existing policies already cover
--   reading/updating it (owner; write-shared users).
-- ============================================================================

alter table files add column if not exists is_starred boolean not null default false;

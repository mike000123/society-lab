-- Lets a seeded/canonical public discussion (identified by the stable string
-- id used in lib/discussion/seeded-public-threads.ts, e.g.
-- "seed-growth-distribution") be backed by a real public.threads row, so
-- comments posted from the /discussions/[id] page persist and are visible
-- to every user instead of only living in local React state.
--
-- Safe to run more than once.

alter table public.threads
  add column if not exists slug text unique;

comment on column public.threads.slug is
  'Stable string id used to map a seeded/canonical discussion (see lib/discussion/seeded-public-threads.ts) onto a real thread row. Null for threads created normally through the app.';

-- The seeded discussion composer offers a plain "Comment" post kind in
-- addition to the existing claim/evidence/counterpoint/question/synthesis
-- kinds used by the rest of the app.
alter type public.post_kind add value if not exists 'comment';

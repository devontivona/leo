-- 0009_milestones: My Milestones, the things Leo has done for the first time. One row per
-- first: a day (no time of day, nobody remembers), the story if there is one, and a
-- picture from the EO frame.
--
-- Idempotent — safe to re-run, like the others.

create table if not exists milestones (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  happened_on date not null,
  title       text not null check (length(trim(title)) > 0),
  -- which of the suggested firsts this is (app/components/milestones/firsts.ts);
  -- null for one they came up with themselves
  first       text,
  story       text,
  -- the picture's id on the frame (SHA-256 of its bytes)
  photo_id    text
);

-- A first only happens once.
create unique index if not exists milestones_first on milestones (first) where first is not null;

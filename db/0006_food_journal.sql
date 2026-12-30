-- 0006_food_journal: a separate `food_log` table for My Food Journal — what Leo
-- ate, whether he liked it, and any reaction. Distinct from `events` on purpose:
-- this isn't a timeline timer/instant moment shaped like feed/sleep/diaper (no
-- start/end, no "one active timer" concept), it's a different record shape
-- (a food name + a liked/disliked verdict + a reaction severity), so it gets
-- its own table rather than overloading `events.type` — same reasoning 0002
-- gave for putting photos in their own table instead of events.
--
-- Idempotent — safe to re-run, like 0001/0002.

create table if not exists food_log (
  id         uuid primary key default gen_random_uuid(),
  logged_at  timestamptz not null,
  food       text not null,
  -- text enum (not a nullable boolean) so "unsure" is a first-class answer,
  -- not a stand-in for "unknown" — mirrors the type-check-constraint style
  -- used on events.type. Not null: every entry records a verdict, even if
  -- that verdict is "unsure" (the form defaults there).
  liked      text not null check (liked in ('liked', 'disliked', 'unsure')),
  reaction   text not null default 'none' check (reaction in ('none', 'mild', 'severe')),
  note       text,
  created_at timestamptz not null default now(),

  constraint food_not_blank check (length(trim(food)) > 0)
);

-- Newest-first timeline scans, same pattern as events_start_at_desc.
create index if not exists food_log_logged_at_desc on food_log (logged_at desc);

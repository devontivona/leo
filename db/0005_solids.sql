-- SUPERSEDED by 0007_solids_on_feed.sql: Kate wanted solids folded into the
-- existing Feed flow (another source alongside left/right/bottle), not a
-- standalone type/button. 0007 reverses this file's type/constraint/column
-- additions. Left in place (migrations are append-only, see AGENTS.md) as a
-- historical record — don't copy this pattern for new work.
--
-- 0005_solids: a distinct "solid" event type for solid-food feeds, separate
-- from "feed" (which is nursing/bottle — a timed session with a volume).
-- Solids are logged as a single quantity (teaspoons) at a point in time, with
-- no duration to track, so they follow the diaper pattern (0001's
-- `diaper_is_instant`) rather than the feed/sleep/bedtime timer pattern:
-- always end_at null, never a candidate for `events_one_active`, unbounded
-- rows per day. Keeping it out of `feed` avoids overloading that type's
-- "pick a source" semantics (left/right/bottle) with an unrelated amount.
--
-- Idempotent — safe to re-run.

alter table events drop constraint if exists events_type_check;
alter table events add constraint events_type_check
  check (type in ('feed', 'sleep', 'bedtime', 'diaper', 'solid'));

-- amount in teaspoons; integer or decimal (e.g. 1.5), always > 0 when present.
alter table events add column if not exists amount_tsp numeric;
alter table events drop constraint if exists solid_amount_positive;
alter table events add constraint solid_amount_positive
  check (amount_tsp is null or amount_tsp > 0);

-- a solid entry must record how much was eaten
alter table events drop constraint if exists solid_has_amount;
alter table events add constraint solid_has_amount
  check (type <> 'solid' or amount_tsp is not null);

-- solids are instantaneous, like diapers
alter table events drop constraint if exists solid_is_instant;
alter table events add constraint solid_is_instant
  check (type <> 'solid' or end_at is null);

-- `events_one_active` (0004) already restricts itself to ('feed', 'sleep',
-- 'bedtime') and is untouched here — solid, like diaper, is intentionally
-- excluded (unlimited instantaneous rows, no "active timer" concept).

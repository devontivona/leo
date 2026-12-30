-- 0007_solids_on_feed: course-correct 0005. Kate wants solid-food amounts
-- folded into the existing "Feed" flow (another source alongside left/right/
-- bottle), not a separate standalone type/button. Reverse 0005's standalone
-- 'solid' event type and instead extend 'feed' with `fed_solid` + `solid_tsp`,
-- parallel to `fed_bottle` + `bottle_ml`.
--
-- Migrations are append-only (see AGENTS.md) — this undoes 0005 rather than
-- editing it in place. No real rows were ever logged with type = 'solid'
-- (feature shipped same session, before Kate's correction), so there's no
-- data migration to do, just a schema correction.
--
-- Idempotent — safe to re-run.

-- Drop the 'solid'-type-specific constraints 0005 added.
alter table events drop constraint if exists solid_amount_positive;
alter table events drop constraint if exists solid_has_amount;
alter table events drop constraint if exists solid_is_instant;

-- Back to the 0004 set of types — 'solid' is no longer a distinct type.
alter table events drop constraint if exists events_type_check;
alter table events add constraint events_type_check
  check (type in ('feed', 'sleep', 'bedtime', 'diaper'));

-- Drop the now-unused standalone amount column from 0005.
alter table events drop column if exists amount_tsp;

-- feed: solids as a source alongside left/right/bottle, with an optional
-- amount in teaspoons (integer or decimal, e.g. 2 or 1.5) — same shape as
-- fed_bottle/bottle_ml.
alter table events add column if not exists fed_solid boolean;
alter table events add column if not exists solid_tsp numeric;
alter table events drop constraint if exists solid_tsp_positive;
alter table events add constraint solid_tsp_positive
  check (solid_tsp is null or solid_tsp > 0);

-- A feed must have at least one source — now solids counts too.
alter table events drop constraint if exists feed_has_source;
alter table events add constraint feed_has_source check (
  type <> 'feed'
  or coalesce(fed_left, false) or coalesce(fed_right, false)
  or coalesce(fed_bottle, false) or coalesce(fed_solid, false)
);

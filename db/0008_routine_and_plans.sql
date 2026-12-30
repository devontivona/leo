-- 0008_routine_and_plans: what the TRMNL display needs besides events.
--
-- routine_versions: the household's plain-text notes on Leo's current routine
-- (nap count, target bedtime, …) that steer the AI planner. Append-only: the
-- newest row is current, so an edit never loses the previous text.
--
-- day_plans: each AI-proposed rest-of-day. Newest row wins; older rows are kept
-- so a failed AI call can fall back to the last good plan.
--
-- Idempotent — safe to re-run.

create table if not exists routine_versions (
  id         bigint generated always as identity primary key,
  body       text not null check (length(body) between 1 and 20000),
  created_at timestamptz not null default now()
);

create table if not exists day_plans (
  id         bigint generated always as identity primary key,
  day        date not null,            -- the household's local day being planned
  input_hash text not null,            -- events + routine this plan was made from
  model      text not null,
  headline   text not null,
  items      jsonb not null,           -- PlanItem[] (lib/trmnl/types.ts)
  created_at timestamptz not null default now()
);

create index if not exists day_plans_day_idx on day_plans (day, id desc);

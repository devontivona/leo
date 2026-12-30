-- 0010_undated_milestones: not every first comes with a date anyone remembers.
-- Safe to re-run.

alter table milestones alter column happened_on drop not null;

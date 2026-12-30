import "server-only";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { assertAuthorized } from "@/lib/auth";
import { getPhoto, PhotoId } from "@/data/photos";
import { FIRST_KEYS, type First, type MilestoneDTO, type MilestoneInput } from "@/app/components/milestones/firsts";

// Data Access Layer for My Milestones. Same shape as data/food-log.ts.

const Milestone = z.object({
  happenedOn: z.iso.date().nullable(),
  title: z.string().trim().min(1).max(80),
  first: z.enum(FIRST_KEYS).nullable(),
  story: z.string().trim().max(2000).nullable().transform((s) => s || null),
  photoId: PhotoId.nullable(),
});
const ById = z.object({ id: z.uuid() });

interface Row {
  id: string;
  day: string | null;
  title: string;
  first: string | null;
  story: string | null;
  photo_id: string | null;
}

function rowToDTO(r: Row): MilestoneDTO {
  const first = FIRST_KEYS.includes(r.first as First) ? (r.first as First) : null;
  return { id: r.id, happenedOn: r.day, title: r.title, first, story: r.story, photoId: r.photo_id };
}

/** Newest first, then the ones without a date. */
export async function listMilestones(): Promise<MilestoneDTO[]> {
  await assertAuthorized();
  // As text, so a calendar day never turns into a moment in some time zone.
  const rows = (await getSql()`
    select id, happened_on::text as day, title, first, story, photo_id
    from milestones order by happened_on desc nulls last, created_at desc
  `) as Row[];
  return rows.map(rowToDTO);
}

/** Add one, or change the one with this id. */
export async function saveMilestone(input: MilestoneInput & { id?: string }): Promise<void> {
  const v = Milestone.parse(input);
  const id = input.id === undefined ? null : ById.parse(input).id;
  await assertAuthorized();
  // Keep our own copy, in case the picture comes off the frame later.
  if (v.photoId) await getPhoto({ id: v.photoId, variant: "full" });
  const sql = getSql();
  if (id) {
    await sql`
      update milestones
      set happened_on = ${v.happenedOn}, title = ${v.title}, first = ${v.first}, story = ${v.story}, photo_id = ${v.photoId}
      where id = ${id}
    `;
  } else {
    await sql`
      insert into milestones (happened_on, title, first, story, photo_id)
      values (${v.happenedOn}, ${v.title}, ${v.first}, ${v.story}, ${v.photoId})
    `;
  }
}

export async function deleteMilestone(input: { id: string }): Promise<void> {
  const { id } = ById.parse(input);
  await assertAuthorized();
  await getSql()`delete from milestones where id = ${id}`;
}

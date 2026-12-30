"use server";

// Thin Server Action wrappers for My Milestones; everything real is in the server-only
// DAL (data/milestones.ts).

import { deleteMilestone, listMilestones, saveMilestone } from "@/data/milestones";
import type { MilestoneDTO, MilestoneInput } from "@/app/components/milestones/firsts";

export async function listMilestonesAction(): Promise<MilestoneDTO[]> {
  return listMilestones();
}

export async function saveMilestoneAction(input: MilestoneInput & { id?: string }): Promise<void> {
  return saveMilestone(input);
}

export async function deleteMilestoneAction(input: { id: string }): Promise<void> {
  return deleteMilestone(input);
}

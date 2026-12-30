// The firsts worth waiting for, roughly in the order babies get to them. Shared by the
// server-only DAL and the client, so no server imports here.

export const FIRSTS = {
  smile: "First smile",
  head: "Held my head up",
  laugh: "First laugh",
  grab: "Grabbed a toy",
  roll: "Rolled over",
  night: "Slept all night",
  food: "First real food",
  sit: "Sat up by myself",
  tooth: "First tooth",
  crawl: "Crawled",
  wave: "Waved hello",
  stand: "Stood up",
  word: "First word",
  steps: "First steps",
} as const;

export type First = keyof typeof FIRSTS;
export const FIRST_KEYS = Object.keys(FIRSTS) as [First, ...First[]];

export interface MilestoneDTO {
  id: string;
  /** A calendar day, "YYYY-MM-DD". */
  happenedOn: string;
  title: string;
  /** Null for one that isn't on the list. */
  first: First | null;
  story: string | null;
  /** A picture on the frame (see ../photos/types.ts). */
  photoId: string | null;
}

export type MilestoneInput = Omit<MilestoneDTO, "id">;

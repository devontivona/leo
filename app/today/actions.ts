"use server";

import { getScreenData } from "@/lib/trmnl/screen-data";

/** How my day is going and what's planned: the same data the TRMNL display draws. */
export async function getTodayAction() {
  return getScreenData();
}

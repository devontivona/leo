"use client";

import { Button } from "../ui/button";

export type FormKind = "none" | "feed" | "nap" | "bedtime" | "diaper";

/** The entry points. Tapping the open one closes it (toggle). */
export function QuickAddBar({ open, onOpen }: { open: FormKind; onOpen: (k: FormKind) => void }) {
  const tab = (kind: Exclude<FormKind, "none">, label: string) => (
    <Button
      variant={open === kind ? "default" : "normal"}
      onClick={() => onOpen(open === kind ? "none" : kind)}
      className="flex-auto"
      style={{ padding: "0 0.35rem", minHeight: "2.7rem" }}
    >
      {label}
    </Button>
  );
  return (
    <div className="flex gap-1.5">
      {tab("feed", "Feed")}
      {tab("nap", "Nap")}
      {tab("bedtime", "Bedtime")}
      {tab("diaper", "Diaper")}
    </div>
  );
}

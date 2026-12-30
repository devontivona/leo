"use client";

import { useCallback, useEffect, useState } from "react";
import { deleteFoodLogAction, listFoodLogAction } from "@/app/food-journal/actions";
import { Button } from "../ui/button";
import { FoodForm } from "./food-form";
import { FoodJournalList } from "./food-journal-list";
import type { FoodLogDTO } from "./types";

/**
 * My Food Journal — what Leo ate, whether he liked it, and any reaction.
 * Client-rooted like My Schedule / My Photos: loads through Server Actions on
 * mount, holds everything in useState, refetches after each mutation.
 */
export function FoodJournalApp() {
  const [entries, setEntries] = useState<FoodLogDTO[] | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setEntries(await listFoodLogAction());
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const list = await listFoodLogAction();
        if (alive) setEntries(list);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "Couldn't load the food journal.");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const run = useCallback(
    (fn: () => Promise<unknown>) => {
      setError(null);
      fn()
        .then(() => {
          setFormOpen(false);
          return refresh();
        })
        .catch((e) => setError(e instanceof Error ? e.message : "Something went wrong."));
    },
    [refresh],
  );

  return (
    <div className="flex flex-col gap-2" style={{ width: "100%" }}>
      <Button variant={formOpen ? "default" : "normal"} onClick={() => setFormOpen((v) => !v)}>
        Log a food
      </Button>

      {error && (
        <p className="text-small" style={{ color: "#a00000" }}>
          {error}
        </p>
      )}

      {formOpen && <FoodForm onSubmit={run} onCancel={() => setFormOpen(false)} />}

      <FoodJournalList
        entries={entries}
        onDelete={(id) => run(() => deleteFoodLogAction({ id }))}
      />
    </div>
  );
}

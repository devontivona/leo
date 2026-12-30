"use client";

import { useCallback, useEffect, useState } from "react";
import { deleteFoodLogAction, listFoodLogAction } from "@/app/food-journal/actions";
import { Button } from "../ui/button";
import { PANE } from "../ui/well";
import { FoodForm } from "./food-form";
import { FoodJournalList } from "./food-journal-list";
import type { FoodLogDTO } from "./types";

/**
 * My Food Blog — what Leo ate, whether he liked it, and any reaction.
 * Client-rooted like My Day / My Photos: loads through Server Actions on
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
        if (alive) setError(e instanceof Error ? e.message : "Couldn't load my food blog.");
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
    <div className={PANE}>
      <Button className="shrink-0" variant={formOpen ? "default" : "normal"} onClick={() => setFormOpen((v) => !v)}>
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

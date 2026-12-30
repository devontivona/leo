"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { INK, PAPER, RAISED } from "./bevel";

export interface MenuItem { label: string; onSelect: () => void }

/** A pull-down menu for the menu bar. Tap to open; tap away or press Escape to close. */
export function Menu({ label, trigger, items }: { label: string; trigger: ReactNode; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div ref={root} className="relative -my-1.5 -ml-2 flex self-stretch">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center px-3 py-1.5 ${open ? "bg-selection" : ""}`}
      >
        {trigger}
      </button>
      {open && (
        <div
          role="menu"
          aria-label={label}
          className="absolute left-0 top-full z-[1000] py-0.5"
          style={{ marginTop: 1, border: `1px solid ${INK}`, background: PAPER, boxShadow: RAISED }}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className="block w-full whitespace-nowrap px-4 py-2.5 text-left hover:bg-selection active:bg-selection"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

import { INK, PRESSED } from "./bevel";

/** Platinum progress bar. `value` is 0–1; null means "no idea how long" and shows stripes. */
export function Progress({ value, label }: { value: number | null; label: string }) {
  const percent = value === null ? undefined : Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} style={{ padding: 1, boxShadow: PRESSED }}>
      <div className="bg-platinumLight" style={{ height: "0.9rem", border: `1px solid ${INK}` }}>
        <div
          style={{
            height: "100%",
            width: `${percent ?? 100}%`,
            borderRight: percent && percent < 100 ? `1px solid ${INK}` : undefined,
            background: percent === undefined
              ? "repeating-linear-gradient(135deg, #bbbbbb 0, #bbbbbb 6px, #eeeeee 6px, #eeeeee 12px)"
              : "#808080",
          }}
        />
      </div>
    </div>
  );
}

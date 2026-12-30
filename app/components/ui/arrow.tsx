/** The little triangle on a "back" or "next" button. */
export function Arrow({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 10 10" aria-hidden style={{ width: "0.7rem", height: "0.7rem" }}>
      <path d={dir === "left" ? "M8 0 L2 5 L8 10z" : "M2 0 L8 5 L2 10z"} fill="currentColor" />
    </svg>
  );
}

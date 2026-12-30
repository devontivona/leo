"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const ART_W = 280; // every scene is 280 art pixels wide

/**
 * A strip of pixel art across a window. Each art pixel covers a whole number of screen
 * pixels (or the dithering turns to moiré): the fewest that fill the width, with the
 * little that's left over trimmed from the left, where the scenes are mostly wall.
 */
export function Scene({ children }: { children: (px: number) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [px, setPx] = useState(1.5);
  useEffect(() => {
    const el = box.current!;
    const measure = new ResizeObserver(() => {
      const dpr = window.devicePixelRatio || 1;
      setPx(Math.max(1, Math.ceil((el.clientWidth * dpr) / ART_W - 0.03)) / dpr);
    });
    measure.observe(el);
    return () => measure.disconnect();
  }, []);
  return <div ref={box} className="flex justify-end overflow-hidden bg-ink">{children(px)}</div>;
}

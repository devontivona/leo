/** For list icons: about 1.4px per art pixel, rounded so each one covers whole device pixels. */
export function artPixel(): number {
  const dpr = window.devicePixelRatio || 1;
  return Math.max(1, Math.round(1.4 * dpr)) / dpr;
}

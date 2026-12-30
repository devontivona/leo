import localFont from "next/font/local";

// Mac OS 9's system fonts, as near as open licences get.
//
// chicago: ChicagoFLF 2.0 by Robin Casady, public domain (his statement is in
//   fonts/ChicagoFLF-LICENSE.txt). https://github.com/css-pkg/chicago.css
//   No open Charcoal exists; Chicago was the other system font you could pick in
//   OS 9's Appearance control panel. Its outlines sit on a 12-pixel grid, so
//   sizes that are multiples of 12px land on whole device pixels.
// leoTwelve: Leo Twelve, our own 12-pixel bitmap face in the spirit of Geneva, which
//   OS 9 used for lists and small text. Drawn in trmnl/art/font.py. Only use it
//   at multiples of 12px, so each font pixel fills whole device pixels.
//
// next/font registers each face under its variable name, and CSS ignores case. So
// never call one "geneva" or "charcoal": it would replace the real font site-wide.
export const chicago = localFont({
  src: "./fonts/ChicagoFLF.ttf",
  weight: "400",
  display: "block",
  adjustFontFallback: false,
});
export const leoTwelve = localFont({
  src: "./fonts/LeoTwelve.ttf",
  weight: "400",
  display: "block",
  adjustFontFallback: false,
});

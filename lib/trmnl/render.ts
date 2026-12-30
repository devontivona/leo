import "server-only";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { encodeGray4, toLevels, type Rect } from "./png";
import { SCREEN_HEIGHT as H, SCREEN_WIDTH as W } from "./types";

const MAX_BYTES = 750_000; // the TRMNL X's limit

/** Screenshot /trmnl/screen in the Chrome container → a 16-gray PNG for the X. */
export async function renderScreen(opts: { scenario?: string } = {}): Promise<Buffer> {
  const token = process.env.LEO_DISPLAY_TOKEN;
  if (!token) throw new Error("LEO_DISPLAY_TOKEN is not set");
  // How the Chrome container reaches this server.
  const base = process.env.TRMNL_RENDER_BASE_URL ?? `http://host.docker.internal:${process.env.PORT ?? 3000}`;
  const url = new URL("/trmnl/screen", base);
  if (opts.scenario) url.searchParams.set("scenario", opts.scenario);

  const browser = await puppeteer.connect({ browserURL: process.env.TRMNL_CHROME_URL ?? "http://127.0.0.1:9333" });
  try {
    const page = await browser.newPage();
    try {
      await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
      await page.setJavaScriptEnabled(false); // static HTML; also keeps Next's dev overlay out
      await page.setExtraHTTPHeaders({ Authorization: `Bearer ${token}` }); // a header, so it stays out of URL logs
      const res = await page.goto(url.href, { waitUntil: "load", timeout: 45_000 });
      if (!res?.ok()) throw new Error(`the screen page returned HTTP ${res?.status()}`);
      const dither = (await page.evaluate(async () => {
        await document.fonts.ready;
        if (!document.getElementById("trmnl-screen")) throw new Error("the screen did not render");
        return [...document.querySelectorAll("[data-dither]")].map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return { x, y, width, height };
        });
      })) as Rect[];
      const shot = await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: W, height: H } });
      const gray = await sharp(shot).flatten({ background: "#fff" }).toColourspace("b-w").raw().toBuffer();
      const png = encodeGray4(toLevels(gray, W, H, dither), W, H);
      if (png.length > MAX_BYTES) throw new Error(`the screen is ${png.length} bytes; the TRMNL X takes at most ${MAX_BYTES}`);
      return png;
    } finally {
      await page.close();
    }
  } finally {
    await browser.disconnect();
  }
}

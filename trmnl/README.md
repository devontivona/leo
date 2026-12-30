# The TRMNL X display

Shows Leo's day so far and an AI-proposed plan for the rest of it.

```
leo CLI / My Schedule ──► Neon ──► Leo (Next.js)
                                    ├─ plan:   OpenRouter, only when something changed
                                    ├─ draw:   /trmnl/screen, captured by headless Chrome
                                    ├─ 16-gray PNG (lib/trmnl/png.ts)
                                    └─ push ──► LaraPaper ◄── the X checks in every 10 min
```

- **Set up:** `trmnl/setup.sh`, then `trmnl/setup.sh pair` with the X in hand.
- **Steer the plan:** `leo routine edit`. See it with `leo plan`.
- **Preview without the device:** `scripts/trmnl-preview.sh /tmp/out` (add
  `live` for the real day). The design lives in `app/components/trmnl/platinum/`.
- **Change the art or small type:** edit `trmnl/art/scenes.py` or `trmnl/art/font.py` and
  run it. They write the PNGs and TTF the design uses.

## Good to know

- Logging anything redraws right away; the X shows it on its next check-in. A timer
  in `instrumentation.ts` also redraws every 10 minutes. Overnight the X checks in hourly
  until 5 AM.
- If the AI fails, the last good plan stays up. If Leo is down, the X keeps the last image.
- A screen is a server component: no JavaScript, format times with `data.timeZone`.
  Everything snaps to the nearest of 16 grays; add `data-dither` to gradients and photos.
- The X needs this machine's LAN address (`LARAPAPER_URL` in `trmnl/.env`), so give the
  machine a fixed IP in the router. After changing it, rerun `trmnl/setup.sh`.
- Event times, amounts and the routine notes go to OpenRouter. Free-text event notes don't.

## Settings (`.env.local`)

| Variable | |
|---|---|
| `OPENROUTER_API_KEY` | For planning |
| `LEO_DISPLAY_TOKEN`, `LARAPAPER_PLUGIN_UUID`, `LARAPAPER_API_TOKEN` | Written by `setup.sh` |
| `TRMNL_PLANNER_MODEL` | Default `anthropic/claude-sonnet-5.6` |
| `TRMNL_REFRESH_SECONDS` | Daytime check-in, default 600. Longer saves battery |
| `LARAPAPER_URL`, `TRMNL_CHROME_URL`, `TRMNL_RENDER_BASE_URL` | Only if not on this machine |

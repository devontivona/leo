import { requireOptionalNativeModule } from "expo";

// JS wrapper around the local `FeedActivity` native module (ActivityKit). Returns
// null in Expo Go or if the module isn't built in, so calls are safe no-ops.
interface FeedActivityModule {
  start(startAtEpochMs: number): void;
  end(): void;
}

const mod = requireOptionalNativeModule<FeedActivityModule>("FeedActivity");

/** Start the Lock Screen / Dynamic Island feed timer at `startAtISO`. */
export function start(startAtISO: string): void {
  const ms = Date.parse(startAtISO);
  if (!Number.isNaN(ms)) mod?.start(ms);
}

/** End the feed Live Activity. */
export function end(): void {
  mod?.end();
}

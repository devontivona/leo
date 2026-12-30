import * as chime from "./chime";
import * as liveActivity from "./liveActivity";

export interface FeedState {
  running: boolean;
  startAt: string | null; // ISO UTC
}

// Tracks the feed we're currently driving so reconcile() is idempotent — the web
// re-posts state on every refresh, and we only act on real transitions.
let current: { startAt: string } | null = null;

/** Single entry point: bring the chime + Live Activity in line with the web's
 *  reported feed state. */
export function reconcile(state: FeedState): void {
  if (state.running && state.startAt) {
    if (current?.startAt === state.startAt) return; // already driving this feed
    current = { startAt: state.startAt };
    chime.start(state.startAt);
    liveActivity.start(state.startAt);
  } else {
    if (!current) return; // already idle
    current = null;
    chime.stop();
    liveActivity.end();
  }
}

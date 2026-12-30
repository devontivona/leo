import { reconcile } from "./engine";

interface FeedMessage {
  type: "feed";
  running: boolean;
  startAt: string | null;
}

function isFeedMessage(x: unknown): x is FeedMessage {
  return (
    typeof x === "object" &&
    x !== null &&
    (x as { type?: unknown }).type === "feed" &&
    typeof (x as { running?: unknown }).running === "boolean"
  );
}

/** Parse a postMessage string from the web app and drive the native engine. */
export function handleBridgeMessage(raw: string): void {
  let msg: unknown;
  try {
    msg = JSON.parse(raw);
  } catch {
    return; // ignore non-JSON messages
  }
  if (!isFeedMessage(msg)) return;
  reconcile({ running: msg.running, startAt: msg.startAt });
}

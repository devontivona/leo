import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";

// Plays a chime every 5 minutes while a feed runs — audible through the silent
// switch (.playback category) and while the phone is locked. A continuous
// near-silent loop keeps the audio session (and thus this JS runtime) alive in
// the background so the timer keeps firing. See native/README.md for the why.

const FIVE_MIN = 5 * 60 * 1000;

let keepalive: AudioPlayer | null = null;
let chime: AudioPlayer | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

async function configureForPlayback() {
  await setAudioModeAsync({
    playsInSilentMode: true, // play even when the ringer switch is muted
    shouldPlayInBackground: true, // keep going when locked / backgrounded
    interruptionMode: "doNotMix",
  });
}

/** Begin chiming on the 5-minute marks measured from `startAtISO`. */
export function start(startAtISO: string): void {
  stop(); // clear any previous feed's engine first
  const startMs = Date.parse(startAtISO);
  if (Number.isNaN(startMs)) return;

  configureForPlayback().catch(() => {});

  // Keepalive: loop the near-silent track to hold the session open in the bg.
  keepalive = createAudioPlayer(require("../assets/silence.wav"));
  keepalive.loop = true;
  keepalive.play();

  // Reused chime player.
  chime = createAudioPlayer(require("../assets/chime.wav"));

  scheduleNext(startMs);
}

/** Schedule the next chime at the upcoming 5-minute boundary from start. */
function scheduleNext(startMs: number): void {
  const elapsed = Date.now() - startMs;
  // Next boundary strictly after now; recomputed from startMs each time so the
  // schedule never drifts even if a timeout fires slightly late.
  const nextMark = Math.ceil((elapsed + 1) / FIVE_MIN) * FIVE_MIN;
  const delay = Math.max(0, startMs + nextMark - Date.now());
  timer = setTimeout(() => {
    playChime();
    scheduleNext(startMs);
  }, delay);
}

function playChime(): void {
  if (!chime) return;
  try {
    chime.seekTo(0);
    chime.play();
  } catch {
    // ignore transient playback errors
  }
}

/** Stop chiming and release the session so the app can suspend. */
export function stop(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (keepalive) {
    try {
      keepalive.remove();
    } catch {}
    keepalive = null;
  }
  if (chime) {
    try {
      chime.remove();
    } catch {}
    chime = null;
  }
  // Allow the OS to suspend us again now that nothing needs to play.
  setAudioModeAsync({ shouldPlayInBackground: false }).catch(() => {});
}

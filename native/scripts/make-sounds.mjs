// Generates the two bundled audio assets (no binary checked in by hand):
//   chime.wav   — a short two-note "ding" played at each 5-minute mark
//   silence.wav — a 1s near-silent loop that keeps the audio session (and thus
//                 the JS runtime) alive in the background
// Run: `node scripts/make-sounds.mjs` from native/.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SR = 44100;

function wav(samples) {
  const dataLen = samples.length * 2;
  const buf = Buffer.alloc(44 + dataLen);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + dataLen, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(dataLen, 40);
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(samples[i], 44 + i * 2);
  return buf;
}

function tone(freq, durSec, ampPeak, fade = 0.02) {
  const n = Math.floor(SR * durSec);
  const out = new Int16Array(n);
  const fadeN = SR * fade;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let env = 1;
    if (i < fadeN) env = i / fadeN;
    else if (i > n - fadeN) env = (n - i) / fadeN;
    out[i] = Math.round(Math.sin(2 * Math.PI * freq * t) * ampPeak * env * 32767);
  }
  return out;
}

function concat(...arrs) {
  const len = arrs.reduce((a, x) => a + x.length, 0);
  const out = new Int16Array(len);
  let o = 0;
  for (const a of arrs) {
    out.set(a, o);
    o += a.length;
  }
  return out;
}

const here = dirname(fileURLToPath(import.meta.url));
const assets = join(here, "..", "assets");
mkdirSync(assets, { recursive: true });

// chime: A5 then E6 with a short gap — a friendly two-note ding.
const gap = new Int16Array(Math.floor(SR * 0.04));
const chime = concat(tone(880, 0.18, 0.35), gap, tone(1318.5, 0.34, 0.32));
writeFileSync(join(assets, "chime.wav"), wav(chime));

// silence: 1s of ±1 amplitude — inaudible but keeps the session "playing".
const sil = new Int16Array(SR);
for (let i = 0; i < sil.length; i++) sil[i] = i % 2 === 0 ? 1 : -1;
writeFileSync(join(assets, "silence.wav"), wav(sil));

console.log("wrote assets/chime.wav and assets/silence.wav");

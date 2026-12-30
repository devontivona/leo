import "server-only";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

// Copies of the frame's pictures, so My Photos opens fast and still works when the frame
// is off. A picture's id is the SHA-256 of its bytes, so a copy can never go stale.
//
// Layout: <root>/frame/<id>.full.jpg    as stored on the frame
//         <root>/frame/<id>.thumb.jpg   small, for the gallery
//         <root>/frame/<name>.json      what the frame last said
//
// Configure the root with PHOTOS_DIR; defaults to .photo-data in the project
// (gitignored).

export type Variant = "full" | "thumb";

const dir = () => path.join(process.env.PHOTOS_DIR || path.join(process.cwd(), ".photo-data"), "frame");
const fileFor = (id: string, variant: Variant) => path.join(dir(), `${id}.${variant}.jpg`);

/** Write to the side, then rename, so nobody reads half a file. */
async function write(file: string, data: Buffer | string): Promise<void> {
  await mkdir(dir(), { recursive: true });
  const tmp = `${file}.${crypto.randomUUID()}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, file);
}

export async function readPicture(id: string, variant: Variant): Promise<Buffer | null> {
  return readFile(fileFor(id, variant)).catch(() => null);
}

export function savePicture(id: string, variant: Variant, bytes: Buffer): Promise<void> {
  return write(fileFor(id, variant), bytes);
}

export async function dropPicture(id: string): Promise<void> {
  await Promise.all([rm(fileFor(id, "full"), { force: true }), rm(fileFor(id, "thumb"), { force: true })]);
}

export async function readJSON<T>(name: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path.join(dir(), `${name}.json`), "utf8")) as T;
  } catch {
    return null;
  }
}

export function writeJSON(name: string, value: unknown): Promise<void> {
  return write(path.join(dir(), `${name}.json`), JSON.stringify(value));
}

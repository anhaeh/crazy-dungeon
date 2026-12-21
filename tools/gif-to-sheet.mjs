import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ASSETS_DIR = 'public/assets';
const SPRITES_DIR = join(ASSETS_DIR, 'sprites');

/** Key = `<folder>/<name without extension>`, e.g. `monsters/Bat`. */
function keyFor(inputPath) {
  return `${basename(dirname(inputPath))}/${basename(inputPath, '.gif')}`;
}

/** Converts one GIF to a vertical-strip PNG in outDir; returns its manifest entry. */
export async function convertGif(inputPath, outDir) {
  const key = keyFor(inputPath);
  const file = `${key.replace('/', '__')}.png`;
  const img = sharp(inputPath, { animated: true });
  const meta = await img.metadata();
  const frames = meta.pages ?? 1;
  const delays = (meta.delay ?? []).filter((d) => d > 0);
  const avg = delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length : 0;
  const durations = Array.from({ length: frames }, (_, i) => meta.delay?.[i] || 100);
  await mkdir(outDir, { recursive: true });
  await img.png().toFile(join(outDir, file));
  return {
    url: `assets/sprites/${file}`,
    frameWidth: meta.width,
    frameHeight: meta.pageHeight ?? meta.height,
    frames,
    frameRate: avg ? Math.round(1000 / avg) : 10,
    durations,
  };
}

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (resolve(p) !== resolve(SPRITES_DIR)) yield* walk(p);
    } else if (e.name.toLowerCase().endsWith('.gif')) yield p;
  }
}

async function main() {
  const manifest = {};
  const files = [];
  for await (const p of walk(ASSETS_DIR)) files.push(p);
  files.sort();
  for (const p of files) manifest[keyFor(p)] = await convertGif(p, SPRITES_DIR);
  await writeFile(join(SPRITES_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Converted ${files.length} GIFs -> ${relative('.', SPRITES_DIR)}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

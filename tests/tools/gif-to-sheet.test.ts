import { describe, it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { convertGif } from '../../tools/gif-to-sheet.mjs';

describe('convertGif', () => {
  it('converts an animated GIF into a vertical spritesheet', async () => {
    const out = mkdtempSync(join(tmpdir(), 'sheet-'));
    const src = 'public/assets/monsters/Bat.gif';
    const meta = await sharp(src, { animated: true }).metadata();
    const entry = await convertGif(src, out);
    expect(entry.frames).toBeGreaterThan(1);
    expect(entry.frameWidth).toBe(meta.width);
    expect(entry.frameHeight).toBe(meta.pageHeight);
    expect(entry.frameRate).toBe(5);
    expect(entry.durations).toHaveLength(entry.frames);
    expect(entry.durations.every((d) => d > 0)).toBe(true);
    const png = await sharp(join(out, 'monsters__Bat.png')).metadata();
    expect(png.width).toBe(entry.frameWidth);
    expect(png.height).toBe(entry.frameHeight * entry.frames);
  });
});

// Shared by the sprite generators of this folder.
import { mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

export { sharp }
/** Repo root, with a trailing slash. */
export const ROOT = fileURLToPath(new URL('../../', import.meta.url))
/** Enlarged previews go here, out of the repo. */
export const OUT = join(tmpdir(), 'crazy-dungeon-sprites') + '/'
mkdirSync(OUT, { recursive: true })
/** Frame sizes, counts and timings of the sheets made from GIFs. */
export const man = JSON.parse(readFileSync(`${ROOT}public/assets/sprites/manifest.json`, 'utf8'))
/** Whether the module with this `import.meta.url` is the script being run, not one imported by another. */
export const isMain = (url) => !!process.argv[1] && resolve(process.argv[1]) === fileURLToPath(url)

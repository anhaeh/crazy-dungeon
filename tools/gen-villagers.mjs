// Generates the human villagers of Adventure Mode as 16×16 idle GIFs (original pixel art, deterministic).
//   node tools/gen-villagers.mjs && npm run assets
// Each villager is one ASCII frame plus a palette; the blink frame closes its eyes. Same timing as
// the dungeon NPCs (4 short frames, then a long rest), so they idle the same way.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const N = 16
const OUT = 'public/assets/npcs'
const DURATIONS = [100, 100, 100, 100, 2000]
const BLINK = 2 // frame with closed eyes

const COMMON = {
  o: '#1a1210', // outline
  S: '#d6a088', s: '#b07258', L: '#e8bfa8', // skin
  e: '#1a1210', w: '#e8e4dc', // eyes
  r: '#8a3828', // mouth / scar
  k: '#2a1e16', // boots
}

const VILLAGERS = {
  /** Weapons master: grey crew cut, scar, stubble, chain-mail collar over leather. */
  trainer: {
    palette: {
      H: '#8c8c88', G: '#b8b8b0', t: '#9a7a68',
      M: '#9aa0a8', m: '#5e646c', A: '#6b4428', a: '#4a2c18', B: '#2e2018',
    },
    rows: [
      '................',
      '.....oooooo.....',
      '....oGHHHHHo....',
      '...oHHHGHHHHo...',
      '...oHSSSSSSHo...',
      '...oSLSSSSLSo...',
      '..osSweSSewSso..',
      '..osSrSSSSSSso..',
      '...osrttttSso...',
      '....ostttts.o...',
      '...ooMmMMmMMoo..',
      '..oAAMMmmMMAAo..',
      '.oSAaAAAAAAaASo.',
      '.osoaABBBBAaoso.',
      '...oaaAAAAaao...',
      '...okko..okko...',
    ],
  },
  /** Herbalist: white linen hood, freckles, green robe with a herb sprig. */
  healer: {
    palette: {
      W: '#e8e2d4', V: '#a8a294', H: '#8a4a22', f: '#b0704e',
      A: '#4f7a3a', a: '#33542a', y: '#9ad060',
    },
    rows: [
      '................',
      '.....oooooo.....',
      '....oWWWWWWo....',
      '...oWWWWWWWWo...',
      '...oWVHHHHVWo...',
      '..oWVSSSSSSVWo..',
      '..oWSweSSewSWo..',
      '..oWSfSSSSfSWo..',
      '..oVWsSrrSsWVo..',
      '..oVWWssssWWVo..',
      '..oVWWAAAAWWVo..',
      '.oVWWAAyAAAWWVo.',
      '.oSVWAAAAAAWVSo.',
      '.osoVAAaaAAVoso.',
      '...oVAAaaAAVo...',
      '...oVVaaaaVVo...',
    ],
  },
  /** Shopkeeper: flat wool cap, big mustache, apron over a red shirt. */
  shopkeeper: {
    palette: {
      C: '#6a5a48', c: '#4a3e30', M: '#5a3218', R: '#a83228', W: '#d8ccb0', w: '#b0a488',
    },
    rows: [
      '................',
      '....oooooooo....',
      '...oCCCCCCCCo...',
      '..occcccccccco..',
      '...oSSSSSSSSo...',
      '...oSLSSSSLSo...',
      '..osSxeSSexSso..',
      '..osSSSssSSSso..',
      '...oSMMMMMMSo...',
      '....oSSrrSSo....',
      '..ooRRoSSoRRoo..',
      '.oRRRWWWWWWRRRo.',
      '.oSRWWWWWWWWRSo.',
      '.osoWWWwwWWWoso.',
      '...oWWWWWWWWo...',
      '...okko..okko...',
    ],
  },
  /** Captain of the guard: open steel helmet, greying black beard, blue tabard over mail. */
  captain: {
    palette: {
      M: '#a8b0b8', L: '#dfe6ec', m: '#646c76', B: '#1e1a1a', g: '#7a7a7a',
      T: '#2e4a8a', t: '#1e3266', Y: '#d0a840',
    },
    rows: [
      '......oooo......',
      '.....oMMMMo.....',
      '....oMMLMMMo....',
      '...oMMMMMMMMo...',
      '...ommmmmmmmo...',
      '...oSSSSSSSSo...',
      '..osSweSSewSso..',
      '..osSSSssSSSso..',
      '...oBBSrrSBBo...',
      '....oBgBBgBo....',
      '...ooMoBBoMoo...',
      '..oMMTTTTTTMMo..',
      '.oSmMTTYYTTMmSo.',
      '.osomTTTTTTmoso.',
      '...omTttttTmo...',
      '...okko..okko...',
    ],
  },
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** RGBA pixels of one frame; `blink` turns the eyes into a shut line. */
function frame(v, blink) {
  const pal = { ...COMMON, x: COMMON.w, ...v.palette }
  const px = Buffer.alloc(N * N * 4)
  v.rows.forEach((row, y) => {
    if (row.length !== N) throw new Error(`row ${y} is ${row.length} wide: "${row}"`)
    ;[...row].forEach((ch, x) => {
      if (ch === '.') return
      const isEye = ch === 'e' || ch === 'w' || ch === 'x'
      const hex = blink && isEye ? pal.s : pal[ch]
      if (!hex) throw new Error(`no colour for "${ch}"`)
      px.set([...rgb(hex), 255], (y * N + x) * 4)
    })
  })
  return px
}

const png = (px, size = N) => sharp(px, { raw: { width: size, height: size, channels: 4 } }).png().toBuffer()

mkdirSync(OUT, { recursive: true })
for (const [id, v] of Object.entries(VILLAGERS)) {
  if (v.rows.length !== N) throw new Error(`${id}: ${v.rows.length} rows`)
  const frames = await Promise.all(DURATIONS.map((_, i) => png(frame(v, i === BLINK))))
  await sharp(frames, { join: { animated: true } }).gif({ delay: DURATIONS, loop: 0 }).toFile(join(OUT, `${id}.gif`))
  console.log(`${OUT}/${id}.gif`)
}

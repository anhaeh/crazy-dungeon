// The zombie NPC: 12 frames of 20x17, feet at the bottom. It blinks, and the flame of its lantern flickers over it.
//   node tools/sprites/gen-zombie.mjs [file.gif]     then `npm run assets`
import { ROOT, sharp } from './env.mjs'

const [W, H] = [20, 17]
const MAP = [
  '.....555544.........',
  '....55665243........',
  '...5565552443.......',
  '...5411354113.......',
  '...54YE35YE32.......',
  '...44Ee24Ee22.......',
  '....443113322.......',
  '....3mtmtmm2........',
  '..bcc222221ccb......',
  '.bccdb121bdcccc44...',
  '.bcbdcb1bcdbbbb3445.',
  '.ab.ccbbbcdb....3i4.',
  '.54.cbbabbcb...iwwi.',
  '.44.bcbabcba...wFFFw',
  '.33.bcbaabcb...wFFFw',
  '.3.2.ba33ba.b..wFFFw',
  '....443..344...iwwwi',
]
const COLORS = {
  1: '1b2a3e', 2: '304a64', 3: '42617e', 4: '557793', 5: '6b90ac', 6: '8aaec4', // skin
  a: '0e0f1e', b: '181a30', c: '252846', d: '363b60', // coat
  Y: 'fff27a', E: 'f0d21c', e: 'a88a10', m: '141a28', t: 'b9c0ae', // eyes, mouth, teeth
  i: '5c5c66', w: '4e2810', // lantern
}
const FLAMES = [ // hearts of the lantern, 3x3
  ['.o.', 'oyo', 'ryo'],
  ['o..', 'oyo', 'oyr'],
  ['.o.', 'yyo', 'ryo'],
  ['..o', 'oyy', 'oyr'],
]
const FLAME = { '.': '5a1c08', r: 'd8360c', o: 'ff8a1c', y: 'ffe680' }
const LIGHT = { x: 17, y: 14, reach: 11, color: [255, 140, 50] }
const FRAMES = 12
const BLINK = 10 // frame with its eyes shut

const hex = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n) }

function frame(f) {
  const out = Buffer.alloc(W * H * 4)
  const flame = FLAMES[f % FLAMES.length]
  const power = [0.5, 0.42, 0.55, 0.46][f % 4]
  MAP.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return
    let color
    if (ch === 'F') color = hex(FLAME[flame[y - 13][x - 16]])
    else {
      const eye = 'YEe'.includes(ch)
      const base = hex(COLORS[eye && f === BLINK ? (ch === 'e' || y === 5 ? 1 : 3) : ch])
      const shade = eye ? 1 : 0.94 + noise(x, y) * 0.12 // like the other sprites, no two pixels are quite the same
      const lit = eye || ch === 'w' ? 0 : power * Math.max(0, 1 - Math.hypot(x - LIGHT.x, y - LIGHT.y) / LIGHT.reach)
      color = base.map((v, i) => v * shade + LIGHT.color[i] * lit * (0.25 + v / 400))
    }
    out.set([...color.map((v) => Math.min(255, Math.round(v))), 255], (y * W + x) * 4)
  }))
  return out
}

for (const row of MAP) if (row.length !== W) throw new Error(`"${row}" is ${row.length} px wide, not ${W}`)
const file = process.argv[2] ?? `${ROOT}public/assets/npcs/zombie.gif`
await sharp(Buffer.concat(Array.from({ length: FRAMES }, (_, f) => frame(f))), { raw: { width: W, height: H * FRAMES, channels: 4, pageHeight: H } })
  .gif({ delay: Array.from({ length: FRAMES }, (_, f) => (f === BLINK ? 120 : 160)), loop: 0, dither: 0, keepDuplicateFrames: true })
  .toFile(file)
console.log(`zombie -> ${file}`)

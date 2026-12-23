// Quest-log and bag HUD buttons: the frame of menu-button.png with a scroll or a bag instead of the three bars.
//   node tools/gen-log-button.mjs
import sharp from 'sharp'

const DIR = 'public/assets/ui/hud'
const PX = 4 // the kit's art pixel
const COLORS = { o: [16, 8, 7], l: [255, 246, 220], m: [236, 216, 174], d: [178, 140, 92], t: [112, 66, 40] }
const SCROLL = [
  '..ooooooooooooo.',
  '.ollllllllllldoo',
  'olmmmmmmmmmmdodo',
  'olddddddddddoodo',
  '.ooolmmmmmmmdoo.',
  '...olmttttmmdo..',
  '...olmmmmmmmdo..',
  '...olmtttttmdo..',
  '...olmmmmmmmdo..',
  '...olmttttmmdo..',
  '...olmmmmmmmdo..',
  '.ooolmtttttmdoo.',
  'olllllllllllldoo',
  'olmmmmmmmmmmmddo',
  'odddddddddddddo.',
  '.oooooooooooooo.',
]

/** The menu button's frame with its bars wiped. */
async function blankButton() {
  const { data, info } = await sharp(`${DIR}/menu-button.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const at = (x, y) => (y * info.width + x) * 4
  // Wipe the bars with the plain centre just above them.
  for (let y = 58; y < 124; y++) for (let x = 56; x < 128; x++) {
    const from = at(x, 52 + (y % 6))
    data.copy(data, at(x, y), from, from + 4)
  }
  return { data, info, at }
}

const log = await blankButton()
const left = Math.round((log.info.width - SCROLL[0].length * PX) / 2)
const top = Math.round((log.info.height - SCROLL.length * PX) / 2)
SCROLL.forEach((row, r) => [...row].forEach((c, col) => {
  if (c === '.') return
  for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) log.data.set(COLORS[c], log.at(left + col * PX + x, top + r * PX + y))
}))
await sharp(log.data, { raw: log.info }).png().toFile(`${DIR}/log-button.png`)

// The bag is the desktop HUD's icon, at the same art pixel size.
const bag = await blankButton()
const icon = await sharp(`${DIR}/desktop/icon-bag.png`).resize(20 * PX, 20 * PX, { kernel: 'nearest' }).png().toBuffer()
await sharp(bag.data, { raw: bag.info }).composite([{ input: icon }]).png().toFile(`${DIR}/bag-button.png`)

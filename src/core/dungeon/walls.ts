import type { Tile, WallSprite } from '../types'

/** Port of generateWallSprites; sprites keyed by `${row}_${col}`. */
export function computeWallSprites(map: Tile[][]): Record<string, WallSprite> {
  const sprites: Record<string, WallSprite> = {}
  map.forEach((rowCells, row) => {
    rowCells.forEach((_val, col) => {
      if (map[row][col] !== 1) return
      const sprite: WallSprite = { imageWall: '', dotClass: '', diagonalClass: '' }
      const e = map[row][col + 1] === undefined ? false : map[row][col + 1] !== 1
      const w = col - 1 < 0 ? false : map[row][col - 1] !== 1
      const n = row - 1 < 0 ? false : map[row - 1][col] !== 1
      const s = map[row + 1] === undefined ? false : map[row + 1][col] !== 1
      let directions = ''
      if (n) directions += 'n'
      if (e) directions += 'e'
      if (s) directions += 's'
      if (w) directions += 'w'

      if ((directions.length <= 1 || directions.includes('n')) && !directions.includes('s')) {
        // check south diagonals
        if (map[row + 1] !== undefined) {
          const se = map[row + 1][col + 1] === undefined ? false : map[row + 1][col + 1] !== 1
          const sw = map[row + 1][col - 1] === undefined ? false : map[row + 1][col - 1] !== 1
          if (directions.includes('n')) sprite.diagonalClass = 'n'
          if (se && !directions.includes('e')) sprite.diagonalClass += 'e'
          if (sw && !directions.includes('w')) sprite.diagonalClass += 'w'
        }
      }

      // check north dots
      if (map[row - 1] !== undefined && !directions.includes('n')) {
        const ne = map[row - 1][col + 1] === undefined ? false : map[row - 1][col + 1] !== 1
        const nw = map[row - 1][col - 1] === undefined ? false : map[row - 1][col - 1] !== 1
        if (ne && !directions.includes('e')) sprite.dotClass += 'e'
        if (nw && !directions.includes('w')) sprite.dotClass += 'w'
      }

      if (directions !== '') sprite.imageWall = '_' + directions
      if (sprite.imageWall !== '' || sprite.dotClass !== '' || sprite.diagonalClass !== '') {
        sprites[`${row}_${col}`] = sprite
      }
    })
  })
  return sprites
}

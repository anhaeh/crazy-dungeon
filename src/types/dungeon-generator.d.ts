declare module 'dungeon-generator' {
  interface DungeonOptions {
    seed?: number
    [key: string]: unknown
  }
  export default class Dungeon {
    constructor(options?: DungeonOptions)
    walls: { rows: unknown[][] }
    start_pos: [number, number]
    generate(): void
  }
}

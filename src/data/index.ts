import heroesJson from './Heroes.json'
import itemsJson from './Items.json'
import monstersJson from './Monsters.json'
import npcsJson from './Npcs.json'
import propsJson from './Props.json'
import skillsJson from './Skills.json'
import terrainsJson from './Terrains.json'

export type HeroDef = (typeof heroesJson)[keyof typeof heroesJson]
export type ItemDef = (typeof itemsJson)[keyof typeof itemsJson]
export type MonsterDef = (typeof monstersJson)[keyof typeof monstersJson]
export type SkillDef = (typeof skillsJson)[keyof typeof skillsJson]
export interface PropDef { id: string; name: string; tall: boolean }
export type NpcsDef = typeof npcsJson
export type TerrainDef = (typeof terrainsJson)[keyof typeof terrainsJson]

export const heroes: Record<string, HeroDef> = heroesJson
export const items: Record<string, ItemDef> = itemsJson
export const monsters: Record<string, MonsterDef> = monstersJson
export const npcs: NpcsDef = npcsJson
/** Scenery with volume, by theme; the order is that of the rows of each `props.png`. */
export const props: Record<keyof typeof propsJson, PropDef[]> = propsJson
export const skills: Record<string, SkillDef> = skillsJson
export const terrains: Record<string, TerrainDef> = terrainsJson

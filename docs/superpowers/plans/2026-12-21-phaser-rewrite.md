# Crazy Dungeons — Reescritura a Phaser (MVP mobile) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar la app Vue 2 por un juego Phaser 4 portrait, mapa a pantalla completa con UI HTML superpuesta, conservando reglas y estética, más guardado por código/QR.

**Architecture:** Tres capas con un único flujo. `src/core` es TypeScript puro (estado, reglas, generación con semilla) y devuelve eventos de dominio. `src/game` (Phaser) solo anima esos eventos. `src/ui` (DOM + CSS) pinta HUD/paneles y llama acciones. `src/bridge` conecta todo: bus de eventos, controlador y cola de input.

**Tech Stack:** Vite, TypeScript (strict), Phaser 4.3.x, Vitest, `dungeon-generator@0.0.1` (acepta `seed`), `sharp` (solo en la herramienta de assets), `qrcode` (npm).

**Spec:** `docs/superpowers/specs/2026-12-21-phaser-rewrite-design.md` — leer §5 (reglas) y §6 (diseño) antes de cada tarea de `core` o de UI.

**Código de referencia (solo lectura, se borra en Task 1 pero queda en git):** `git show master:<ruta>` — p. ej. `git show master:src/components/GameController.vue`.

## Global Constraints

- Phaser `^4.3.0`, config `render: { pixelArt: true }`, `scale.mode = Phaser.Scale.RESIZE`.
- Solo portrait; en landscape se muestra aviso "Rotate your device" y se ignora el input.
- Movimiento solo por D-pad (y WASD/flechas/Space/dígitos en desktop). Tocar el mapa no mueve ni ataca.
- Ataque siempre en dos pasos: seleccionar (dirección hacia el monstruo) y confirmar (misma dirección o botón central).
- Transición de movimiento: tween de 1 tile, `150` ms, ease `Quad.easeOut`, nunca más de `200` ms; la cámara sigue en la misma duración.
- Cola de input: máximo 1 acción pendiente mientras anima.
- Textos del juego en inglés, mismos mensajes que el log actual.
- Los JSON de `src/data/` son copia exacta de `src/gamedata/` (salvo `price` de Skills convertido a número).
- Sin High Scores, Library, Credits, PWA, audio ni despliegue.
- `core` no importa nada de `phaser` ni toca `document`/`window`.
- Bugs corregidos: subida de nivel con `>=` (no `===`); `price` de skills numérico.
- Pantalla de victoria al matar `boss_7`.

## Review Focus

1. **Taps rápidos en el D-pad durante una animación:** como mucho se ejecuta 1 acción en cola; nunca un doble paso ni un ataque sin selección previa. Si el jugador muere, la acción en cola se descarta → tests en Task 9.
2. **Inventario lleno (10/10)** al pisar un item, comprar, abrir un cofre o recibir el regalo del necromancer: el item queda en el piso o no se entrega, no se cobra oro y sale el toast `Your inventory is full` → tests en Tasks 7 y 8.
3. **Código de guardado basura, truncado, con un carácter cambiado o de otra versión:** error claro (`corrupt` / `version`) y la partida actual queda intacta → tests en Task 15.
4. **Skill sin cargas, heal con vida llena u ofensiva sin monstruo seleccionado:** no hace nada y no consume carga → tests en Task 6.
5. **Redimensionar o rotar en plena partida:** se recalcula el zoom, la cámara sigue centrada en el héroe y el estado no cambia → test de `computeZoom` en Task 10 y chequeo manual en Task 16.

---

## Mapa de archivos

```
index.html  vite.config.ts  tsconfig.json  package.json  firebase.json(dist, sin cambios)
public/assets/**                    ← movido desde src/assets (font, heroes, items, monsters, npcs, skills, terrains, ui)
public/assets/sprites/*.png         ← generado por tools/gif-to-sheet.mjs
public/assets/sprites/manifest.json ← generado
tools/gif-to-sheet.mjs
src/main.ts
src/data/{Heroes,Items,Monsters,Npcs,Skills,Terrains}.json, src/data/index.ts
src/core/types.ts  rng.ts  stats.ts  state.ts  save.ts
src/core/dungeon/{generate.ts, walls.ts, boss.ts}
src/core/rules/{movement.ts, combat.ts, skills.ts, inventory.ts, npcs.ts}
src/bridge/{bus.ts, input-queue.ts, controller.ts}
src/game/{config.ts, zoom.ts, scenes/BootScene.ts, scenes/DungeonScene.ts, render/map-layer.ts, render/entity-layer.ts, render/fx.ts}
src/ui/{overlay.css, dom.ts, hud.ts, dpad.ts, skills-bar.ts, toasts.ts, target-card.ts, keyboard.ts, rotate-notice.ts}
src/ui/panels/{sheet.ts, menu.ts, bag.ts, stats.ts, minimap.ts, merchant.ts, npc-dialog.ts, confirm.ts, save.ts}
src/ui/screens/{main-menu.ts, class-select.ts, end-screen.ts, load.ts}
tests/** (espeja src/)
```

---

### Task 1: Scaffold Vite + TS + Phaser + Vitest; retirar Vue

**Files:**
- Delete: `src/**` (Vue), `vue.config.js`, `babel.config.js`, `public/index.html`, `public/404.html`, `public/manifest.json`, `public/robots.txt`
- Move: `src/assets/*` → `public/assets/`; `src/gamedata/*.json` → `src/data/`
- Create: `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `src/main.ts`, `src/data/index.ts`, `tests/data/data.test.ts`

**Interfaces:**
- Produces: `src/data/index.ts` exporta `heroes`, `items`, `monsters`, `npcs`, `skills`, `terrains` tipados (`HeroDef`, `ItemDef`, `MonsterDef`, `SkillDef`, `NpcsDef`, `TerrainDef`), con forma idéntica al JSON.
- Scripts: `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`), `assets` (`node tools/gif-to-sheet.mjs`).

- [ ] **Step 1:** Mover assets y datos con `git mv`, borrar los archivos Vue y crear el proyecto (`npm i phaser@^4.3.0 dungeon-generator@0.0.1 qrcode`; dev: `vite typescript vitest sharp @types/qrcode`). `index.html` con `<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">`, `<div id="game">` y `<div id="ui">`. Conservar `public/favicon.ico` y `public/img/icons`.
- [ ] **Step 2: Test** `tests/data/data.test.ts`:
  - `Object.keys(heroes)` es `['paladin','wizard','priest','archer']`.
  - `monsters.boss_7.name === 'Queen Gorgon'`.
  - Todos los `skills[*].price` son `number` (convertir los strings del JSON a números en `src/data/Skills.json`).
- [ ] **Step 3:** `npm test` → PASS. `npm run build` → sale sin error y genera `dist/`.
- [ ] **Step 4:** Commit `chore: scaffold Vite + Phaser 4 + Vitest, remove Vue app`.

### Task 2: Conversión GIF → spritesheet

**Files:**
- Create: `tools/gif-to-sheet.mjs`, `tests/tools/gif-to-sheet.test.ts`
- Generated (commit): `public/assets/sprites/*.png`, `public/assets/sprites/manifest.json`

**Interfaces:**
- Produces: `manifest.json` = `Record<string, { url: string; frameWidth: number; frameHeight: number; frames: number; frameRate: number }>`. Clave = `<carpeta>/<nombre sin extensión>`, p. ej. `monsters/Bat`, `monsters/Bat_death`, `heroes/paladin`, `npcs/merchant`, `terrains/Fog`, `ui/intro__fire`. `frameRate = round(1000 / promedio(delay))`, o 10 si no hay delay.
- Exporta `convertGif(inputPath: string, outDir: string): Promise<ManifestEntry>`.

- [ ] **Step 1: Test:** `convertGif('public/assets/monsters/Bat.gif', tmp)` → `frames > 1`, `frameWidth === metadata.width`, `frameHeight === metadata.pageHeight`, y el PNG generado mide `frameWidth × frameHeight*frames`.
- [ ] **Step 2:** Correr → FAIL.
- [ ] **Step 3:** Implementar con `sharp(path, { animated: true })` → `.png()` (sale como tira vertical). Leer `pages`, `pageHeight` y `delay` de `metadata()`. El CLI recorre todos los `.gif` de `public/assets/**` (excepto `sprites/`) y escribe el manifest.
- [ ] **Step 4:** `npm test` → PASS. `npm run assets` → manifest con todas las claves de monstruos (+`_death`), héroes, NPCs, `terrains/Fog` y los gifs de `ui/intro__*`.
- [ ] **Step 5:** Commit `feat(tools): convert GIFs to spritesheets`.

### Task 3: Tipos de core, RNG con semilla y stats derivadas

**Files:**
- Create: `src/core/types.ts`, `src/core/rng.ts`, `src/core/stats.ts`, `tests/core/rng.test.ts`, `tests/core/stats.test.ts`

**Interfaces (Produces; las usan todas las tareas siguientes):**
```ts
export type Dir = 'up' | 'down' | 'left' | 'right'
export interface Pos { r: number; c: number }
export const key = (p: Pos) => `${p.r}_${p.c}`            // en types.ts
export type Tile = 0 | 1 | 2 | 3 | 'P'
export type Theme = 'cave' | 'crypt' | 'plateau'
export interface WallSprite { imageWall: string; dotClass: string; diagonalClass: string }
export interface MonsterState { id: string; pos: Pos; kind: string; level: number; damage: number; alive: boolean }
export type NpcType = 'merchant' | 'necromancer' | 'chest' | 'viking' | 'monk' | 'zombie'
export interface NpcState { id: string; pos: Pos; type: NpcType; items?: string[]; skills?: string[] }
export interface Dungeon {
  number: number; seed: number; bossId: string | null; theme: Theme
  tiles: Tile[][]; wallSprites: Record<string, WallSprite>
  portal: Pos; playerStart: Pos
  monsters: MonsterState[]; npcs: NpcState[]; items: Record<string, string>   // key(pos) -> itemId
}
export interface SkillSlot { id: string; charges: number }
export interface PlayerState {
  classId: string; pos: Pos; level: number; exp: number; nextLevelExp: number
  baseHealth: number; baseAttack: number; baseCritical: number
  damage: number; gold: number; score: number; area: number
  skills: SkillSlot[]; inventory: string[]                      // itemIds, máx 10
}
export type Selection = { kind: 'monster' | 'npc'; id: string } | null
export interface GameState {
  phase: 'playing' | 'dead' | 'won'
  player: PlayerState; dungeon: Dungeon
  discovered: Set<string>; fogEnabled: boolean; selection: Selection
  entrySnapshot: SaveData                                        // definido en Task 15; antes: `unknown`
}
export type NpcDialog = { npcId: string; text: string; options: { action: NpcAction; label: string; disabled?: boolean }[] }
export type NpcAction = 'close' | 'openChest' | 'breakChest' | 'payViking' | 'payMonk' | 'openShop'
export type GameEvent =
  | { type: 'moved'; from: Pos; to: Pos } | { type: 'bumped'; dir: Dir }
  | { type: 'selected'; selection: Selection }
  | { type: 'damageDealt'; monsterId: string; amount: number; critical: boolean }
  | { type: 'playerDamaged'; amount: number } | { type: 'healed'; amount: number }
  | { type: 'monsterDied'; monsterId: string } | { type: 'itemDropped'; itemId: string; pos: Pos }
  | { type: 'itemPicked'; itemId: string; pos: Pos } | { type: 'levelUp'; level: number }
  | { type: 'fogChanged' } | { type: 'dungeonEntered' }
  | { type: 'npcDialog'; dialog: NpcDialog } | { type: 'npcRemoved'; npcId: string }
  | { type: 'shopOpened'; npcId: string }
  | { type: 'toast'; text: string } | { type: 'stateChanged' }
  | { type: 'gameOver' } | { type: 'victory' }
export interface Rng { next(): number; int(min: number, max: number): number; pick<T>(a: readonly T[]): T; seed(): number }
```
- `rng.ts`: `createRng(seed: number): Rng` (mulberry32). `int` incluye ambos extremos. `seed()` devuelve un entero nuevo en `[0, 2^31-1]`.
- `stats.ts`: `stats(p: PlayerState): { attack: number; maxHealth: number; critical: number; goldMultiplier: number; currentHealth: number }`. Suma `counter` de los items del inventario según su tipo (`attack` / `life` / `critical` / `gold`). `goldMultiplier = 1 + Σgold`.

- [ ] **Step 1: Tests:**
  - `createRng(42)` produce la misma secuencia dos veces; `int(1,3)` en 1000 tiradas solo da {1,2,3}.
  - `stats` con `baseAttack 10` + `['dagger','sword1']` → `attack 13`.
  - `baseHealth 75` + `armor1` → `maxHealth 85`.
  - `currentHealth = maxHealth - damage`.
- [ ] **Step 2:** FAIL → implementar → PASS (`npm test -- tests/core`).
- [ ] **Step 3:** Commit `feat(core): types, seeded rng, derived stats`.

### Task 4: Generación de mazmorras (normal, jefe, muros)

**Files:**
- Create: `src/core/dungeon/walls.ts`, `src/core/dungeon/boss.ts`, `src/core/dungeon/generate.ts`, `tests/core/dungeon.test.ts`

**Interfaces:**
- Consumes: `types`, `createRng`.
- Produces:
  - `computeWallSprites(tiles: Tile[][]): Record<string, WallSprite>`: port exacto de `generateWallSprites` (`git show master:src/components/GameController.vue`, líneas 121-190).
  - `export interface GenInput { number: number; area: number; playerLevel: number; learnedSkills: string[]; seed: number }`
  - `generateDungeon(i: GenInput): Dungeon`: si `i.number % 6 === 0` llama a `generateBossRoom(i)`; si no, hace el port de `buildMap` (líneas 249-432) con `createRng(i.seed)` en lugar de `Math.random`, y pasa `seed: i.seed` a `new Dungeon({...})` de `dungeon-generator`.
  - `generateBossRoom(i)`: layout fijo de `buildBoss` (líneas 215-248). `bossId = 'boss_' + i.area`, jefe nivel 1 en `4_2`, `bigPotion` en `1_3`, portal en `1_1`, jugador en `6_2`.
- Calendario (por `number`, empieza en 1):
  - merchant si es par: `['potion','bigPotion','key']` + 6 items al azar sin potion/key + 1 skill no aprendida.
  - necromancer siempre.
  - chest si es par.
  - viking si `% 3 === 0`.
  - monk si `% 5 === 0`.
  - zombie junto al inicio si `number === 1 || (number - 1) % 6 === 0`.
- Niveles de monstruo:
  - nivel máximo = `playerLevel`; `+1` si `area === 2`; `+2` si `area > 2`.
  - Cada monstruo: 50% nivel del jugador, 35% `+1`, 15% el máximo.
- Ids estables: `m0..mN`, `n0..nN`.

- [ ] **Step 1: Tests:**
  - `generateDungeon(x)` y `generateDungeon(x)` con la misma semilla dan resultados `toEqual`; con semilla distinta, mapas distintos.
  - `monsters.length === roomCount*3`, con `roomCount ∈ {7,9,11,13}`.
  - Monstruos, NPCs, portal, items y `playerStart` están en celdas distintas y transitables.
  - El merchant solo aparece en números pares y el zombie en los números 1, 7 y 13.
  - `generateDungeon({number: 6, area: 1, …}).bossId === 'boss_1'` y `tiles[1][1] === 'P'`.
  - `computeWallSprites` sobre una matriz 3×3 con un muro central rodeado de suelo → `imageWall === '_nesw'`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Commit `feat(core): seeded dungeon and boss room generation`.

### Task 5: Estado de partida: nueva partida, entrar a mazmorra, niebla

**Files:**
- Create: `src/core/state.ts`, `tests/core/state.test.ts`

**Interfaces:**
- Produces:
  - `newGame(classId: string, rng: Rng): GameState`: jugador desde `heroes[classId]`, con `nextLevelExp 5`, `area 1`, cada skill con `charges = skills[id].points` e inventario vacío. Entra a la mazmorra 1 con `seed = rng.seed()`.
  - `enterDungeon(s: GameState, number: number, seed: number): GameEvent[]`: si `number % 6 === 0`, primero `player.area += 1` (tras generar con el área previa, como hoy). Además:
    - coloca al jugador en `playerStart`;
    - reinicia `discovered`, `fogEnabled = true` y `selection = null`;
    - revela la niebla;
    - guarda `entrySnapshot` (Task 15; hasta entonces es una copia profunda de `player` + `{number, seed}`).
    - Emite `dungeonEntered` y el toast `Begin dungeon N`.
  - `revealAround(s: GameState): void`: agrega el cuadrado 5×5 menos las esquinas (`|dr|*|dc| < 4`).
  - `passiveHint(s: GameState, p: Pos): string`: letra de la pasiva (`E` = portal, `N` = NPC, `M` = monstruo vivo) o `''`; solo aplica en celdas con niebla.
- Para el número de mazmorra, `Dungeon.number` es la fuente de verdad.

- [ ] **Step 1: Tests:**
  - `newGame('paladin', createRng(1))` → `player.baseHealth 75`, `skills` = `[{fury_attack,3},{heal,2}]`, `dungeon.number 1`, el jugador en `playerStart`, `discovered.size ≤ 21` e incluye la posición del jugador.
  - `enterDungeon(s, 6, seed)` → `area` pasa de 1 a 2 y `dungeon.bossId === 'boss_1'`.
  - `passiveHint` del paladin sobre el portal con niebla → `'E'`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Commit `feat(core): game state, dungeon entry, fog`.

### Task 6: Combate, nivel, skills, muerte y victoria

**Files:**
- Create: `src/core/rules/combat.ts`, `src/core/rules/skills.ts`, `tests/core/combat.test.ts`, `tests/core/skills.test.ts`

**Interfaces:**
- Produces:
  - `monsterMaxHealth(m: MonsterState): number` = `monsters[kind].health + 10*level`.
  - `attack(s, rng, o: { multiplier: number; ranged: boolean }): GameEvent[]`:
    - daño = `ceil(attack*multiplier)`; si `rng.next() <= critical`, ×2 → `damageDealt`;
    - si el monstruo muere:
      - `alive = false`, eventos `monsterDied` y `selection = null`;
      - oro `ceil(gold*goldMultiplier)` y score `+gold + level*10`, con los toasts `Monster drop N gold` y `X destroyed`;
      - `exp += 1`, y si `exp >= nextLevelExp` → `levelUp`;
      - drop de `potion` (15% si nivel < 5, si no 5%) → `itemDropped`;
      - si `bossId === 'boss_7'` → `phase = 'won'` + `victory`;
    - si sobrevive y no es `ranged`: contraataque de `attack + level` → `playerDamaged`, y si `damage >= maxHealth` → `phase = 'dead'` + `gameOver`.
    - Mismos textos de toast que `store/index.js`.
  - `levelUp(p: PlayerState): GameEvent[]`: suma `incrementalStats`, `level += 1`, `exp = 0`, `damage = 0`, `nextLevelExp = 5*level`, recarga todas las skills y toast `Player level up. +A ATK/+H HP/+C% critical`.
  - `canUseSkill(s, skillId): boolean` y `useSkill(s, skillId, rng): GameEvent[]`:
    - Melee: `attack({multiplier: counter})`.
    - Range: igual, con `ranged: true`.
    - Drain: `attack({multiplier: counter})` y cura `ceil(attack*drain)`.
    - Healing: cura `ceil(maxHealth*counter)`.
    - Para usarla: `charges > 0`; las ofensivas necesitan un monstruo seleccionado; Healing necesita `damage > 0`.
    - Al usarla, `charges -= 1` y toast `Player use X`.

- [ ] **Step 1: Tests** (con un `Rng` falso que devuelve valores fijos):
  - Ataque sin crítico: un monstruo `goblin` nivel 1 (vida 35) recibe 10 de daño.
  - Contraataque `2+1 = 3` → `player.damage === 3`.
  - Con crítico, el daño es 20.
  - Matar al monstruo → oro `35`, `score += 45`, `exp 1`.
  - `exp` que salta de 4 a 6 sube de nivel igual (fix `>=`).
  - Un contraataque letal → `phase 'dead'` + `gameOver`.
  - Matar a `boss_7` → `victory`.
  - Skills:
    - `explosion` no recibe contraataque.
    - `heal` con `damage 0` → `canUseSkill === false` y las cargas no cambian.
    - Una ofensiva sin selección no consume carga.
    - Cargas en 0 → `[]`.
    - Subir de nivel recarga las cargas.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Commit `feat(core): combat, leveling, skills, death and victory`.

### Task 7: Inventario y NPCs

**Files:**
- Create: `src/core/rules/inventory.ts`, `src/core/rules/npcs.ts`, `tests/core/inventory.test.ts`, `tests/core/npcs.test.ts`

**Interfaces:**
- Produces:
  - `useItem(s, index): GameEvent[]`: solo pociones; cura `counter` sin bajar `damage` de 0 y consume el item. Con vida llena: toast `Player has full health` y no lo consume.
  - `discardItem(s, index): GameEvent[]`: si el item es `life`, `damage -= counter` (mínimo 0).
  - `talk(s, npcId, rng): GameEvent[]` → `npcDialog`. Textos y opciones por NPC:
    - **necromancer:** `pick` de `npcs.necromancer.types`; aplica la acción al abrir:
      - Gold: `+int(11,150)` de oro;
      - Score: `+int(51,200)`;
      - Potion/Key: el item, o toast de inventario lleno;
      - Fog: `fogEnabled = false`.
      - Opción única: `close`.
    - **chest:** con key → `dialogWithKey` + `openChest` / `breakChest`; sin key → `dialog` + `breakChest` / `close`.
    - **viking / monk:** costo `price * min(level, 5)`. Opciones `payViking`/`payMonk` (`disabled` si falta oro) y `close`.
    - **zombie:** texto que anuncia `monsters['boss_'+area].name`. Si es `boss_7`, el texto lo presenta como jefe final.
    - **merchant:** emite `shopOpened`.
  - `npcAction(s, npcId, action, rng): GameEvent[]`:
    - `openChest`: consume la key y da al azar `earnItem` (potion/dagger), `earnScore` (250) o `earnExperience` (+5 exp, con chequeo de subida de nivel).
    - `breakChest`: destruye el cofre.
    - `payViking`: crítico +0.03.
    - `payMonk`: recarga las skills.
    - `close`: si es el necromancer, se va (`npcRemoved` + toast `The necromancer has suddenly escaped.`).
    - Tras pagar o abrir/romper, el NPC se retira con `npcRemoved`.
  - `buyItem(s, npcId, itemId)` / `buySkill(s, npcId, skillId): GameEvent[]`, con los toasts `Your inventory is full`, `Insufficient gold`, `You can't learn more skills` (6) y `Player bought X`. La skill comprada entra con todas sus cargas.

- [ ] **Step 1: Tests:**
  - Poción con `damage 50` → `damage 20` (en `potion`, `counter` es 30).
  - Comprar con 10/10 → no descuenta oro.
  - Comprar sin oro → `Insufficient gold`.
  - `payViking` sube `baseCritical` en 0.03 y quita el NPC.
  - `openChest` sin key no está entre las opciones.
  - Necromancer `Fog` → `fogEnabled === false`.
  - Necromancer `Key` con 10/10 → el inventario sigue con 10.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Commit `feat(core): inventory and NPC interactions`.

### Task 8: Movimiento y selección

**Files:**
- Create: `src/core/rules/movement.ts`, `tests/core/movement.test.ts`

**Interfaces:**
- Consumes: `state.ts`, `attack` (Task 6), `talk` (Task 7).
- Produces:
  - `move(s: GameState, dir: Dir, rng: Rng): GameEvent[]`, con este orden de reglas:
    1. Si la celda destino coincide con la posición de la selección → `confirm(s, rng)`.
    2. Fuera del mapa o muro → `selection = null`, evento `bumped`.
    3. Monstruo vivo → `selection = {monster}`, evento `selected`.
    4. NPC → `selection = {npc}`, evento `selected`.
    5. Si no → `selection = null`, mover (`moved`), `revealAround` + `fogChanged`, recoger item (`itemPicked` + toast `Player picked X`, o toast `Inventory is full` y el item queda). Si es el portal: `enterDungeon(s, number+1, rng.seed())`.
  - `confirm(s: GameState, rng: Rng): GameEvent[]`: monstruo seleccionado → `attack(s, rng, {multiplier: 1, ranged: false})`; NPC seleccionado → `talk(s, npcId, rng)`; sin selección → `[]`.
  - Con `phase !== 'playing'`, todo devuelve `[]`.

- [ ] **Step 1: Tests (sobre un `GameState` armado a mano con mapa pequeño):**
  - Mover a suelo libre → `moved`; la nueva posición queda en `discovered`.
  - Mover contra un muro → `bumped`; la posición no cambia.
  - Moverse hacia un monstruo una vez → `selected` **y el monstruo no recibe daño**.
  - Con un monstruo seleccionado arriba, mover a la izquierda → `selection === null` y el jugador se movió.
  - Pisar un item con inventario 10/10 → el item sigue en `dungeon.items` y sale el toast `Inventory is full`.
  - Pisar el portal → `dungeon.number` se incrementa en 1.
  - Seleccionar un monstruo y repetir la misma dirección → recibe daño (`damageDealt`) una sola vez.
  - Con `phase 'dead'`, `move` devuelve `[]`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Commit `feat(core): movement and two-step selection`.

### Task 9: Bridge: bus, cola de input y controlador

**Files:**
- Create: `src/bridge/bus.ts`, `src/bridge/input-queue.ts`, `src/bridge/controller.ts`, `tests/bridge/input-queue.test.ts`, `tests/bridge/controller.test.ts`

**Interfaces:**
- Produces:
  - `bus.ts`: `createBus(): Bus` con `on(type, fn) => unsubscribe` y `emit(e: GameEvent)`.
  - `input-queue.ts`: `class InputQueue<A>` con `constructor(run: (a: A) => void)`, `push(a)`, `setBusy(b: boolean)` y `clear()`:
    - libre → ejecuta en el acto;
    - ocupada → guarda solo la última acción (máx. 1);
    - `setBusy(false)` → ejecuta la acción pendiente.
  - `controller.ts`: `type Action = { kind: 'move'; dir: Dir } | { kind: 'confirm' } | { kind: 'skill'; id: string } | { kind: 'useItem' | 'discardItem'; index: number } | { kind: 'npc'; npcId: string; action: NpcAction } | { kind: 'buyItem' | 'buySkill'; npcId: string; id: string }`
  - `createController(state: GameState, bus: Bus, rng: Rng): { dispatch(a: Action): void; setAnimating(b: boolean): void; getState(): GameState }`:
    - `move` y `confirm` pasan por la `InputQueue`; el resto se ejecuta directo.
    - Emite cada evento al bus y al final `stateChanged`.
    - En `gameOver`/`victory`, `queue.clear()`.
    - Con un panel abierto, la UI no despacha movimiento (eso es responsabilidad de la UI).

- [ ] **Step 1: Tests:**
  - Cola ocupada + 3 `push` → al liberar se ejecuta solo la última.
  - Con `setAnimating(true)`, un segundo `move` hacia un monstruo ya seleccionado no ataca hasta liberar, y ataca una sola vez.
  - Tras `gameOver`, liberar la cola no ejecuta nada.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Commit `feat(bridge): event bus, input queue, controller`.

### Task 10: Phaser: boot, carga de assets y render del mapa

**Files:**
- Create: `src/game/config.ts`, `src/game/zoom.ts`, `src/game/scenes/BootScene.ts`, `src/game/scenes/DungeonScene.ts`, `src/game/render/map-layer.ts`, `src/game/render/entity-layer.ts`, `tests/game/zoom.test.ts`
- Modify: `src/main.ts`

**Interfaces:**
- Consumes: `manifest.json`, `Controller`, `Bus`.
- Produces:
  - `TILE = 20` (px fuente).
  - `computeZoom(viewWidth: number): number` = `max(1, floor(viewWidth / 160))`.
  - `createGame(parent: HTMLElement): Phaser.Game`, con `render.pixelArt`, `scale.mode RESIZE` y fondo `#000`.
  - `BootScene` carga tiles por tema (`assets/terrains/<theme>/*.png`), `Portal.png`, los items (`assets/items/*`) y cada entrada del manifest como `spritesheet`, y crea las animaciones `<clave>` en loop (las `_death` sin loop).
  - `DungeonScene.init({ controller, bus })`.
  - `MapLayer.build(d: Dungeon)` dibuja suelo, muros, diagonales y puntos igual que `Cell.vue` (`git show master:src/components/Map/Cell.vue`). `MapLayer.updateFog(s)` pinta la niebla con `terrains/Fog` y oscurecida al 50%, más las letras de la pasiva en las celdas con niebla (oro `#bfa561`, fuente pixel).
  - `EntityLayer`: un sprite por monstruo, NPC, item y el héroe. Los de 16 px se anclan al centro inferior del tile. El nivel del monstruo va en una etiqueta y su barra de vida aparece solo si tiene daño.
  - En `resize`, `cameras.main.setZoom(computeZoom(width))`.

- [ ] **Step 1: Test:** `computeZoom(320) === 2`, `computeZoom(390) === 2`, `computeZoom(768) === 4`, `computeZoom(100) === 1`.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** En `main.ts`, temporalmente, `newGame('paladin', createRng(Date.now()))` + `DungeonScene`. `npm run dev` y abrir con Playwright en un viewport de iPhone 13: el mapa ocupa toda la pantalla, los tiles se ven nítidos, se notan los muros con sus bordes y la niebla, y el héroe queda centrado.
- [ ] **Step 4:** Commit `feat(game): boot, asset loading, map and entity rendering`.

### Task 11: Animaciones: movimiento, cámara, rebote y feedback de combate

**Files:**
- Create: `src/game/render/fx.ts`
- Modify: `src/game/scenes/DungeonScene.ts`, `src/game/render/entity-layer.ts`

**Interfaces:**
- Consumes: eventos del bus, `controller.setAnimating`.
- Produces (en `fx.ts`, todas devuelven `Promise<void>`):
  - `tweenMove(scene, sprite, to, 150)`: `Quad.easeOut`. La cámara usa `startFollow(hero, true)` con lerp 1, así que sigue al héroe durante el tween.
  - `bump(scene, sprite, dir)`: 3 px hacia `dir` y vuelta, 60 ms en total con yoyo.
  - `floatText(scene, worldPos, text, { color, big })`: sube 12 px y se desvanece en 600 ms. El daño va en rojo y el crítico como `-N CRIT`, más grande.
  - `hitFlash(sprite)`: tinte blanco durante 80 ms.
  - `critShake(scene)`: `cameras.main.shake(120, 0.004)` + `navigator.vibrate?.(30)`.
  - `deathAnim(sprite, kind)`: reproduce `monsters/<img>_death` y después un fade de 300 ms.
  - `levelUpFlash(scene)`.
  - Selección: contorno rojo (`postFX`/tinte o un sprite de contorno) sobre el monstruo o NPC seleccionado.
- La escena llama `setAnimating(true)` antes de animar `moved` / `bumped` / `damageDealt` y `setAnimating(false)` al resolver. Con `dungeonEntered`, se reconstruyen las capas.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** Verificar con un script de Playwright (viewport de iPhone 13):
  - Tras pulsar una dirección, una captura a los 75 ms muestra al héroe entre dos tiles y otra a los 200 ms, ya en el destino.
  - El aviso de selección aparece antes de cualquier daño.
  - Guardar las capturas en el scratchpad y revisarlas.
- [ ] **Step 3:** `npm test && npm run build` → PASS.
- [ ] **Step 4:** Commit `feat(game): movement tween, camera follow, combat feedback`.

### Task 12: Overlay del HUD: barra superior, D-pad, skills, toasts, ficha del objetivo, teclado

**Files:**
- Create: `src/ui/overlay.css`, `src/ui/dom.ts`, `src/ui/hud.ts`, `src/ui/dpad.ts`, `src/ui/skills-bar.ts`, `src/ui/toasts.ts`, `src/ui/target-card.ts`, `src/ui/keyboard.ts`, `src/ui/rotate-notice.ts`, `tests/ui/toasts.test.ts`

**Interfaces:**
- Consumes: `Controller`, `Bus`, `stats()`, `canUseSkill()`.
- Produces:
  - `h(tag, attrs, ...children): HTMLElement` (helper de DOM).
  - `mountHud(root, ctrl, bus)`: barra superior con HP (barra roja usando `ui/red_status_bar.png`), `Lv N`, oro, `D<number>` y botón `≡`.
  - `mountDpad(root, ctrl)`: 4 flechas + botón central. El central despacha `confirm`, muestra el icono `ui/dungeonUI__controlsAttack.png` con un monstruo seleccionado y `ui/dungeonUI__controlsTalk.png` con un NPC.
  - `mountSkillsBar(root, ctrl, bus)`: slots de 2×3 con icono, `charges/points` y estado deshabilitado según `canUseSkill`.
  - `createToasts(root): { push(text: string): void }`: máx. 3 visibles, cada uno 2000 ms.
  - `mountTargetCard(root, bus)`: retrato (`assets/monsters/portraits/<img>.png` o `assets/npcs/portraits/<type>.png`), nombre, nivel y barra de vida.
  - `bindKeyboard(ctrl)`: WASD/flechas → `move`, Space → `confirm`, `1`–`6` → skill.
  - `mountRotateNotice(root)`: aparece con `orientation: landscape` en pantallas de menos de 900 px de alto y bloquea el input.
- CSS:
  - fuente `OpenSansPX` con `@font-face` desde `assets/font/OpenSansPXBold.ttf`; `image-rendering: pixelated`;
  - márgenes `env(safe-area-inset-*)`; fondos `rgba(0,0,0,.55)`; botones de 56 px como mínimo;
  - D-pad abajo a la derecha y skills abajo a la izquierda;
  - `#ui` con `pointer-events: none`, salvo en sus controles.

- [ ] **Step 1: Test** (`vitest` con entorno `happy-dom`; agregar `happy-dom` a dev): `push` ×5 → hay 3 elementos en el DOM; tras `vi.advanceTimersByTime(2000)` quedan 0.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Revisión con Playwright en viewport de iPhone 13: el D-pad y las skills quedan en la zona del pulgar sin tapar al héroe, el mapa se ve detrás y moverse, seleccionar y atacar desde el D-pad funciona.
- [ ] **Step 4:** Commit `feat(ui): HUD overlay, d-pad, skills, toasts, target card`.

### Task 13: Paneles: menú, bag, stats, minimapa, merchant, diálogos de NPC, confirmar retirada

**Files:**
- Create: `src/ui/panels/{sheet.ts, menu.ts, bag.ts, stats.ts, minimap.ts, merchant.ts, npc-dialog.ts, confirm.ts}`, `tests/ui/sheet.test.ts`

**Interfaces:**
- Produces:
  - `openSheet(root, title, content: HTMLElement): { close(): void }`: panel inferior con fondo `ui/dungeonUI__menuBg.png` que se cierra tocando fuera o con `✕`. Mientras está abierto, `document.body.dataset.panel = 'open'`; D-pad y teclado lo consultan y no despachan nada.
  - `menu`: Bag, Stats, Map, Save (Task 15; oculto hasta entonces) y Retreat.
  - `bag`: grilla de 10 slots (`ui/slot.jpg`). Al tocar un item, detalle con `name`, `description`, **Use** (solo pociones) y **Discard**.
  - `stats`: clase, nivel, exp, ATK/HP/CRIT (base + bonus), pasiva y skills con su descripción.
  - `minimap`: `<canvas>` de 2 px por celda con lo descubierto (suelo gris, muros oscuros, portal verde si está descubierto, jugador en blanco).
  - `merchant`: se abre con `shopOpened`. Muestra items y skill con precio y el oro actual; compra con `buyItem`/`buySkill`.
  - `npc-dialog`: se abre con `npcDialog`. Caja inferior con estilo `ui/bottomDialog__message.png` y un botón por opción; la deshabilitada se ve atenuada.
  - `confirm(root, text): Promise<boolean>`: lo usa Retreat; con "sí" vuelve al menú principal.

- [ ] **Step 1: Test:** con la hoja abierta → `dataset.panel === 'open'`; un `keydown` de `w` no despacha nada; al cerrar, sí despacha.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Recorrido con Playwright: abrir la bag, usar una poción, abrir stats y el mapa, retirarse y volver al menú.
- [ ] **Step 4:** Commit `feat(ui): bag, stats, minimap, merchant, npc dialogs, retreat`.

### Task 14: Pantallas: menú principal, selección de clase, fin (muerte/victoria)

**Files:**
- Create: `src/ui/screens/{main-menu.ts, class-select.ts, end-screen.ts}`
- Modify: `src/main.ts` (enrutador simple de pantallas: `menu → classSelect → game → end → menu`)

**Interfaces:**
- Produces:
  - `showMainMenu(root, { onNew, onLoad? })`: arte de `ui/intro__bg.png`, `intro__title.png`, `intro__frame.png`, `intro__skullHead`, `intro__hands` e `intro__fire` (en DOM, los GIF se pueden usar directo como `<img>`) y botones `intro__btn.png`: **New Game** (+ **Load** en Task 15).
  - `showClassSelect(root, { onStart, onBack })`: las 4 clases con su retrato, stats iniciales y pasiva. **Start Game** queda deshabilitado hasta elegir una.
  - `showEndScreen(root, { won: boolean; dungeon: number; level: number; gold: number; score: number; onMenu })`: título `You died` / `Victory!`.
  - `main.ts` crea el juego Phaser al empezar la partida y lo destruye al salir.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** Recorrido con Playwright: menú → elegir wizard → jugar → forzar la muerte (en dev, `window.__debug.kill()` solo con `import.meta.env.DEV`) → pantalla de fin → menú → nueva partida sin errores en consola.
- [ ] **Step 3:** `npm test && npm run build` → PASS.
- [ ] **Step 4:** Commit `feat(ui): main menu, class select, end screens`.

### Task 15: Guardado: código + QR y carga

**Files:**
- Create: `src/core/save.ts`, `src/ui/panels/save.ts`, `src/ui/screens/load.ts`, `tests/core/save.test.ts`
- Modify: `src/core/state.ts` (`entrySnapshot: SaveData`, `loadGame`), `src/ui/panels/menu.ts`, `src/ui/screens/main-menu.ts`, `src/main.ts` (leer `#save=`)

**Interfaces:**
- Produces:
  - `interface SaveData { v: 1; classId: string; level: number; exp: number; nextLevelExp: number; baseHealth: number; baseAttack: number; baseCritical: number; damage: number; gold: number; score: number; area: number; skills: SkillSlot[]; inventory: string[]; dungeonNumber: number; dungeonSeed: number }`. `area` es el valor **antes** del incremento por jefe, para regenerar igual.
  - `snapshot(s: GameState): SaveData` (se toma en `enterDungeon`).
  - `loadGame(d: SaveData): GameState`: reconstruye el jugador, regenera con `generateDungeon({number, area, playerLevel: level, learnedSkills: skills.map(id), seed})` y aplica el mismo incremento de área que `enterDungeon`.
  - `encodeSave(d): Promise<string>`: JSON → `CompressionStream('deflate-raw')` → base64url → `'.'` → CRC32 (8 hex) de los bytes comprimidos.
  - `decodeSave(code: string): Promise<SaveData>`: lanza `SaveError` con `reason: 'corrupt' | 'version'`.
  - Panel Save: `QRCode.toDataURL(location.origin + location.pathname + '#save=' + code)`, el código en un `<textarea readonly>` y **Copy** (`navigator.clipboard.writeText`, con fallback de seleccionar el texto).
  - Pantalla Load: campo para pegar el código + **Load**. Muestra `Invalid save code` o `Save from another version` y no toca nada más.
  - `main.ts`: si existe `location.hash` con `#save=`, decodifica, carga y hace `history.replaceState` sin hash. Si el código falla, muestra el menú con el error.

- [ ] **Step 1: Tests:**
  - Ida y vuelta: `decodeSave(await encodeSave(x))` es igual a `x`.
  - `loadGame(snapshot(s)).dungeon` es igual a `s.dungeon` al entrar (mismo mapa, monstruos y NPCs).
  - Con un snapshot de mazmorra de jefe (número 6) se regenera la sala del jefe del área correcta.
  - Cambiar un carácter del código → `corrupt`.
  - Código truncado → `corrupt`.
  - `'hola'` → `corrupt`.
  - Un JSON con `v: 2` bien codificado → `version`.
  - Un snapshot típico (nivel 5, 10 items, 4 skills) produce un código de ≤ 400 caracteres.
- [ ] **Step 2:** FAIL → implementar → PASS.
- [ ] **Step 3:** Recorrido con Playwright:
  - jugar hasta la mazmorra 2 → Save → copiar el código;
  - recargar → Load → se está al inicio de la mazmorra 2 con el mismo mapa y el mismo inventario;
  - abrir la URL `#save=` en una pestaña nueva → misma partida.
- [ ] **Step 4:** Commit `feat: save/load via code and QR`.

### Task 16: Pulido final y verificación mobile

**Files:**
- Modify: `README.md` (stack nuevo: Node 22, `npm run dev`, `npm test`, `npm run assets`, `npm run build`; capturas nuevas en `screens/`), `.gitignore`

- [ ] **Step 1:** Recorrido completo con Playwright en iPhone SE (375×667) y Pixel 7: menú → clase → mazmorra 1 → merchant (en la mazmorra 2) → jefe (forzar `enterDungeon(s, 6, …)` con el helper de debug) → victoria (con `boss_7` forzado). Sin errores en consola.
- [ ] **Step 2:** Rotar el viewport a landscape → aparece el aviso; al volver a portrait, el estado sigue igual y la cámara queda centrada.
- [ ] **Step 3:** `npm test && npm run build` → PASS; `dist/` funciona con `npx vite preview`.
- [ ] **Step 4:** Commit `docs: update README for Phaser rewrite`.

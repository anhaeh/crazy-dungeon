# Niebla de estrellas con partículas: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** reemplazar la imagen animada de niebla por estrellas de partículas en las vistas 3D y 2D, con costo mínimo.

**Architecture:** la matemática (zonas, franjas, wrap) va en un módulo sin Phaser, con tests. Una textura de estrellas generada en canvas se comparte entre dos capas finas: `Stars3D` (emisor GPU de `World3D`) y `Stars2D` (emisor 2D). Las capas de mapa dejan de dibujar niebla.

**Tech Stack:** Phaser 4.3.0, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-21-particle-fog-design.md`

## Global Constraints

- Topes: 300 estrellas y una llamada de dibujo en 3D; 80 estrellas en 2D.
- La vista 2D debe funcionar con el renderer Canvas.
- Sin dependencias nuevas; sin cambios en `src/core`.
- **Sin commits:** `map-layer.ts`, `map-layer-3d.ts` y `DungeonScene.ts` ya tienen cambios del usuario sin commitear. No mezclar, descartar ni commitear; no hacer push.

## Review Focus

1. Caminar seguido en una dirección: el borde que aparece ya tiene estrellas (3D: franjas; 2D: wrap).
2. Entrar a otra mazmorra: el cielo aparece lleno desde el primer cuadro y sin duplicar emisores.
3. Cambiar 2D/3D en plena partida: la textura no se crea dos veces.
4. Girar o redimensionar la pantalla: las estrellas cubren la vista nueva.
5. Volver de una pestaña oculta: sin ráfaga ni vacío prolongado.

---

### Task 1: Matemática y textura de estrellas

**Files:** Create `src/game/render/stars.ts`, `src/game/render/star-texture.ts`; Test `tests/game/stars.test.ts`.

**Produces:**
- `interface Zone { x: number; z: number; w: number; d: number }` (centro y tamaño; en 2D, `z`/`d` son el eje vertical).
- `wrap(v: number, center: number, size: number): number`: lleva `v` a `[center - size/2, center + size/2)`.
- `enteredStrips(from: Zone, to: Zone): Zone[]`: partes de `to` que `from` no cubría, sin solaparse. `[]` si no se movió; `[to]` si no se tocan. Solo para zonas de igual tamaño.
- `starsFor(z: Zone, density: number, roll: () => number): number`: área × densidad; la fracción se redondea por azar.
- `starTexture(scene: Phaser.Scene): string`: crea una sola vez el canvas `stars` y devuelve su clave. `STAR_FRAMES: string[]` repite nombres para dar peso: ~80 % puntos blancos o azulados, ~15 % rojos o violetas, ~5 % cruces grandes.

- [ ] **Step 1:** Tests que fallan:

```ts
expect(wrap(11, 0, 20)).toBe(-9)
expect(wrap(-11, 0, 20)).toBe(9)
expect(wrap(10, 0, 20)).toBe(-10)
expect(wrap(47, 0, 20)).toBe(7) // salto de varias vueltas
const z = { x: 0, z: 0, w: 10, d: 20 }
expect(enteredStrips(z, z)).toEqual([])
expect(enteredStrips(z, { ...z, x: 1 })).toEqual([{ x: 5.5, z: 0, w: 1, d: 20 }])
expect(enteredStrips(z, { ...z, z: -1 })).toEqual([{ x: 0, z: -10.5, w: 10, d: 1 }])
expect(enteredStrips(z, { ...z, x: 100 })).toEqual([{ ...z, x: 100 }])
// diagonal: la suma de áreas es el área nueva, 10*20 - 9*19
expect(enteredStrips(z, { ...z, x: 1, z: 1 }).reduce((a, s) => a + s.w * s.d, 0)).toBe(29)
expect(starsFor({ x: 0, z: 0, w: 1, d: 3 }, 0.5, () => 0.4)).toBe(2)
expect(starsFor({ x: 0, z: 0, w: 1, d: 3 }, 0.5, () => 0.6)).toBe(1)
```

- [ ] **Step 2:** `npx vitest run tests/game/stars.test.ts` → falla (módulo inexistente).
- [ ] **Step 3:** Implementar ambos archivos. → el mismo comando pasa.

### Task 2: Estrellas en la vista 3D

**Files:** Create `src/game/render3d/stars-3d.ts`; Modify `render3d/geometry.ts`, `render3d/map-layer-3d.ts`, `scenes/Dungeon3DScene.ts`; Test `tests/game/geometry.test.ts`.

**Consumes:** Task 1. **Produces:**
- `STAR_DEPTH = { near: 0.5, far: 4 }` y `starZone(x: number, z: number, width: number, height: number): Zone` en `geometry.ts`: rectángulo que contiene lo que ve la cámara en `y = -STAR_DEPTH.far`, más 1 casilla por lado.
- `class Stars3D { constructor(scene, world); reset(x, z): void; update(x, z): void }`.

- [ ] **Step 1:** Test que falla: para 390×844 y 844×390, proyectar las cuatro esquinas de la pantalla con `cameraOffset`, `PITCH` y `FOV` sobre `y = -0.5` e `y = -4`; todas caen dentro de `starZone(0, 0, …)`. Además `starZone(5, 7, …)` es la de `(0, 0)` desplazada.
- [ ] **Step 2:** Implementar `starZone`; el test pasa.
- [ ] **Step 3:** Implementar `Stars3D` con un solo `world.addParticles`: `maxParticles: 300`, `speed: 0`, `blendMode: 'ADD'`, `lifespan` 4000–12000, `alpha` 1→0, zona vertical entre `near` y `far`. Densidad = 300 / área de la zona.
  - `reset`: `killAll` y 300 estrellas con edades repartidas (parámetro `age` de `emitParticle`), para que el cielo nazca lleno y no se apague a la vez.
  - `update`: emite en cada `enteredStrips`; si cambió el tamaño de la zona, llama a `reset`. La emisión continua repone las que mueren.
- [ ] **Step 4:** Quitar de `MapLayer3D` el plano, `update()` y las constantes `FOG_*`. En la escena: crear `Stars3D` una vez en `create`, `reset` en `rebuild` (`world.removeAll()` no borra emisores) y `update` tras mover la cámara.
- [ ] **Step 5:** `npm test && npm run build` → todo pasa.

### Task 3: Estrellas en la vista 2D

**Files:** Create `src/game/render/stars-2d.ts`; Modify `render/map-layer.ts`, `scenes/DungeonScene.ts`.

**Consumes:** Task 1. **Produces:** `class Stars2D { constructor(scene); reset(): void; update(): void }`.

- [ ] **Step 1:** Implementar con un solo `scene.add.particles` en `DEPTH.fog`: máximo 80, sin velocidad, `lifespan` 4000–12000, alfa `sin(π·t)`, mezcla normal (igual en Canvas). La zona es `cameras.main.worldView` más una casilla por lado. `update` aplica `wrap` a cada partícula viva; `reset` limpia y adelanta la simulación 12 s. Las posiciones se redondean a px enteros.
- [ ] **Step 2:** Quitar de `MapLayer` el TileSprite y las constantes `FOG_*`. En la escena: `reset` en `rebuild`, después de `startFollow`; `update` en cada cuadro.
- [ ] **Step 3:** `npm test && npm run build` → todo pasa.

### Task 4: Limpieza y verificación

**Files:** Delete `public/assets/terrains/Fog.gif`, `public/assets/sprites/terrains__Fog.png`; Modify `public/assets/sprites/manifest.json`.

- [ ] **Step 1:** Antes de la Task 2, medir la base: Chromium con Playwright, 390×844, 10 s quieto y 10 s caminando, en 3D y `?2d`. Anotar FPS, tiempo medio de cuadro y, en 3D, `world.drawCalls`.
- [ ] **Step 2:** `grep -rn "terrains/Fog" src` sin resultados; borrar el GIF y su tira, y ejecutar `npm run assets`. `git status` no debe mostrar otros sprites cambiados.
- [ ] **Step 3:** Repetir la medición. Se acepta si el tiempo de cuadro no empeora en ninguna vista. Aclarar que es Chromium de escritorio, no un teléfono.
- [ ] **Step 4:** Capturas en ambas vistas de los cinco casos de Review Focus, y con `fogEnabled = false`. Consola sin errores.
- [ ] **Step 5:** `npm test && npm run build` → todo pasa. Entregar sin commitear.

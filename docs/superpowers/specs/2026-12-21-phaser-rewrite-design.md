# Crazy Dungeons — Reescritura a Phaser (MVP mobile)

Fecha: 2026-12-21
Estado: aprobado

## 1. Intención

Reescribir el juego (hoy Vue 2 + Vuex, celdas renderizadas como DOM) sobre **Phaser 4** para que se sienta como un juego mobile real: mapa a pantalla completa, animaciones y feedback de combate, interfaz mínima superpuesta. Se conserva el **look & feel** (pixel-art oscuro, assets actuales, fuente OpenSansPX, marcos de UI) y la **jugabilidad por turnos actual**. La base debe quedar simple y separada en capas para que los próximos MVPs agreguen contenido sin reescribir.

El stack actual (Vue 2, Node ≤14, vue-cli) está sin soporte; por eso es reescritura y no migración.

## 2. Objetivos, no-objetivos, anti-objetivos

**Objetivos (MVP)**
- Pantalla vertical (portrait), el mapa ocupa el 100% del viewport; la UI es una capa fija superpuesta y minimalista.
- Ciclo completo de juego: selección de clase → mazmorra procedural con niebla → combate → skills → bag/stats → NPCs (merchant, necromancer, chest, viking, monk, zombie) → jefe cada N mazmorras → game over → volver a jugar.
- Reglas de juego idénticas a las actuales (ver §5), salvo los cambios de control decididos (§6).
- Feedback de combate: números de daño flotantes, sacudida de cámara y vibración en críticos, animación de muerte, toasts en lugar del log.
- Buen rendimiento en mobile de gama media.

**No-objetivos (fuera de este MVP)**
- High Scores, Library, Credits (y su backend/axios).
- PWA / instalación offline (se puede agregar luego).
- Interfaz desktop específica (debe funcionar en desktop con teclado, pero no se diseña para eso).
- Nuevo contenido, balanceo o mecánicas nuevas (monstruos que se muevan, etc.).
- Movimiento por toque en el mapa o swipe.

**Anti-objetivos (sería un fracaso aunque "funcione")**
- Que el juego pierda la estética actual (pixel art borroso, fuentes genéricas, UI "web").
- Ataques accidentales: el jugador nunca debe atacar con un solo gesto no confirmado.
- Lógica de juego acoplada a Phaser o al DOM (impediría testear y escalar).
- UI recargada que tape el mapa permanentemente.

## 3. Restricciones

- Phaser 4.x (actual: 4.3), Vite, TypeScript.
- Pixel art nítido: config `render: { pixelArt: true }` y escala entera del tile.
- Solo portrait. En landscape se muestra un aviso "gira tu dispositivo".
- Phaser no reproduce GIF: los GIF animados (héroes, monstruos, `_death`, NPCs, fuego/intro) se convierten a spritesheets PNG + metadatos de frames con un script de build ejecutado una vez (no se modifica el arte).
- Los JSON de `src/gamedata/` se reutilizan tal cual (Heroes, Items, Monsters, Npcs, Skills, Terrains).
- Los textos del juego siguen en inglés como hoy.

## 4. Enfoques considerados

| Enfoque | Trade-off | Decisión |
|---|---|---|
| **A. Phaser para el mundo + UI HTML/CSS superpuesta + lógica TS pura** | Paneles/listas triviales en HTML, look reutilizable con los PNG actuales; requiere un bus de eventos entre capas | **Elegido** por el usuario |
| B. Todo en Phaser (UI en canvas) | Una sola tecnología, pero paneles con texto/listas/scroll son costosos e iterar UI es lento | Descartado |
| C. Phaser + Vue 3 para la UI | Familiar, template oficial; pero suma framework y store para ~4 piezas de UI, contra "mantenerlo simple" | Descartado |

## 5. Reglas de juego a conservar (referencia del código actual)

Fuente: `src/store/index.js`, `src/components/GameController.vue`, `src/components/Entities/**`, `src/components/UI/Skills/SkillItem.vue`.

- **Turnos:** los monstruos son estáticos y no actúan solos. Moverse no provoca reacción. Cada ataque del jugador a un monstruo vivo que sobreviva provoca un contraataque inmediato de `monster.attack + monster.level`. Skills de tipo `Range` no reciben contraataque.
- **Daño del jugador:** `ceil(attackTotal × multiplicadorSkill)`; crítico con probabilidad `criticalTotal` duplica el daño. `attackTotal` = base + suma de items `attack`; `criticalTotal` = base + items `critical`.
- **Vida:** máx = `health` base + suma de items `life`. Muerte cuando daño acumulado ≥ vida máx → game over.
- **Monstruos:** vida = `health + 10 × level`. Al morir: oro `ceil(gold × multiplicador)` (multiplicador = 1 + items `gold`), score `+gold + level×10`, +1 exp. Drop de poción 15% si nivel jugador < 5, si no 5%.
- **Nivel:** sube al llegar a `nextLevelMonsters` (5 × nivel). Al subir: stats incrementales de la clase, vida completa, cargas de skills restauradas.
- **Skills:** cargas por skill (`points`), se restauran al subir de nivel o con el monk. Tipos: Melee (multiplicador), Range (multiplicador, sin contraataque), Drain (×2 y cura 30% del ataque), Healing (cura % de vida máx; deshabilitada a vida llena). Las ofensivas requieren monstruo seleccionado. Máximo 6 skills.
- **Inventario:** 10 slots. Items pasivos (attack/life/critical/gold) aplican mientras estén en el bag; pociones se usan; key abre cofres. Se puede descartar un item (si es `life`, reduce el daño acumulado sin bajar de 0). Recoger un item = pisar su celda (si el bag no está lleno).
- **Mazmorra:** generador `dungeon-generator` (7/9/11/13 salas), tema al azar (cave/crypt/plateau), autotiling de muros (lógica `generateWallSprites`), decoraciones de suelo (5% / 5%), portal lejos del jugador, `roomCount × 3` monstruos de 5 tipos al azar con niveles según área, 15% de un item suelto.
- **Niebla:** se descubre el cuadrado 5×5 centrado en el jugador menos sus 4 esquinas (21 celdas, igual que hoy: `|i|·|j| < 4`); el necromancer puede eliminarla. La pasiva de clase revela con una letra la salida (E), NPCs (N) o monstruos (M) bajo la niebla.
- **NPCs:** merchant (mazmorras pares; 3 consumibles + 6 items + 1 skill), necromancer (siempre; consejo o regalo al azar), chest (pares; abrir con key o romper), viking (cada 3; paga por +3% crítico), monk (cada 5; paga por restaurar skills), zombie (al inicio del área; anuncia el próximo jefe). Precio viking/monk = 100 × min(nivel, 5).
- **Jefe:** al tomar el portal cuando `nivelMazmorra % bossInterval === 0` (bossInterval = 6) se genera la sala fija del jefe del área actual y sube el área.
- **Retirada:** el jugador puede abandonar la partida (confirmación) y vuelve al menú.

Los bugs evidentes del código actual se corrigen solo si son triviales y se anotan (ej.: precios de skills como string; la subida de nivel usa `===` y se pierde si la exp salta el umbral → usar `>=`).

Las cargas de skills se mantienen entre mazmorras; solo se restauran al subir de nivel o con el monk. No hay audio (el juego actual tampoco tiene).

## 6. Diseño

### 6.1 Arquitectura (capas)

```
src/
  core/        # TS puro: estado, reglas, generación, RNG. Sin Phaser ni DOM.
  data/        # JSON de gamedata (copiados) + tipos
  game/        # Phaser: escenas, render del mapa, entidades, efectos, cámara
  ui/          # HTML/CSS overlay: HUD, D-pad, skills, paneles, diálogos
  bridge/      # bus de eventos tipado entre core ↔ game ↔ ui
  main.ts
assets/        # spritesheets generados + tiles + UI PNG + fuente
tools/         # script de conversión GIF → spritesheet
```

- **core** expone un `GameState` y acciones puras-ish (`move(dir)`, `confirmAttack()`, `useSkill(id)`, `useItem(i)`, `interact()`, …). Cada acción devuelve/emite eventos de dominio (`PlayerMoved`, `MonsterSelected`, `DamageDealt{amount, critical}`, `MonsterDied`, `PlayerLeveledUp`, `ItemPicked`, `Toast{text}`, `GameOver`…). RNG inyectable para tests.
- **game** escucha eventos y anima; nunca cambia el estado directamente.
- **ui** escucha eventos/estado para pintar y llama acciones del core.
- Un único flujo: input (D-pad/UI/teclado) → acción core → eventos → render + UI.

### 6.2 Pantallas

1. **Menú principal:** fondo/arte actual del intro (calavera, título, fuego, manos) con **New Game** (y **Load** cuando se implemente §6.8).
2. **Selección de clase:** las 4 clases actuales (paladin, wizard, priest, archer) con retrato, stats iniciales y pasiva; Start Game / Back.
3. **Juego:** mapa a pantalla completa + overlay.
4. **Game Over:** resumen (mazmorra alcanzada, nivel, oro, score) y botón para volver al menú. Sin envío de score.

### 6.3 Layout del juego (portrait, 100% viewport)

```
┌──────────────────────────────┐
│ ♥ ███████░░ 62/75  Lv2  ⛁ 340│  barra superior translúcida, fina
│ D3                      [≡]  │  nivel de mazmorra · menú (bag/stats/salir)
│                              │
│        (mapa Phaser,         │
│     cámara centrada en el    │
│     héroe, ocupa todo)       │
│                              │
│   ┌ toast: Goblin -12 ┐      │  toasts efímeros (reemplazan el log)
│                              │
│ [s1][s2][s3]          ▲      │  skills (zona pulgar izquierdo)
│ [s4][s5][s6]       ◀ ⚔ ▶     │  D-pad (zona pulgar derecho)
│                       ▼      │  botón central: atacar / hablar
└──────────────────────────────┘
```

- La UI respeta `safe-area-inset-*` (notch / barra de gestos).
- Tamaño del tile: escala entera elegida para mostrar ~7–9 columnas en el ancho del dispositivo.
- Ficha de objetivo: al seleccionar un monstruo/NPC aparece una tarjeta compacta arriba (retrato, nombre, nivel, barra de vida), reemplazando el retrato derecho actual.
- Estilo: marcos y botones con los PNG actuales (`assets/ui`) + OpenSansPX; fondos translúcidos oscuros; nada permanente salvo barra superior, skills y D-pad.

### 6.4 Controles

- **Movimiento: solo D-pad** (y WASD/flechas en desktop). No hay movimiento por toque en el mapa ni swipe.
- **Ataque con confirmación:**
  - Dirección del D-pad hacia un monstruo adyacente → **lo selecciona** (contorno rojo + ficha). No ataca.
  - Repetir la misma dirección **o** tocar el botón central ⚔ → **ataca**.
  - Otra dirección → deselecciona y se mueve (si la celda está libre).
- **NPCs:** dirección hacia un NPC → lo selecciona; botón central (icono de hablar) o repetir dirección → abre su diálogo.
- **Skills ofensivas:** solo habilitadas con un monstruo seleccionado; un toque la usa sobre él (el gesto de selección previo ya actúa de confirmación).
- **Toque en el mapa:** no mueve ni ataca. (Opcional MVP: toque largo sobre una entidad visible muestra su ficha informativa.)
- **Movimiento animado:** ver §6.5. Las entradas durante la animación quedan en cola (máx. 1).
- Mantener presionada una dirección del D-pad NO repite movimiento en este MVP (evita pasos accidentales).

### 6.5 Feedback

- **Transición de movimiento (pedido explícito del usuario):** al moverse, el héroe se desplaza con un translate de 1 tile hacia la celda destino, con easing suave (ease-out), de **200 ms como máximo** (punto de partida: ~150 ms). La cámara lo sigue en la misma duración, sin saltos, para que el movimiento se sienta fluido. Si el jugador presiona otra dirección durante la animación, esa entrada queda en cola (máx. 1) y se ejecuta al terminar, para no perder pulsaciones ni sentir el control trabado. Al chocar con un muro, un pequeño "rebote" de unos pocos píxeles indica que no se puede pasar.
- Número de daño flotante sobre el objetivo (rojo; "CRIT" más grande en crítico), también sobre el héroe al recibir contraataque.
- Crítico: sacudida de cámara corta + `navigator.vibrate` (si existe).
- Golpe: flash blanco del sprite golpeado.
- Muerte: animación `_death` del monstruo y desvanecido; drops caen en la celda.
- Subir de nivel: destello y toast.
- Toasts: máx. 2–3 visibles, se apilan y desaparecen (~2 s).

### 6.6 Paneles (simples y funcionales)

- **Bag:** bottom sheet con la grilla de 10 slots; tocar item → detalle (nombre, descripción) con **Usar** (pociones) / **Descartar**. Cierra con tap fuera o botón.
- **Stats:** bottom sheet con clase, nivel, exp, ataque/vida/crítico (base + bonus), pasiva y lista de skills con su descripción.
- **Merchant:** bottom sheet con items y skill a la venta, precio y oro actual.
- **Diálogos de NPC:** caja inferior estilo `bottomDialog` actual con las opciones de cada NPC.
- **Menú (≡):** Bag, Stats, Mapa completo (minimapa de lo descubierto), Save (§6.8), Abandonar (con confirmación).
- Con un panel abierto el juego no acepta input de movimiento.

### 6.7 Assets

- Reusar todo lo actual: tiles por tema, decoraciones, portal, niebla, items, retratos, iconos de skills, UI PNG, fuente.
- Script `tools/` convierte cada GIF en spritesheet + JSON de frames y duraciones (una vez; resultado versionado).
- Recomendaciones visuales (no bloqueantes para el MVP, a decidir por el usuario): el retrato del Paladín parece una foto y desentona con el pixel art; existen `paladin.png`/`wizard.png` alternativos que podrían usarse.

### 6.8 Guardado por código / QR (última iteración del MVP)

Se construye al final, después del ciclo de juego completo. Igual desde el inicio el estado de `core` debe ser serializable y la generación de mazmorras determinista a partir de una semilla.

- **Punto de guardado = inicio de la mazmorra actual.** Al cargar, la mazmorra se regenera idéntica a partir de su semilla (mismo mapa, monstruos, NPCs, items, tema). Lo hecho dentro de esa mazmorra (monstruos muertos, niebla, items recogidos, NPCs usados) no se guarda. La vida y las cargas de skills se restauran tal como estaban al entrar a la mazmorra (snapshot al entrar).
- **Contenido:** versión del formato, clase, nivel, exp, daño acumulado, oro, score, crítico extra comprado, inventario (ids de items), skills aprendidas y sus cargas, área, número de mazmorra, semilla de la mazmorra actual (y si es sala de jefe).
- **Codificación:** JSON compacto → compresión deflate nativa del navegador (`CompressionStream`) → base64url + checksum (p. ej. CRC32). Objetivo: ~200–300 caracteres. Un código inválido, corrupto o de una versión incompatible se rechaza con un mensaje claro y no rompe nada.
- **Sin JWT ni firma:** sin servidor, una clave de firma viviría en el cliente y no evitaría trampas. Se asume que el código es editable por quien quiera, y es aceptable.
- **Save (menú ≡):** muestra un QR que codifica `<origen>/#save=<código>` y el código en texto con botón **Copy**.
- **Load:** el menú principal suma **Load** (pegar código). Abrir una URL con `#save=` carga la partida directamente. Después de cargar se limpia el hash de la URL.
- **Determinismo:** toda la aleatoriedad de la generación usa un PRNG con semilla. Si `dungeon-generator` usa `Math.random` sin semilla, se reemplaza temporalmente durante la generación o se porta el generador a `core` (decisión del constructor). Un test verifica que la misma semilla produce la misma mazmorra.
- **Dependencia:** una librería pequeña para generar el QR (a elección del constructor).

## 7. Decisiones del usuario

- Enfoque A.
- Fuera de scope: High Scores, Library, Credits. PWA opcional para después.
- Portrait, mapa 100% del viewport, UI fija superpuesta y minimalista.
- Movimiento solo con D-pad; sin eventos touch para movilidad.
- Ataque siempre en dos pasos: seleccionar y confirmar.
- Feedback según propuesta (§6.5).
- Transición de movimiento: translate suave hacia la celda destino, ≤200 ms.
- Tras derrotar al último jefe (boss_7, área 7) se muestra una **pantalla de victoria** y termina la partida (variante de la pantalla de Game Over; `core` tiene estado "ganado"). El zombie del área 7 anuncia al jefe final.
- Despliegue: fuera del alcance del plan por ahora; el sitio en vivo no se toca.
- Guardado: opción **Save** con QR + código y **Load**, como última iteración del MVP. El punto de guardado es el inicio de la mazmorra actual (§6.8).
- Bag y stats simples y funcionales.

## 8. Decisiones tomadas por el diseñador (revisables)

- Phaser 4.3 + Vite + TypeScript.
- Reescritura en el mismo repo, en una rama nueva; el código Vue sale del árbol (queda en el historial de git).
- El log de texto se reemplaza por toasts efímeros.
- Botón central del D-pad = atacar/hablar con el objetivo seleccionado.
- Skills ofensivas se usan con un toque sobre el monstruo ya seleccionado.
- Pantalla de Game Over local, sin envío de score.
- Textos del juego en inglés.

## 9. Lo que queda al constructor

- Estructura interna de escenas Phaser y del bus de eventos.
- Herramienta concreta para convertir GIF → spritesheet.
- Escala exacta del tile y tiempos de animación.
- Framework de tests para `core` (p. ej. Vitest) y su cobertura: reglas de combate, nivelado, skills, inventario, generación y NPCs.
- Dejar el build de Vite compatible con Firebase Hosting (`firebase.json` → `dist`), sin desplegar.

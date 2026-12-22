# Niebla de estrellas con partículas

**Intención:** que lo no explorado sea un cielo estrellado vivo y sin patrón repetido, con impacto mínimo en el rendimiento (móvil primero).

## Objetivos
- Fondo negro con estrellas pequeñas en pixel art: mayoría blancas o azuladas, alguna roja o violeta, pocas grandes en cruz. Cada una titila a su ritmo.
- 3D: estrellas a media altura entre el suelo y el techo de las paredes, solo sobre casillas con niebla (cambio pedido tras ver la primera versión, que las ponía bajo el suelo). Tope: ~300, una sola llamada de dibujo.
- 2D: mismo aspecto, sin parallax, solo alrededor de la cámara. Tope: ~80. Debe funcionar también con el renderer Canvas.
- Se eliminan el plano de niebla 3D y el TileSprite 2D de 40 casillas de margen.
- Medir FPS antes y después en ambas vistas.

## Fuera de alcance
Reglas de descubrimiento, letras de pista, NPC que disipa la niebla, minimapa. Sin dependencias nuevas.

## Enfoques
1. **Partículas de Phaser (elegido):** `World3D.addParticles` (animado en GPU) y `add.particles` en 2D.
2. Shader propio: no funciona en 2D sin WebGL y es más código que mantener.
3. Mejorar la imagen animada: se sigue repitiendo y no son partículas.

## A criterio de quien implementa
Tamaños, colores, vida y profundidad exactos; cómo se generan las texturas; qué hacer con `Fog.gif` si queda sin uso.

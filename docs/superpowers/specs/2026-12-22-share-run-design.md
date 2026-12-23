# Compartir la partida por WhatsApp

## Objetivo
Botón **Share** en la pantalla final (muerte y victoria) para mandar el resumen de la partida por WhatsApp. Se supone que es para mostrar o comparar partidas.

## Alcance
- El botón abre `https://wa.me/?text=<mensaje codificado>` en otra pestaña; el jugador elige el chat.
- Sin imagen, sin cambios en el resumen que se ve en pantalla.
- Retreat no muestra pantalla final, así que no tiene Share.
- "Gold" es el oro al terminar, no el acumulado. El formato de guardado no cambia.

## Mensaje (en inglés, como el juego)
```
⚔️ Crazy Dungeons - You died        (o "Victory!")
Class: Paladin
Level: 4 (EXP 3/17)
Dungeon: 6
Gold: 320
Score: 1540
Skills: Divine healing (1), Fury Attack (0)
Inventory: Potion x2, Dagger, Key
Jugá ahora en https://crazydungeons.andreshaehnel.com.ar
```
- El número de cada skill son los usos que le quedan.
- Los items repetidos se agrupan (`x2`); inventario vacío: `Inventory: empty`.

## Opciones consideradas
1. **Texto por link de WhatsApp (elegida):** simple, funciona en móvil y desktop.
2. **Tarjeta en imagen con Web Share:** más vistosa, pero no va directo a WhatsApp, falla en parte de desktop y es mucho más trabajo.

# Mapa 3D con World3D: diseño

**Por qué:** darle al mapa el aspecto de maqueta 3D del Voxel Mod de Gen1Recomp sin arte nuevo ni otra librería.
El prototipo (`729d6da`, `?3d`) mostró que funciona; esto lo vuelve definitivo.

## Enfoques

| | A favor | En contra |
|---|---|---|
| **World3D de Phaser 4.3 (elegido por Andres)** | 3D real; usa los sprites y tiles actuales | Necesita WebGL; rendimiento móvil sin medir |
| 2.5D simulado en 2D | Barato, corre en todos lados | Cámara fija, se parece menos |
| Vóxel por píxel | Personajes con volumen | Mucho más trabajo |

## Qué se ve

- La vista 3D es la predeterminada, con cámara fija a 50° y unos 8 tiles de ancho, como hoy.
- Lo no explorado muestra el fondo de niebla animado actual, no negro.
- Los golpes parpadean en blanco, los objetos que caen "saltan" y las esquinas de las paredes conservan sus puntos.
- Los adornos diagonales no se dibujan: simulaban la altura que ahora es real.

## Reglas

- Si no hay WebGL, se usa sola la vista 2D. `?2d` la fuerza, para comparar o ante un problema. `?3d` desaparece.
- Solo cambia `src/game`. Reglas, guardados, controles y menús no se tocan.
- Las animaciones que bloquean la entrada son las mismas y duran lo mismo que en 2D.
- La escena se divide en mapa, personajes y efectos, como la 2D. Los cálculos sin Phaser (cámara, altura de pared, variantes de techo) van aparte y con tests.

## Rendimiento

- Objetivo: 60 fps, y nunca menos de 30, en el teléfono de Andres.
- **Se mide primero**, con el prototipo. Si no llega: sombras a 512 px, después sin sombras, después menor resolución interna. Si aun así no llega a 30, se frena y se vuelve a decidir.
- **Resultado:** Andres lo probó en su teléfono y los números dan bien con la calidad completa (sombras a 1024 px). No quedaron anotados el modelo ni los fps.

## Fuera de alcance

Cámara que gira o en primera persona, personajes con volumen, ciclo de día y noche, selector 2D/3D en el menú.

## Verificación

Tests y build; capturas de los cuatro temas, combate, muerte, objeto caído, cambio de mazmorra y vista sin WebGL.

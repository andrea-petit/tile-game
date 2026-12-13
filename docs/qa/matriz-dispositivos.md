# Matriz de dispositivos

| Plataforma | Navegador | Qué validar |
|---|---|---|
| Windows/macOS | Chrome, Edge, Firefox, Safari | Juego completo, teclado/ratón, 60 fps objetivo |
| Android | Chrome | Táctil, joystick, pausa, rendimiento |
| iOS/iPadOS | Safari | Táctil, WebGL, audio tras gesto, safe areas |
| Gama baja | Chrome con `perf-low` forzado | 30 fps estables, sin bloom, sombras off |
| Accesibilidad | Chrome + teclado | Foco, skip link, reduced motion, contraste |
| Red lenta | DevTools throttling | Primera partida en ≤ 5 s |

## Cómo forzar gama baja

Añade la clase `perf-low` a `<body>` antes de cargar el juego o simula `deviceMemory`/`hardwareConcurrency` bajos en DevTools. Verifica que:

- No se crea `EffectComposer`.
- Las sombras están desactivadas.
- El pixel ratio no supera 1.
- El juego sigue siendo jugable.

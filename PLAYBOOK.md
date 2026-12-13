# PLAYBOOK TÉCNICO — TRIADA // TANK PROTOCOL

> Documento vivo de ingeniería. Define cómo está construido el juego, qué reglas debe respetar cualquier cambio y qué arquitectura de archivos —incluido `dist/`— debe mantener el proyecto.

| Campo | Valor |
|---|---|
| Versión | 1.0 |
| Fecha | 2026-12-13 |
| Proyecto | TRIADA // TANK PROTOCOL (`neon-tank-arena`) |
| Ámbito | Código, contenido, rendimiento, accesibilidad, QA y despliegue |
| Audiencia | Desarrollo, diseño de niveles, QA y mantenimiento |
| Estado | Vigente |

---

## Índice

0. [Cómo usar este playbook](#0-cómo-usar-este-playbook)
1. [Visión, pilares y restricciones](#1-visión-pilares-y-restricciones)
2. [Estructura del juego](#2-estructura-del-juego)
3. [Buenas prácticas de desarrollo](#3-buenas-prácticas-de-desarrollo)
4. [Arquitectura de archivos y `dist/`](#4-arquitectura-de-archivos-y-dist)
5. [Operación: checklists y releases](#5-operación-checklists-y-releases)
6. [Anexos](#6-anexos)

---

## 0. Cómo usar este playbook

- **Antes de tocar código**: lee las secciones 1, 2 y 3.
- **Antes de abrir un PR**: pasa la checklist de [5.1](#51-checklist-pre-commit).
- **Antes de publicar**: pasa la checklist de [5.2](#52-checklist-pre-release).
- **Si cambias arquitectura, dependencias o balance**: añade un ADR en `docs/adr/` y actualiza este documento en el mismo PR.
- **Si el playbook y el código discrepan**: la verdad operativa es el código; la discrepancia es deuda documental y se corrige en el PR que la detecte.

Regla de convivencia: este documento no sustituye a los comentarios de cabecera de `levels.js`, `enemies.js`, `upgrades.js` y `powerups.js`; los complementa con las reglas de ingeniería. El diseño narrativo y de campaña vive en [`PLAYBOOK_NIVELES.md`](PLAYBOOK_NIVELES.md); cuando ese documento proponga cambios no implementados, la verdad sobre el comportamiento actual sigue siendo el código.

### Madurez actual frente al objetivo

| Área | Estado actual (v1.1.0) | Pendiente |
|---|---|---|
| Build | `npm run build` con Vite genera `dist/` reproducible | — |
| Dependencias | Three.js `0.162.0` local + `package-lock.json` | — |
| Tests | Vitest unitario + smoke E2E con Playwright | Ampliar cobertura de simulación y navegación |
| Lint/formato | ESLint + `.editorconfig` | Prettier opcional |
| CSS | `src/styles.css` monolítico | Tokens + parciales por dominio |
| Módulos | `src/` con `content/`, `presentation/` y `simulation/scoring` | Dividir `core`, `world` y `simulation` |
| `dist/` | Generado, verificado y no versionado | — |
| CI/CD | GitHub Actions: lint, tests, build, verify y E2E | Preview automática por PR y release por tag |

---

## 1. Visión, pilares y restricciones

### 1.1 Qué es TRIADA

Arena táctica 3D para navegador. El jugador pilota un tanque-nave triangular a través de una campaña de cinco sectores; cada sector cambia mapa, tiempo, dotación enemiga, dificultad y paleta. Entre sectores elige una mejora permanente entre dos sorteadas. La puntuación se conserva durante la campaña y se registra en un ranking local.

El proyecto es **100 % estático**: no hay backend, cuentas ni telemetría. Vite genera `dist/`; Three.js va incluido en el bundle y solo las fuentes de Google llegan desde Internet.

### 1.2 Pilares que no se negocian

1. **Legibilidad táctica**: el jugador debe entender de un vistazo dónde está, qué le dispara y qué puede recoger.
2. **Campaña con progresión**: cinco sectores, dificultad creciente y mejoras que cambian la partida.
3. **Rendimiento primero**: 60 fps objetivo en escritorio, jugable en móvil y en equipos de gama baja.
4. **Cero fricción**: se juega con teclado, ratón o táctil; sin registro externo ni descargas.
5. **Privacidad por diseño**: nickname, récords y progreso viven solo en `localStorage`.
6. **Degradación elegante**: sin WebGL hay diagnóstico; sin `localStorage` se puede jugar; sin sonido no se bloquea nada.

### 1.3 Restricciones técnicas

| Restricción | Motivo | Consecuencia práctica |
|---|---|---|
| Sitio estático, sin backend | Despliegue simple en Vercel, privacidad | Nada de API, sesiones ni datos remotos |
| Three.js `0.162.0` fijado | Mantiene el fallback WebGL 1 | No actualizar sin ADR + matriz de dispositivos |
| Módulos ES + Vite | Build reproducible y assets hasheados | Imports relativos; Three.js local |
| `localStorage` como única persistencia | Sin cuentas ni servidor | Validar, versionar y tolerar bloqueo |
| Controles teclado + ratón + táctil | Alcance móvil y accesibilidad | Toda acción debe tener equivalente no-pointer |
| Pausa automática al ocultar la pestaña | Evita muertes injustas | `visibilitychange` + `blur` |
| Fallback WebGL siempre presente | Evita pantalla muerta | `world.js` detecta y muestra diagnóstico |

---

## 2. Estructura del juego

### 2.1 Bucle principal y máquina de estados

El bucle se registra con `renderer.setAnimationLoop(...)` en `src/main.js` y usa `Timer` de `three/addons/misc/Timer.js`.

```
menu ──startGame()──▶ intro ──1,7 s──▶ playing
 ▲                                      │
 │                                      ├─ P / Esc / pestaña oculta ──▶ paused ──▶ playing
 │                                      ├─ victoria no final ──────────▶ intermission ──▶ intro
 │                                      └─ victoria final / derrota / tiempo ──▶ results
 │                                                                                  │
 └──────────────────────── showMenu() ◀─────────────────────────────────────────────┘
                                                       retry ──▶ intro (conserva mejoras)
```

| Estado | Quién lo activa | Simulación | UI visible |
|---|---|---|---|
| `menu` | `showMenu()` | `updateAmbient(..., true)` | Pantalla de inicio, selector de sector, ranking |
| `intro` | `loadLevel()` | `updateAmbient(..., false)` | HUD + banner de sector; 1,7 s |
| `playing` | fin de `intro` | `simulation.update()` | HUD, minimapa, controles |
| `paused` | `togglePause(true)` | Ninguna; el frame queda congelado | Modal de pausa |
| `intermission` | victoria no final | Ninguna | Pantalla de sector despejado + mejoras |
| `results` | derrota, tiempo o victoria final | `updateAmbient(..., false)` | Resultados, ranking, récords |

Detalles que deben conservarse:

- `Simulation.finish(reason)` tiene guarda `if (!this.active) return;` para que una misma partida no termine dos veces.
- En pausa el bucle hace `return` **antes** de renderizar: la escena queda con el último frame y no se gasta GPU.
- El cronómetro avanza con `realDt` (tiempo real acotado a 0,25 s), no con el `dt` físico acotado a 0,05 s. Así el temporizador no se ralentiza en equipos lentos.
- `handleFinish()` acumula la partida en `campaign` y decide si abre intermedio o resultados.
- `retry` llama a `startGame(..., { keepUpgrades: true })`; empezar una campaña nueva limpia las mejoras.

### 2.2 Mapa de módulos (estado actual)

| Módulo | Responsabilidad | Depende de | Exporta (resumen) |
|---|---|---|---|
| `index.html` | Marcado, HUD, menús, diagnóstico WebGL | `src/main.js`, `src/styles.css` | — |
| `src/styles.css` | Diseño responsive, estados, accesibilidad visual | — | — |
| `src/main.js` | Entrada, cámara, estados, bucle, wiring de campaña | `core`, `content/levels`, `content/upgrades`, `world`, `simulation`, `presentation/interface`, `presentation/audio` | — (entry point) |
| `src/core.js` | Config, detección de dispositivo, referencias DOM y re-exports de storage | `core/storage` | `$`, `$$`, `ui`, `safeGet/Set`, `loadScores`, `loadCampaign`, `formatTime` |
| `src/core/storage.js` | Persistencia validada, ranking, campaña y formato de tiempo | `content/levels` | `safeGet/Set`, `loadScores`, `saveScores`, `bestScore`, `loadCampaign`, `saveCampaign`, `formatTime` |
| `src/content/levels.js` | Campaña: mapas, duración, pools, dificultad, temas, jefe | — | `LEVELS`, `LEVEL_COUNT`, `MAX_ENEMIES`, `getLevel` |
| `src/content/upgrades.js` | Catálogo de mejoras, modificadores y sorteo | — | `UPGRADES`, `createModifiers`, `computeModifiers`, `rollUpgrades` |
| `src/world.js` | Renderer, escena, luces, mapas, colisiones, LOS, spawns y adaptador A* | `core`, `content/levels`, `world/pathfinding`, Three | `renderer`, `scene`, `camera`, `buildMap`, `findPath`, `pickEnemySpawns` |
| `src/world/pathfinding.js` | A* puro sobre rejilla, sin Three ni DOM | — | `createPathfinder` |
| `src/actors.js` | Fábricas de jugador, enemigo y proyectil | `world`, `presentation/effects`, Three | `createPlayer`, `createEnemy`, `createBullet` |
| `src/content/enemies.js` | Arquetipos hostiles y sorteo de formación | — | `ENEMY_TYPES`, `pickEnemyProfiles`, `tuneProfile` |
| `src/content/powerups.js` | Catálogo y pesos de drops | — | `POWERUPS`, `POWERUP_LIST`, `randomPowerup` |
| `src/presentation/effects.js` | Mallas de tanque, partículas, ondas, pickups, materiales | `core`, Three | `createHoverTank`, `particles`, `spawnShockwave`, `createPickupMesh` |
| `src/simulation.js` | Combate, IA, drops, daño, puntuación, fin de sector | `core`, `content/*`, `world`, `actors`, `presentation/effects`, `presentation/interface`, `simulation/scoring` | `Simulation` |
| `src/simulation/scoring.js` | Fórmulas puras de puntuación | — | `comboAfterKill`, `killPoints`, `sectorBonus`, `accuracy` |
| `src/presentation/interface.js` | HUD, minimapa, feed, resultados, ranking | `core`, `content/levels`, `content/powerups`, `world`, `simulation/scoring` | `updateHUD`, `drawMinimap`, `recordRun`, `showEvent` |
| `src/presentation/audio.js` | Síntesis Web Audio, mute persistido | `core` | `SoundSystem` |
| `public/favicon.svg` | Icono | — | — |

### 2.3 Grafo de dependencias

```text
index.html
└── src/main.js
    ├── src/core.js ───────────────────▶ src/content/levels.js
    ├── src/content/levels.js
    ├── src/content/upgrades.js
    ├── src/world.js ──────────────────▶ src/core.js, src/content/levels.js
    ├── src/presentation/audio.js ─────▶ src/core.js
    ├── src/presentation/interface.js ─▶ src/core.js, src/content/levels.js,
    │                                     src/content/powerups.js, src/world.js,
    │                                     src/simulation/scoring.js
    └── src/simulation.js
        ├── src/core.js, src/content/levels.js
        ├── src/world.js
        ├── src/actors.js ─────────────▶ src/world.js, src/presentation/effects.js
        ├── src/content/enemies.js
        ├── src/content/upgrades.js
        ├── src/content/powerups.js
        ├── src/presentation/effects.js ─▶ src/core.js
        ├── src/presentation/interface.js
        └── src/simulation/scoring.js
```

Reglas:

1. **Sin ciclos**. Si aparece uno, se rompe extrayendo un módulo puro o invirtiendo la dependencia con callbacks/eventos.
2. **El contenido no depende de nada**: `src/content/levels.js`, `src/content/enemies.js`, `src/content/upgrades.js` y `src/content/powerups.js` no importan Three, DOM ni otros sistemas.
3. **La simulación no debería tocar el DOM**. Hoy hay dos excepciones conscientes: `showEvent()` para el feed y `ui.damageFlash` para el flash de daño. La arquitectura objetivo las convierte en eventos emitidos por la simulación.
4. **La presentación no decide reglas**. `src/presentation/interface.js` y `src/presentation/effects.js` pueden leer estado, pero no calcular daño, puntuación ni victoria.
5. **`src/main.js` es el único compositor**. No debe contener reglas de combate ni lógica de negocio.

### 2.4 Flujo de un frame

1. `Timer.update()` obtiene delta real.
2. `realDt = min(delta, 0,25)`; si está en pausa, se sale sin renderizar.
3. `dt = min(realDt, 0,05)` para física y animación.
4. En `playing`: se refresca la mira, `simulation.update(dt, time, input, realDt)`.
5. HUD a **12 Hz** (`1/12`) y minimapa a **15 Hz** (`1/15`); no se toca el DOM en cada frame.
6. Se actualizan balizas de spawn, polvo ambiental, cámara y calidad adaptativa.
7. `renderFrame()` usa `EffectComposer` + bloom si existe; si no, `renderer.render()`.

| Frecuencia | Sistema | Motivo |
|---|---|---|
| Cada frame | Física, cámara, partículas, render | Suavidad |
| 12 Hz | HUD (score, vida, timer, buffs, enemigos) | Evita layout thrashing |
| 15 Hz | Minimapa | Suficiente para lectura táctica |
| 0,12–0,17 s | LOS de enemigos | A* y raycast son caros |
| 0,7–1,15 s | Repath de enemigos | Equilibrio entre reactividad y CPU |
| 1,25 s | Muestreo de rendimiento | Ajuste estable de resolución |

### 2.5 Modelo de datos en runtime

#### Campaña (`src/main.js`)

```js
campaign = {
  levelIndex,   // sector actual (0..4)
  score,        // acumulado de sectores cerrados
  kills, shots, hits, time,
  enemyTotal,   // suma de hostiles de los sectores jugados
  upgrades: [], // ids de mejoras elegidas
}
```

#### Simulación (`Simulation`)

```js
{
  player, enemies: [], bullets: [], pickups: [],
  active, elapsed, duration, level, modifiers,
  score, kills, shots, hits, combo, comboTimer, shake,
  pickupMin, pickupMax, pickupTimer,
  ragePerKill, maxRage, lastCountdownSecond
}
```

#### Jugador

```js
{
  group, body, heading, velocity, radius,
  health, maxHealth, alive,
  fireCooldown, invulnerable, flash, recoil,
  shieldHealth, upgradeShield, regen,
  buffs: { rapid, power, triple, shield, speed }
}
```

#### Enemigo

```js
{
  group, body, bar, profile, index,
  health, maxHealth, alive, radius, speed,
  heading, fireCooldown, burstLeft, burstTimer,
  los, losTimer, path, pathIndex, pathTimer, strafe
}
```

#### Proyectil y pickup

```js
bullet = { owner: "player" | "enemy", mesh, velocity, life, damage }
pickup = { config, visual, phase, life }
```

### 2.6 Sistemas

#### Mundo, colisiones y pathfinding

- Rejilla fija de **37 × 27 tiles**, `TILE = 2`, mundo de **74 × 54 unidades**.
- Muros declarados como `[col, row, ancho, alto]` en `levels.js`; el suelo, los muros y las tapas se dibujan con `InstancedMesh` reutilizados entre sectores.
- Colisión circular contra tiles sólidos (`circleHitsWall`, `moveCircle`); línea de visión por rejilla (`hasLineOfSight`); pathfinding A* (`findPath`).
- Spawns aleatorios en tiles libres, con separación y holgura configurables por sector (`spawn.separation`, `spawn.clearance`).
- Balizas de spawn con fundido de **1,4 s** (`SPAWN_PAD_FADE`).
- Todos los mapas deben dejar al menos dos tiles libres en cada pasillo para que la nave (radio 0,7) gire sin engancharse.

#### Actores y combate

- Jugador: 100 de integridad base (+ mejoras), radio 0,7, disparo cada **0,21 s** (0,115 s con Cadencia), proyectil a **24 u/s**, daño **20** (40 con Sobrecarga), triple disparo a ±0,17 rad.
- Escudo: absorbe hasta 60 por drop o por Generador de escudo; el daño restante pasa a integridad. Tras un impacto hay 0,34 s de invulnerabilidad (0,2 s si lo absorbe el escudo).
- Enemigos: ocho arquetipos (`interceptor`, `striker`, `twin`, `cannon`, `sniper`, `shotgun`, `drone`, `juggernaut`) con vida, velocidad, radio, daño, velocidad de proyectil, recarga, ráfaga, dispersión, visión, alcance, distancia preferida, strafe y peso propios.
- Dificultad por sector: multiplicadores de `health`, `damage`, `speed`, `cooldown`, `spread`, `lead`, `rage` y `maxRage`.
- Jefe: el sector 05 reserva al **Titán** para un segundo acto tras dos oleadas de básicos. Usa el arquetipo `juggernaut` como base (×7 vida, ×1,4 escala, ×1,5 daño, ×0,9 velocidad), tres fases por umbral de vida y un reloj propio de 120 s. El duelo es exclusivo: no genera refuerzos.
- Enfurecimiento: cada baja incrementa velocidad (+55 % del multiplicador), cadencia (×`1 - rage·0,4`), precisión (menos dispersión) y daño (+50 % del multiplicador), con techo `maxRage`.

#### IA

- Si hay LOS y el jugador está dentro de visión: steering radial hacia la distancia preferida + strafe lateral; el signo del strafe se invierte al colisionar.
- Sin LOS: A* hacia el jugador, recalculado cada 0,7–1,15 s.
- Separación entre hostiles para evitar amontonamiento.
- Disparo en ráfagas (`burst`, `burstGap`), con predicción de movimiento proporcional al tiempo de vuelo y a `difficulty.lead`.
- Los enemigos muertos permanecen en el array con `alive = false`; nunca se asume que el índice equivale a vivo.

#### Drops de poder

- Seis tipos: Reparación (+35), Cadencia, Sobrecarga, Triple disparo, Escudo, Turbo.
- Máximo **3** pickups simultáneos; vida de **22 s**; 22 % de probabilidad de drop al destruir un enemigo.
- El temporizador de aparición se acorta en sectores avanzados (`pickup.min`/`pickup.max`).
- El radio de recogida se multiplica con Colector magnético (hasta ×3).
- Los buffs temporales viven en `player.buffs` y se muestran en HUD y minimapa.

#### Mejoras de campaña

- Nueve mejoras; se eligen de dos en dos entre sectores; se acumulan si se repiten.
- `rollUpgrades()` prioriza las no instaladas antes de permitir stacks.
- Techos de seguridad en `computeModifiers()`: `fireRate ≥ 0,5`, `speed ≤ 1,7`, `bulletSpeed ≤ 2,2`, `pickupRadius ≤ 3`, `armor ≥ 0,5`.
- Toda mejora nueva debe declarar `apply(mods)` y pasar por esos techos.

#### Progresión y puntuación

- Campaña de cinco sectores: 120, 150, 180, 210 s y, en el Núcleo, 150 s de oleada + 120 s de jefe; 4, 6, 8, 10 y 8 hostiles básicos + Titán.
- Despejar un sector recupera toda la integridad y desbloquea el siguiente. En el Núcleo, el jefe aparece tras la última baja y se combate sin acompañantes.
- Empezar en un sector desbloqueado reinicia score y mejoras de esa partida.
- Ranking local: se guardan hasta **50** partidas y se muestran las **5** mejores; orden por score descendente, tiempo ascendente y fecha ascendente.
- La precisión mostrada es `hits / shots`, acotada a 100 %.

#### Presentación, audio y persistencia

- HUD: score, récord, combo, integridad, escudo, hostiles, timer, buffs, feed de eventos, minimapa.
- Audio sintetizado con Web Audio; se inicializa tras un gesto del usuario y el mute se persiste.
- Persistencia tolerante a fallos: `safeGet`/`safeSet` con `try/catch`; si el navegador bloquea `localStorage`, la partida continúa sin récords.

### 2.7 Fórmulas de referencia

```text
Impacto:            +10 puntos
Baja:               +100 × combo
Combo:              si comboTimer > 0 → min(combo + 1, 5); si no → 1
Ventana de combo:   8 s
Bonus de sector:    ceil(segundos restantes) × 5 + round(integridad) × 2
Precisión:          min(100, round(hits / shots × 100)) %
Rage:               min(kills × ragePerKill, maxRage)
Daño recibido:      amount × armor (armor = 1 por defecto; Placas reactivas ×0,85)
```

### 2.8 Rendimiento y calidad adaptativa

Mecanismos ya presentes que deben mantenerse:

| Mecanismo | Implementación |
|---|---|
| Detección de gama | `deviceMemory`, `hardwareConcurrency`, `pointer: coarse`, UA |
| Clases de rendimiento | `perf-low`, `perf-mobile` en `<body>` |
| Techo de píxeles | 1,0 en gama baja; 1,25 táctil; 1,5 escritorio |
| Resolución adaptativa | Muestreo de 1,25 s; baja 0,15 si < 45 fps; sube 0,1 si > 58 fps |
| Bloom | Solo WebGL 2 y no gama baja; a media resolución |
| Sombras | Desactivadas con puntero grueso; 1024/2048 según gama |
| Partículas | 260 en gama baja; 520 en el resto |
| Geometría | `InstancedMesh` para suelo, muros y tapas |
| Asignaciones | Vectores reutilizables a nivel de módulo en `simulation.js` |

Presupuesto inicial (medir y ajustar; no son cifras medidas):

| Métrica | Objetivo escritorio | Objetivo móvil/gama baja |
|---|---|---|
| Frame time CPU | ≤ 8 ms | ≤ 16 ms |
| Draw calls | ≤ 120 | ≤ 80 |
| Triángulos | ≤ 250 k | ≤ 150 k |
| Geometrías vivas | ≤ 250 | ≤ 180 |
| Texturas | ≤ 20 | ≤ 12 |
| Heap JS tras 5 min | ≤ 120 MB | ≤ 80 MB |
| Partículas | ≤ 520 | ≤ 260 |
| Transferencia inicial | ≤ 300 KB gzip (si se bundlea) | ≤ 300 KB gzip |
| Primera partida | ≤ 3 s en 4G | ≤ 5 s en 4G |

### 2.9 Entrada, accesibilidad y fallback

| Acción | Teclado/ratón | Táctil |
|---|---|---|
| Mover | `WASD` | Joystick izquierdo |
| Apuntar | Ratón, flechas, `Q`/`E` | Asistencia al disparo |
| Disparar | Clic izquierdo o `J` | Botón **Fuego** |
| Disparo asistido | `Espacio` | Botón **Fuego** |
| Pausa | `P` o `Esc` | Botón de pausa |

Accesibilidad que debe preservarse:

- `prefers-reduced-motion`: sin shake, sin flash de daño y sin rotación de polvo.
- Foco visible, `skip-link`, `dialog` nativo, foco programático al mostrar resultados y al abrir mejoras.
- `aria-live` en feed de eventos y mensajes; `role="timer"` en el cronómetro.
- Controles táctiles con `setPointerCapture` y áreas de toque suficientes.
- No depender solo del color: los hostiles tienen pips y contador además de color.
- La partida se pausa al ocultar la pestaña y se resetea la entrada al perder foco.

Fallback WebGL:

- `world.js` prueba WebGL 2 y luego WebGL 1; si falla, muestra `#webgl-fallback` con diagnóstico y botón de reintento.
- El error original nunca debe quedar oculto por el propio fallback.
- El diagnóstico debe seguir funcionando sin cargar Three.js si el import falla.

---

## 3. Buenas prácticas de desarrollo

### 3.1 Principios rectores

1. **La simulación manda**: primero reglas correctas y testeables; después efectos.
2. **Datos fuera de la lógica**: balance, mapas, arquetipos y mejoras viven en módulos de contenido.
3. **Un solo dueño por estado**: el estado de partida vive en `Simulation`; el de campaña, en `src/main.js`; el de UI, en `presentation/interface.js`.
4. **Nada de trabajo por frame que pueda ir a 12–15 Hz**.
5. **Toda asignación en bucle es sospechosa**: reutiliza vectores, arrays y mallas.
6. **Todo lo que se crea se destruye**: geometrías, materiales, texturas y listeners.
7. **El frame nunca espera**: sin `await`, sin red, sin lecturas síncronas caras en el bucle.
8. **El usuario no es de fiar, el storage tampoco**: valida nickname y datos persistidos.
9. **La accesibilidad es parte del juego**, no un extra.
10. **Si no se puede medir, no se afirma**: rendimiento y balance se validan con datos.

### 3.2 Límites de módulos y dependencias

- Dirección permitida: `contenido ← simulación ← presentación ← entrada`.
- `content/*` no importa Three, DOM ni sistemas.
- `simulation/*` no importa `src/main.js` ni toca el DOM (objetivo; hoy hay dos excepciones documentadas).
- `presentation/*` no calcula reglas.
- `src/main.js` solo compone.
- Prohibido crear ciclos, aunque el bundler los tolere.
- Si dos módulos se necesitan mutuamente, extrae un tercero puro o usa eventos.

### 3.3 Simulación vs presentación

- La simulación produce **hechos**: impacto, baja, recogida, fin de sector.
- La presentación reacciona: partículas, sonido, texto, shake.
- No metas `document.querySelector` en `simulation.js`; emite un evento o llama a un callback inyectado.
- No metas reglas de daño en `effects.js`; solo dibuja.
- Los tests de reglas deben poder ejecutarse sin WebGL ni DOM.

### 3.4 Contenido y balance data-driven

- Añadir un sector: editar solo `levels.js` (código, nombre, duración, enemigos, pool, spawn, pickup, dificultad, muros, tema, jefe opcional).
- Añadir un enemigo: perfil en `enemies.js` + inclusión en los pools de los sectores; validar silueta, color y rol.
- Añadir una mejora: entrada en `upgrades.js` con `apply(mods)` y techo; actualizar UI, README y este playbook.
- Añadir un poder: entrada en `powerups.js` + efecto en `simulation.js` + icono/HUD + caducidad.
- Nada de números mágicos de balance dentro de `simulation.js`; si es tuning, va a contenido o a constantes nombradas.
- Cada cambio de balance debe indicar: valor anterior, valor nuevo, motivo y sector afectado.

Validación mínima de un mapa nuevo:

1. Todos los pasillos admiten el radio de la nave.
2. El spawn aleatorio encuentra sitio para jugador + hostiles.
3. No hay tiles sólidos en las balizas.
4. La cámara no queda tapada por muros altos.
5. El minimapa representa bien la rejilla.
6. Se juega con teclado y con táctil.

### 3.5 Memoria, GPU y ciclo de vida

- Reutiliza `InstancedMesh` con capacidad máxima (`MAX_ENEMIES`) al cambiar de sector.
- Llama a `dispose()` de geometrías, materiales y texturas al destruir tanques, pickups y ondas.
- No clones materiales por entidad si puedes compartirlos; si los clonas, destrúyelos.
- No crees `THREE.Vector3` dentro de bucles de simulación; usa los vectores de módulo.
- Elimina listeners al destruir una pantalla o un elemento interactivo.
- Evita `renderer.setPixelRatio` en cada frame; solo cuando cambie la calidad.
- No mantengas referencias a objetos muertos en arrays sin límite: los proyectiles y pickups se eliminan al caducar.
- Si añades texturas o modelos, define su presupuesto y su ruta de carga; hoy no hay assets externos.

### 3.6 Rendimiento: cómo medir y qué vigilar

Recipe:

1. Abre Chrome DevTools → Performance, graba 10 s del sector 05 en combate.
2. Revisa `renderer.info.render.calls`, `triangles`, `geometries` y `textures`.
3. Busca long tasks > 16 ms, GC y layout forzado.
4. Repite con `perf-low` forzado y pixel ratio 0,75.
5. Compara con la baseline del PR anterior; adjunta captura o tabla.
6. Si el frame medio supera el presupuesto, reduce primero partículas/bloom/sombras, no la lógica.

Reglas:

- El HUD y el minimapa no se actualizan por frame.
- El pathfinding no se ejecuta por frame para todos los enemigos.
- El raycast de la mira solo se refresca cuando hay puntero activo.
- El bloom es opcional; la escena debe verse bien sin él.
- En gama baja, la prioridad es jugabilidad estable, no fidelidad visual.

### 3.7 UI, accesibilidad y copy

- Usa `setText()` para texto que cambia; evita reescribir `textContent` si no cambió.
- Construye DOM con `createElement`/`createDocumentFragment`; nunca `innerHTML` con datos de usuario o storage.
- Mantén el foco: al abrir un modal, enfoca el primer control; al cerrar, devuélvelo al disparador.
- No anuncies cada cambio de score por lector de pantalla; usa `aria-live="polite"` solo para hitos.
- Todo control debe tener nombre accesible (`aria-label`, `<label>` o texto visible).
- Los estados no pueden depender solo del color; añade texto, icono o forma.
- Copy en español, claro y consistente: “integridad”, “hostiles”, “sector”, “mejora”, “poder”.
- Los errores deben explicar qué hacer, no solo qué falló.

### 3.8 Seguridad y privacidad

Modelo de amenaza actual: sitio estático, sin servidor, sin cuentas. Los riesgos reales son XSS, cadena de suministro de dependencias y clickjacking.

- **XSS**: todo dato de usuario/storage se inserta con `textContent` o atributos validados. El nickname se limpia de caracteres de control y se limita a 2–14 caracteres.
- **Storage**: valida tipo, rango y longitud al leer; descarta entradas corruptas; no ejecutes nunca contenido almacenado.
- **Dependencias**: Three.js va fijado y bundleado; `package-lock.json` y `npm ci` garantizan builds reproducibles. Revisa `npm audit` y actualiza con ADR y prueba visual.
- **CSP**: `script-src 'self'` sin `unsafe-inline` ni CDN; las fuentes de Google se limitan a `style-src`/`font-src`.
- **Clickjacking**: `frame-ancestors 'none'` o `X-Frame-Options: DENY`.
- **Privacidad**: no añadas analítica, píxeles ni telemetría sin ADR, aviso y consentimiento. El nickname y los récords son locales.
- **Secretos**: no hay secretos en el cliente. Si algún día hay backend, no metas claves en el bundle.

### 3.9 Persistencia y migraciones

Claves actuales:

| Clave | Contenido | Formato |
|---|---|---|
| `triada.scores.v1` | Hasta 50 partidas | JSON array |
| `triada.nickname` | Último nickname | String |
| `triada.sound` | `"on"` / `"off"` | String |
| `triada.campaign.v1` | `{ unlocked, bestSector }` | JSON objeto |

Reglas:

- Toda lectura va con `try/catch` y validación de tipos/rangos.
- Toda escritura va con `try/catch`; el juego debe seguir si falla.
- Para cambiar un esquema, crea `v2`, migra desde `v1` y conserva compatibilidad de lectura.
- No borres datos del usuario sin confirmación explícita.
- El ranking se recorta a 50 al guardar; no crece sin límite.
- Si añades un campo, hazlo opcional y con valor por defecto.

### 3.10 Estilo de código y documentación

- JavaScript moderno, módulos ES, exports nombrados.
- 2 espacios, punto y coma, comillas dobles, trailing commas (coherente con el código actual).
- `camelCase` para variables/funciones, `PascalCase` para clases, `UPPER_SNAKE_CASE` para constantes.
- Archivos JS en `camelCase` (`powerups.js`); carpetas en `kebab-case` (`content/`, `pathfinding/`).
- CSS en `kebab-case`; estados `is-*`; evitar estilos por ID.
- Comentarios en español, explicando **por qué**, no qué hace la línea.
- Cabecera de datos con el significado de cada campo (como en `enemies.js` y `levels.js`).
- JSDoc en funciones públicas y clases; typedefs para entidades si el equipo lo adopta.
- Funciones cortas y con retorno temprano; si una función supera ~50 líneas, evalúa dividirla por sistema.
- Sin `console.log` de depuración en producción; los errores reales van a `console.error` con contexto.
- Sin código muerto, sin TODOs sin issue y sin comentarios obsoletos.

### 3.11 Testing y QA

Hay tests unitarios con Vitest y un smoke E2E con Playwright. Cobertura actual:

| Nivel | Qué cubrir | Estado |
|---|---|---|
| Unitario | `formatTime`, storage, `computeModifiers`, `rollUpgrades`, `pickEnemyProfiles`, poderes, campaña y fórmulas de score | Implementado con Vitest |
| Integración | `Simulation.reset`, orden escudo/daño, guarda de `finish`, combo, drops | Pendiente |
| E2E | menú → validación de nickname → inicio → pausa; persistencia del nickname | Smoke implementado con Playwright |
| E2E ampliado | resultados, ranking, fallback WebGL, móvil | Pendiente |
| Manual | Matriz de dispositivos, accesibilidad, rendimiento | Checklist |

Nota arquitectónica: `src/world.js` y `src/core.js` ejecutan efectos al importarse (renderer, DOM). `src/simulation/scoring.js` ya es puro. Para testear reglas sin WebGL, quedan por extraer `pathfinding`, `storage` y parte de `simulation` a módulos sin efectos secundarios.

Buenas prácticas de test:

- Inyecta RNG o usa fixtures; no dependas de `Math.random()` para asserts.
- No testees detalles visuales frágiles; testea reglas y estados.
- Cada bug corregido debe dejar un test que lo reproduzca.
- Los tests deben correr en CI en cada PR.
- El E2E debe poder ejecutarse en headless con WebGL software o un mock controlado.

### 3.12 Git, revisión y releases

- Ramas: `feat/...`, `fix/...`, `perf/...`, `docs/...`, `refactor/...`.
- Commits convencionales: `feat:`, `fix:`, `perf:`, `refactor:`, `docs:`, `test:`, `build:`, `chore:`.
- PR pequeños, con contexto, captura o GIF si cambia la vista, y pasos de prueba.
- Prohibido mergear con tests rojos, conflictos o `dist/` versionado.
- `main` siempre desplegable; producción sale de un tag `vMAJOR.MINOR.PATCH`.
- `CHANGELOG.md` con formato Keep a Changelog.
- Revisión obligatoria de: dependencias, rendimiento, accesibilidad, persistencia y seguridad.

### 3.13 Definition of Done

Un cambio está terminado cuando:

- [ ] Funciona en Chrome/Edge, Firefox y Safari de escritorio.
- [ ] Funciona en al menos un móvil real o emulación táctil.
- [ ] Se puede jugar solo con teclado y solo con táctil.
- [ ] No hay errores nuevos en consola.
- [ ] No hay regresión de rendimiento > 10 % en el perfil bajo.
- [ ] HUD, minimapa y foco se comportan correctamente.
- [ ] `prefers-reduced-motion` sigue funcionando.
- [ ] Persistencia validada (incluido storage bloqueado).
- [ ] Tests añadidos/actualizados y verdes.
- [ ] README, balance y este playbook actualizados si aplica.
- [ ] Preview de Vercel verificado.
- [ ] `CHANGELOG.md` actualizado si es release.

---

## 4. Arquitectura de archivos y `dist/`

### 4.1 Estado actual (as-is, v1.1.0)

```text
neon-tank-arena/
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── vitest.config.js
├── playwright.config.js
├── eslint.config.js
├── vercel.json
├── .editorconfig
├── .gitignore
├── README.md
├── PLAYBOOK.md
├── CHANGELOG.md
├── public/
│   └── favicon.svg
├── src/
│   ├── main.js
│   ├── core.js
│   ├── world.js
│   ├── actors.js
│   ├── simulation.js
│   ├── styles.css
│   ├── content/
│   │   ├── levels.js
│   │   ├── enemies.js
│   │   ├── upgrades.js
│   │   └── powerups.js
│   ├── presentation/
│   │   ├── effects.js
│   │   ├── interface.js
│   │   └── audio.js
│   └── simulation/
│       └── scoring.js
├── tests/
│   ├── unit/
│   └── e2e/
├── scripts/
│   ├── postbuild.mjs
│   ├── verify-dist.mjs
│   └── serve.mjs
├── docs/
│   ├── adr/
│   ├── balance/
│   └── qa/
└── dist/                       # Generado por npm run build; no versionado
```

Ventajas: build reproducible, tests unitarios y E2E, assets hasheados, CSP estricta, separación parcial por capas. Limitaciones: `core.js`, `world.js` y `simulation.js` siguen siendo módulos grandes; el CSS sigue en un único archivo; el E2E es un smoke test; la preview automática por PR depende de la integración Git de Vercel.

### 4.2 Arquitectura objetivo (to-be)

```text
neon-tank-arena/
├── index.html                  # Entry HTML; en Vite apunta a /src/main.js
├── package.json
├── package-lock.json
├── vite.config.js
├── vercel.json                 # Build, output y cabeceras
├── .gitignore
├── .editorconfig
├── README.md
├── PLAYBOOK.md
├── CHANGELOG.md
├── docs/
│   ├── adr/
│   │   ├── 0001-sitio-estatico-sin-backend.md
│   │   ├── 0002-three-fijado-y-fallback-webgl1.md
│   │   ├── 0003-dist-generado-no-versionado.md
│   │   ├── 0004-modulos-es-vs-framework.md
│   │   ├── 0005-persistencia-localstorage.md
│   │   └── 0006-vite-y-three-local.md
│   ├── balance/
│   │   ├── sectores.md
│   │   └── economia.md
│   └── qa/
│       ├── matriz-dispositivos.md
│       └── checklist-release.md
├── public/
│   ├── favicon.svg
│   └── robots.txt
├── src/
│   ├── main.js                 # Antiguo game.js: entrada y composición
│   ├── core/
│   │   ├── config.js           # Constantes, duración, límites
│   │   ├── device.js           # Gama, pointer, reduced motion
│   │   ├── dom.js              # $, $$, refs de UI
│   │   └── storage.js          # safeGet/Set, scores, campaña
│   ├── content/
│   │   ├── levels.js
│   │   ├── enemies.js
│   │   ├── upgrades.js
│   │   └── powerups.js
│   ├── world/
│   │   ├── scene.js            # Renderer, escena, luces, cámara
│   │   ├── map.js              # buildMap, tiles, instancing
│   │   ├── collision.js        # circleHitsWall, moveCircle, LOS
│   │   ├── pathfinding.js      # A* puro, sin Three
│   │   └── spawn.js            # Spawns aleatorios y balizas
│   ├── entities/
│   │   ├── actors.js
│   │   └── bullets.js
│   ├── simulation/
│   │   ├── simulation.js       # Orquestador
│   │   ├── combat.js           # Daño, escudo, disparo
│   │   ├── ai.js               # Steering, LOS, ráfagas
│   │   ├── pickups.js          # Drops y buffs
│   │   └── scoring.js          # Fórmulas puras
│   ├── presentation/
│   │   ├── effects.js
│   │   ├── interface.js
│   │   └── audio.js
│   ├── styles/
│   │   ├── tokens.css          # Colores, tipografía, espaciado
│   │   ├── base.css            # Reset, tipografía, utilidades
│   │   ├── hud.css
│   │   ├── screens.css
│   │   └── responsive.css
│   └── styles.css              # Entrada que importa los parciales
├── tests/
│   ├── unit/
│   │   ├── scoring.test.js
│   │   ├── upgrades.test.js
│   │   ├── storage.test.js
│   │   └── pathfinding.test.js
│   └── e2e/
│       └── smoke.spec.js
├── scripts/
│   ├── postbuild.mjs            # Escribe build-info.json
│   ├── verify-dist.mjs          # Valida el artefacto
│   └── serve.mjs                # Servidor local para dist/
└── dist/                       # Generado; nunca se edita ni se versiona
```

> **Estado de la migración (v1.1.0):** implementados `src/`, `content/`, `presentation/`, `core/storage`, `world/pathfinding`, `simulation/scoring`, Vite, tests, lint, CI, `dist/` y documentación. Pendientes de la arquitectura objetivo: dividir el resto de `core.js` en `core/*`, `world.js` en `world/*`, `simulation.js` en `simulation/*`, separar `styles.css` en parciales y ampliar los tests de integración. La tabla 4.8 detalla las fases.

### 4.3 Responsabilidades por carpeta

| Carpeta | Puede contener | No debe contener |
|---|---|---|
| `src/core/` | Configuración, storage, DOM, detección de dispositivo | Reglas de combate, contenido |
| `src/content/` | Datos puros de campaña, enemigos, mejoras y poderes | Three, DOM, efectos |
| `src/world/` | Escena, mapas, colisiones, pathfinding, spawns | HUD, puntuación, audio |
| `src/entities/` | Fábricas de actores y proyectiles | Reglas de victoria |
| `src/simulation/` | Reglas, IA, combate, drops, score | DOM directo, render |
| `src/presentation/` | HUD, minimapa, efectos, audio | Cálculo de daño o score |
| `src/styles/` | Tokens y estilos por dominio | Lógica JS |
| `tests/` | Unitarios, integración y E2E | Código de producción |
| `scripts/` | Build, verificación, servidor local | Dependencias de runtime |
| `docs/` | ADRs, balance, QA | Código ejecutable |

### 4.4 Contrato de `dist/`

`dist/` es el **artefacto desplegable**. Se genera desde un commit, no se edita a mano y no se versiona.

Reglas obligatorias:

1. `index.html` debe estar en la raíz de `dist/`.
2. No puede contener `src/`, `tests/`, `docs/`, `scripts/`, `node_modules/` ni `.env`.
3. No puede contener source maps públicos en producción (o deben ser `hidden` y no publicarse).
4. Todas las rutas deben ser relativas (`./assets/...`) para soportar subcarpetas.
5. Los assets con hash van a `assets/`; los estáticos, en la raíz.
6. `index.html` se sirve con `Cache-Control: no-cache` o `max-age=0, must-revalidate`.
7. Los assets con hash se sirven con `Cache-Control: public, max-age=31536000, immutable`.
8. La build debe ser reproducible: mismo commit + mismas dependencias = mismo contenido funcional.
9. `build-info.json` (opcional) registra versión, commit y fecha; nunca secretos.
10. `dist/` debe poder servirse con cualquier servidor HTTP estático.

#### Opción A — copia congelada (legacy, no usada)

```text
dist/
├── index.html
├── styles.css
├── game.js
├── core.js
├── levels.js
├── upgrades.js
├── world.js
├── actors.js
├── enemies.js
├── powerups.js
├── effects.js
├── simulation.js
├── interface.js
├── audio.js
├── favicon.svg
└── build-info.json
```

Ventajas: mínima complejidad, conserva `importmap` y CDN. Limitación: sin hash de assets, la caché debe ser conservadora (`max-age=300` o revalidación).

#### Opción B — bundle con Vite (implementada desde v1.1.0)

```text
dist/
├── index.html
├── assets/
│   ├── index-[hash].js
│   └── index-[hash].css
├── favicon.svg
├── robots.txt
└── build-info.json
```

Ventajas: Three.js local, tree-shaking, assets con hash, CSP estricta, source maps desactivados y despliegue reproducible. Requiere `package.json`, lockfile y CI. La build actual produce un único chunk de ~616 KB (~163 KB gzip) más CSS de ~33 KB (~8 KB gzip).

### 4.5 Pipeline de build

#### Build actual (Vite)

La opción de copia congelada quedó descartada al adoptar Vite; se conserva como referencia histórica, pero no se usa. El build real es:

```powershell
npm run build   # vite build && node scripts/postbuild.mjs
```

```js
// vite.config.js
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: { host: "127.0.0.1" },
  build: {
    outDir: "dist",
    assetsDir: "assets",
    sourcemap: false,
    target: "es2020",
  },
});
```

`package.json` de referencia (versiones reales en `package-lock.json`):

```json
{
  "name": "triada-tank-protocol",
  "private": true,
  "version": "1.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build && node scripts/postbuild.mjs",
    "preview": "vite preview",
    "serve:dist": "node scripts/serve.mjs",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test",
    "lint": "eslint .",
    "verify:dist": "node scripts/verify-dist.mjs",
    "check": "npm run lint && npm test && npm run build && npm run verify:dist"
  },
  "dependencies": {
    "three": "0.162.0"
  },
  "devDependencies": {
    "@eslint/js": "^10.0.1",
    "@playwright/test": "^1.66.0",
    "eslint": "^10.17.0",
    "globals": "^17.15.0",
    "jsdom": "^31.3.0",
    "vite": "^8.4.2",
    "vitest": "^5.1.2"
  }
}
```

`scripts/postbuild.mjs` escribe `dist/build-info.json` con versión, commit corto y fecha. `scripts/verify-dist.mjs` valida el artefacto antes de publicar.

#### Verificación de `dist/`

`scripts/verify-dist.mjs` debe comprobar:

- Existe `index.html`.
- No existen `src/`, `tests/`, `docs/`, `scripts/`, `node_modules/`, `.env`.
- No hay rutas absolutas `/` en el HTML.
- No hay `sourceMappingURL` públicos.
- No hay `http://` en recursos propios.
- El tamaño total no supera el presupuesto acordado.
- `build-info.json` contiene commit y versión.
- `favicon.svg` existe.

### 4.6 Configuración de despliegue

`vercel.json` de referencia para la opción B:

```json
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": null,
  "cleanUrls": true,
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }
      ]
    },
    {
      "source": "/index.html",
      "headers": [
        { "key": "Cache-Control", "value": "public, max-age=0, must-revalidate" }
      ]
    },
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" },
        { "key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" }
      ]
    }
  ]
}
```

Si se mantiene la opción A (legacy, ya no es la ruta activa) con CDN e `importmap`:

- Añade `https://cdn.jsdelivr.net` a `script-src` y `connect-src`.
- El `importmap` es un script inline: usa un hash SHA-256 en `script-src` o `'unsafe-inline'` (menos seguro). Lo ideal es migrar a bundle para eliminar el inline.
- Los estilos inline de la UI (transform del joystick, colores de mejoras) requieren `style-src 'unsafe-inline'` o migrar a clases/custom properties.

`.gitignore` mínimo:

```gitignore
node_modules/
dist/
.vercel/
coverage/
playwright-report/
test-results/
*.log
.DS_Store
.env
.env.*
```

CI de referencia (GitHub Actions, implementado en `.github/workflows/ci.yml`):

```yaml
name: ci
on:
  push:
    branches: [main]
  pull_request:
jobs:
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm audit --audit-level=high
      - run: npm run lint
      - run: npm test
      - run: npm run build
      - run: npm run verify:dist
      - uses: actions/upload-artifact@v4
        with:
          name: dist
          path: dist
  e2e:
    runs-on: ubuntu-latest
    needs: quality
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run build
      - run: npm run test:e2e
        env:
          CI: true
```

### 4.7 Convenciones de nombres

| Elemento | Convención | Ejemplo |
|---|---|---|
| Archivos JS | `camelCase.js` | `powerups.js`, `pathfinding.js` |
| Carpetas | `kebab-case` | `content/`, `presentation/` |
| Clases | `PascalCase` | `Simulation`, `SoundSystem` |
| Funciones/variables | `camelCase` | `computeModifiers`, `fireCooldown` |
| Constantes | `UPPER_SNAKE_CASE` | `MAX_ENEMIES`, `STORAGE_SCORES` |
| IDs de datos | `kebab-case` o minúsculas | `striker`, `power` |
| Clases CSS | `kebab-case` + `is-*` | `.upgrade-card`, `.is-selected` |
| IDs HTML | `kebab-case` | `game-hud`, `next-sector-button` |
| Claves storage | `triada.<dominio>.vN` | `triada.scores.v1` |
| Ramas | `tipo/descripcion` | `feat/sector-06` |
| Tags | `vMAJOR.MINOR.PATCH` | `v1.1.0` |

### 4.8 Migración por fases

No hagas una migración big-bang. Cada fase debe ser desplegable y verificable.

| Fase | Cambio | Criterio de salida |
|---|---|---|
| 0 | Congelar baseline, añadir este playbook, `.gitignore`, `CHANGELOG` | Tag `v1.0.0` y preview estable |
| 1 | Añadir `package.json`, `scripts/build.mjs`, `verify-dist`, ESLint y Vitest sin mover archivos | `npm run build` genera `dist/` válido; tests puros verdes |
| 2 | Extraer `content/`, `core/storage`, `world/pathfinding` y `simulation/scoring` a `src/` | Imports actualizados; tests unitarios cubren funciones puras |
| 3 | Separar simulación de presentación; sustituir DOM directo por eventos; lazy init de `world.js` | `Simulation` testeable sin WebGL |
| 4 | Adoptar Vite, bundlear Three, eliminar `importmap` y CDN, CSP estricta | `dist/` con assets hasheados; paridad visual y de rendimiento |
| 5 | Endurecer CI/CD, matriz de dispositivos, PWA/i18n solo si hay necesidad | Release automatizada y checklist completa |

Cada fase requiere: preview de Vercel, smoke test manual, comparación de rendimiento y actualización de este documento.

---

## 5. Operación: checklists y releases

### 5.1 Checklist pre-commit

- [ ] `npm run dev` (o servidor estático) arranca sin errores.
- [ ] Menú → partida → pausa → resultados funciona.
- [ ] No hay `console.log` de depuración.
- [ ] No se ha añadido `dist/`, `node_modules/` ni secretos.
- [ ] El diff no incluye cambios accidentales de formato.
- [ ] Tests/lint locales pasan (cuando existan).
- [ ] Accesibilidad básica: foco, teclado, `aria-label`.
- [ ] `prefers-reduced-motion` no rompe la escena.
- [ ] Documentación/balance actualizados si aplica.

### 5.2 Checklist pre-release

- [ ] Versión bumped en `package.json` y `CHANGELOG.md`.
- [ ] `npm ci && npm run build` limpio.
- [ ] `npm run verify:dist` pasa.
- [ ] `dist/` no contiene fuentes, tests ni source maps.
- [ ] Preview de Vercel verificada en escritorio y móvil.
- [ ] Cabeceras de caché y seguridad correctas.
- [ ] Fallback WebGL probado (bloqueando WebGL o en navegador sin soporte).
- [ ] Persistencia probada con storage limpio, lleno y bloqueado.
- [ ] Matriz de dispositivos mínima pasada.
- [ ] Rendimiento comparado con la release anterior.
- [ ] Plan de rollback definido.
- [ ] Tag `vX.Y.Z` creado y desplegado a producción.

### 5.3 Checklist post-deploy

- [ ] La URL de producción carga el juego.
- [ ] `index.html` no está cacheado de forma agresiva.
- [ ] Los assets tienen la caché esperada.
- [ ] El ranking y la campaña persisten tras recargar.
- [ ] El botón de sonido y el mute persisten.
- [ ] El juego se pausa al cambiar de pestaña.
- [ ] No hay errores de consola ni recursos 404.
- [ ] Se ha comprobado en un móvil real.
- [ ] Se anuncia el cambio con notas claras.

### 5.4 Rollback

1. En Vercel, promociona el deployment anterior a producción (instantáneo).
2. Si el fallo es de datos, mantén compatibilidad de lectura con la versión anterior; nunca borres claves.
3. Si el fallo es de una dependencia, vuelve a la versión fijada anterior en `package-lock.json` o restaura el deployment previo; el bundle no depende de un CDN en runtime.
4. Documenta el incidente y añade una prueba que lo cubra.

### 5.5 Matriz mínima de dispositivos

| Plataforma | Navegador | Qué validar |
|---|---|---|
| Windows/macOS | Chrome, Edge, Firefox, Safari | Juego completo, teclado/ratón, 60 fps |
| Android | Chrome | Táctil, joystick, pausa, rendimiento |
| iOS/iPadOS | Safari | Táctil, WebGL, audio tras gesto, safe areas |
| Gama baja | Chrome con `perf-low` forzado | 30 fps estables, sin bloom, sombras off |
| Accesibilidad | Chrome + teclado | Foco, skip link, reduced motion |
| Red lenta | DevTools throttling | Primera partida en ≤ 5 s |

---

## 6. Anexos

### A. Transiciones y guardas

| Transición | Función | Guarda |
|---|---|---|
| Iniciar partida | `startGame()` | Nickname válido; sector desbloqueado |
| Cargar sector | `loadLevel()` | `LEVELS[index]` existe |
| Terminar | `Simulation.finish()` | `active === true` |
| Pausar | `togglePause()` | `gameState === "playing"` |
| Reanudar | `togglePause()` | `gameState === "paused"` |
| Siguiente sector | `nextSector()` | `gameState === "intermission"` y mejora elegida |
| Reintentar | `startGame(..., { keepUpgrades: true })` | Conserva mejoras de la campaña |
| Volver al menú | `showMenu()` | Cierra diálogo de salida |

### B. Esquema de `localStorage`

```json
// triada.scores.v1
[
  {
    "id": "string",
    "name": "string(14)",
    "score": 0,
    "kills": 0,
    "time": 0,
    "result": "victory | defeat | time",
    "sector": 1,
    "campaign": false,
    "date": "ISO-8601"
  }
]

// triada.campaign.v1
{ "unlocked": 1, "bestSector": 0 }
```

### C. Constantes clave

| Constante | Valor | Ubicación |
|---|---|---|
| `TILE` | 2 | `world.js` |
| `COLS` / `ROWS` | 37 / 27 | `world.js` |
| `MAX_ENEMIES` | 10 | `levels.js` |
| `GAME_DURATION` | 300 (fallback) | `core.js` |
| `PICKUP_LIFETIME` | 22 s | `simulation.js` |
| `MAX_PICKUPS` | 3 | `simulation.js` |
| `SHIELD_HEALTH` | 60 | `simulation.js` |
| `SPAWN_PAD_FADE` | 1,4 s | `world.js` |
| Combo máximo | ×5 | `simulation.js` |
| Ventana de combo | 8 s | `simulation.js` |
| Partículas | 260 / 520 | `effects.js` |
| HUD | 12 Hz | `src/main.js` |
| Minimapa | 15 Hz | `src/main.js` |

### D. Glosario

- **Sector**: nivel de la campaña con mapa, tiempo y dotación propios.
- **Hostil**: nave enemiga.
- **Integridad**: vida del jugador.
- **Escudo**: capa que absorbe daño antes de la integridad.
- **Drop/poder**: objeto recogible temporal o instantáneo.
- **Mejora**: ventaja permanente elegida entre sectores.
- **Rage**: enfurecimiento acumulado de los hostiles tras cada baja.
- **LOS**: línea de visión.
- **A***: algoritmo de pathfinding usado por los hostiles.
- **Dist**: artefacto estático generado y desplegable.

### E. Deuda técnica y roadmap

| Deuda | Impacto | Acción recomendada |
|---|---|---|
| Tests y build implementados; cobertura aún parcial | Regresiones en zonas no cubiertas | Ampliar tests de integración y E2E |
| `world.js` y `core.js` con efectos al importar | Difícil testear reglas | Fase 3: lazy init y módulos puros |
| Simulación toca DOM (`showEvent`, flash) | Acoplamiento | Fase 3: eventos/callbacks |
| CSS monolítico de ~41 KB | Mantenimiento | Fase 2: tokens + parciales |
| `Math.random()` no inyectable | Tests y replays | Inyectar RNG en simulación |
| Sin versión de assets | Caché imprecisa | Fase 4: Vite con hash |
| Strings solo en español | i18n futura | Extraer copy si se internacionaliza |
| Sin migración de storage | Riesgo al cambiar esquema | Añadir `migrateStorage()` versionado |
| Sin manejo global de errores | Pantalla muerta ante excepción | Añadir hook de error + mensaje |

### F. ADRs sugeridos

| ADR | Decisión |
|---|---|
| 0001 | Sitio estático sin backend |
| 0002 | Three.js 0.162.0 fijado y fallback WebGL 1 |
| 0003 | `dist/` generado, no versionado |
| 0004 | Módulos ES nativos frente a framework |
| 0005 | Persistencia exclusiva en `localStorage` |
| 0006 | Migración progresiva a Vite y Three local |

---

## Regla final

Si un cambio hace el juego más divertido pero rompe el rendimiento, la accesibilidad o la privacidad, **no está listo**. Si hace el código más elegante pero impide jugar en un móvil de gama baja, **tampoco**. El listón de TRIADA es que la arena siga siendo legible, rápida y justa en el peor dispositivo de la matriz.

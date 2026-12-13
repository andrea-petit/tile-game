# Changelog

Todas las versiones notables de TRIADA // TANK PROTOCOL se documentan aquí.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [Unreleased]

### Añadido

- **Sector 05 en dos actos** según `PLAYBOOK_NIVELES.md`: dos oleadas de 4 hostiles básicos y, al caer el último, la aparición dramática del **Titán** con hitstop, alarma, descenso, onda de choque y subtítulo.
- **Duelo exclusivo contra el Titán**: sin refuerzos, con barra de vida propia, tres fases por umbral de integridad y paleta de luces roja.
- **Checkpoint de jefe**: morir en el duelo tras superar la fase 1 reintenta directamente el asalto al jefe, conservando mejoras y puntuación de los sectores previos.
- **Puente narrativo** entre sector y sector: cada transición muestra una línea de continuidad además del resumen y las mejoras.
- Tests de estructura de campaña, construcción del jefe, `enemyById` y arranque del sector 05 sin el jefe en el HUD.

### Cambiado

- El sector 05 pasa de 12 hostiles y 04:00 a 8 básicos (2 oleadas) + Titán, con relojes separados de 02:30 y 02:00.
- El centro de la arena del Núcleo queda despejado para que el Titán ocupe el centro y el jugador lo orbite.
- Los reintentos restauran la puntuación y estadísticas al inicio del sector en lugar de reiniciar la campaña a cero.

## [1.1.0] — 2026-12-13

### Añadido

- Pipeline de build con Vite y artefacto `dist/` reproducible.
- Three.js local (`0.162.0`) en lugar de CDN e `importmap`.
- Tests unitarios con Vitest para campaña, enemigos, mejoras, poderes, storage y puntuación.
- Smoke test E2E con Playwright: menú, validación de nickname, inicio y pausa.
- ESLint, `.editorconfig`, CI en GitHub Actions y verificación del artefacto.
- `vercel.json` con cabeceras de caché, seguridad y CSP.
- Módulo puro `src/simulation/scoring.js` compartido por simulación e interfaz.
- `src/core/storage.js` y `src/world/pathfinding.js` como módulos puros y testeables.
- ADRs, documentación de balance y checklists de QA.

### Cambiado

- Código fuente movido a `src/`, con `content/`, `presentation/` y `simulation/`.
- `styles.css` y el favicon pasan a la estructura de Vite.
- El README y el playbook reflejan el build, los tests y la arquitectura actual.

### Corregido

- Limpieza de caracteres de control del nickname con `\p{Cc}`.
- Detección de WebGL sin asignaciones inútiles y con `cause` en el error.
- La verificación de `dist/` ya no confunde el namespace XHTML de Three.js con un recurso inseguro.

## [1.0.0] — 2026-12-13

### Añadido

- Campaña de cinco sectores, ocho arquetipos enemigos y jefe Titán.
- Mejoras permanentes, drops temporales, ranking local y progreso persistente.
- Renderizado WebGL 2 con fallback WebGL 1 y diagnóstico.
- Controles de teclado, ratón y táctiles; pausa automática y accesibilidad básica.
- Playbook técnico inicial.

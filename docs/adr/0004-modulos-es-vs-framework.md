# ADR 0004 — Módulos ES nativos frente a framework

- **Estado:** aceptado
- **Fecha:** 2026-12-13

## Contexto

El juego es una escena Three.js con HUD y menús. Un framework de UI añadiría peso, complejidad y un modelo de renderizado que no aporta al bucle de juego.

## Decisión

Usar JavaScript moderno con módulos ES, DOM nativo y Three.js. La interfaz se construye con `createElement` y `textContent`; no hay framework de componentes.

## Consecuencias

- Menos dependencias y arranque rápido.
- Control total del ciclo de vida y del rendimiento.
- La organización debe ser explícita: `core`, `content`, `world`, `simulation`, `presentation`.
- Si la UI crece mucho, se evaluará un framework solo con ADR y medición de impacto.

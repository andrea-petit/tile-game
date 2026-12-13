# ADR 0006 — Vite y Three.js local

- **Estado:** aceptado
- **Fecha:** 2026-12-13

## Contexto

La versión inicial cargaba Three.js desde jsDelivr con un `importmap`. Eso impedía hashear assets, aplicar una CSP estricta y garantizar builds reproducibles sin red.

## Decisión

Adoptar Vite como bundler y declarar `three@0.162.0` como dependencia local. El HTML de entrada referencia `/src/main.js`; la build genera `dist/` con assets hasheados y sin `importmap`.

## Consecuencias

- Build reproducible y cacheable.
- CSP con `script-src 'self'`.
- Three.js queda dentro del bundle; aumenta el tamaño inicial pero elimina la dependencia de CDN.
- El desarrollo local usa `npm run dev`; la verificación usa `npm run build` + `npm run preview`.

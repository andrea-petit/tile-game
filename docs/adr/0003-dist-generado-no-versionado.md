# ADR 0003 — `dist/` generado y no versionado

- **Estado:** aceptado
- **Fecha:** 2026-12-13

## Contexto

El proyecto necesita un artefacto desplegable reproducible sin mezclar código fuente y salida de build.

## Decisión

`dist/` se genera con `npm run build`, se valida con `npm run verify:dist` y se ignora en Git. Vercel construye desde el commit y publica `dist/`.

## Consecuencias

- El repositorio solo contiene fuentes, tests y configuración.
- El artefacto no se edita a mano.
- Los assets llevan hash y se pueden cachear de forma inmutable.
- Cualquier problema de producción se reproduce desde el commit etiquetado.

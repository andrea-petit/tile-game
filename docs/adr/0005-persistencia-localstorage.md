# ADR 0005 — Persistencia exclusiva en `localStorage`

- **Estado:** aceptado
- **Fecha:** 2026-12-13

## Contexto

El ranking, el nickname y el progreso de campaña deben sobrevivir a recargas sin cuentas ni servidor.

## Decisión

Persistir en `localStorage` con claves versionadas:

- `triada.scores.v1`
- `triada.nickname`
- `triada.sound`
- `triada.campaign.v1`

Toda lectura y escritura se protege con `try/catch` y validación de tipos/rangos.

## Consecuencias

- El juego funciona sin conexión y sin permisos especiales.
- Si el navegador bloquea el almacenamiento, la partida sigue, pero no persiste.
- Los cambios de esquema requieren migración y compatibilidad de lectura.
- No se deben guardar datos sensibles: cualquier XSS podría leerlos.

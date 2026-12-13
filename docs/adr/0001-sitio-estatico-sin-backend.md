# ADR 0001 — Sitio estático sin backend

- **Estado:** aceptado
- **Fecha:** 2026-12-13

## Contexto

TRIADA es un juego para navegador con ranking y progreso. Un backend añadiría cuentas, autenticación, moderación, costes y superficie de ataque.

## Decisión

El juego se sirve como sitio estático. La puntuación, el nickname y el progreso viven en `localStorage`. No hay API, telemetría ni datos remotos.

## Consecuencias

- Despliegue trivial en Vercel o cualquier servidor estático.
- Privacidad por diseño y cero coste de infraestructura.
- El ranking es local y no se comparte entre dispositivos.
- Si en el futuro se añade un ranking global, requerirá un ADR nuevo con autenticación, validación y límites de abuso.

# ADR 0002 — Three.js 0.162.0 fijado y fallback WebGL 1

- **Estado:** aceptado
- **Fecha:** 2026-12-13

## Contexto

El juego necesita WebGL 2 para bloom y efectos modernos, pero también debe funcionar en equipos y navegadores que solo ofrecen WebGL 1. Las versiones recientes de Three.js priorizan WebGL 2 y pueden romper el fallback.

## Decisión

Fijar `three@0.162.0` y mantener dos rutas:

1. WebGL 2 con `EffectComposer` y bloom.
2. WebGL 1 con renderizado directo, sin postprocesado.

La detección se hace antes de crear el renderer y, si no hay contexto, se muestra el diagnóstico.

## Consecuencias

- Compatibilidad amplia y degradación elegante.
- La versión de Three.js no se actualiza sin ADR, prueba visual y matriz de dispositivos.
- El bundle incluye Three.js local; no depende del CDN.

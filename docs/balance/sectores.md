# Balance de sectores

Fuente de verdad: `src/content/levels.js`. Este documento resume la intención de diseño; si hay discrepancia, manda el código.

| Sector | Nombre | Duración | Hostiles | Pool | Rol |
|---|---|---:|---:|---|---|
| 01 | Iniciación | 02:00 | 4 | striker, drone, twin | Tutorial: moverse, cubrirse y recoger drops |
| 02 | Laberinto | 02:30 | 6 | + interceptor, shotgun | Flanqueo y línea de visión rota |
| 03 | Emboscada | 03:00 | 8 | + cannon | Cruces cubiertos y priorización de blancos |
| 04 | Fundición | 03:30 | 10 | + sniper, juggernaut | Castigar la línea recta |
| 05 | Núcleo | 02:30 + jefe | 8 + Titán | básicos (2 oleadas de 4) y después Titán | Dos actos: oleada, aparición del jefe y duelo exclusivo |

## Curva de dificultad

| Sector | Vida | Daño | Velocidad | Cadencia | Dispersión | Anticipación | Rage |
|---|---:|---:|---:|---:|---:|---:|---|
| 01 | 0,72 | 0,72 | 0,90 | 1,35 | 1,45 | 0,65 | 0,03 / 0,24 |
| 02 | 0,88 | 0,85 | 0,95 | 1,15 | 1,20 | 0,80 | 0,05 / 0,32 |
| 03 | 1,00 | 1,00 | 1,00 | 1,00 | 1,00 | 0,95 | 0,07 / 0,40 |
| 04 | 1,12 | 1,12 | 1,05 | 0,86 | 0,82 | 1,05 | 0,09 / 0,48 |
| 05 | 1,25 | 1,25 | 1,10 | 0,76 | 0,70 | 1,15 | 0,11 / 0,56 |

## Reglas

- Ningún multiplicador debe saltar más de ~20 % respecto al sector anterior.
- La cadencia y la dispersión son presión; la vida y el daño son castigo.
- El enfurecimiento por baja debe premiar limpiar rápido sin volver injusto el final.
- Todo cambio de balance debe actualizar este documento y `CHANGELOG.md`.

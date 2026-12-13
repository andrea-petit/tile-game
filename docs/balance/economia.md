# Economía de puntuación

Fuente de verdad: `src/simulation/scoring.js`.

| Acción | Puntos |
|---|---:|
| Impacto | +10 |
| Baja | +100 × combo |
| Combo máximo | ×5 |
| Ventana de combo | 8 s |
| Bonus de sector | `ceil(segundos restantes) × 5 + round(integridad) × 2` |
| Precisión | `min(100, round(hits / shots × 100))` |

## Reglas

- El combo sube al matar y se reinicia si pasan 8 s sin una baja.
- El bonus de sector solo se aplica al ganar; una derrota o un tiempo agotado no lo recibe.
- El ranking ordena por score descendente, tiempo ascendente y fecha ascendente.
- Se guardan 50 partidas y se muestran las 5 mejores.
- Cualquier cambio en estas fórmulas debe pasar por `tests/unit/scoring.test.js`.

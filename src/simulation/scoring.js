// Fórmulas puras de puntuación. Sin DOM, sin Three: se pueden testear en Node.
// Mantener aquí cualquier cálculo que afecte al marcador para que la simulación
// y la interfaz usen exactamente la misma regla.

export const COMBO_MAX = 5;
export const COMBO_WINDOW = 8;
export const HIT_POINTS = 10;
export const KILL_POINTS = 100;
export const SECTOR_SECONDS_POINTS = 5;
export const SECTOR_HEALTH_POINTS = 2;

export function comboAfterKill(combo, comboTimer) {
  return comboTimer > 0 ? Math.min(combo + 1, COMBO_MAX) : 1;
}

export function killPoints(combo) {
  return KILL_POINTS * Math.max(1, combo);
}

export function sectorBonus(remainingSeconds, health) {
  const seconds = Math.max(0, Math.ceil(remainingSeconds));
  const integrity = Math.max(0, Math.round(health));
  return seconds * SECTOR_SECONDS_POINTS + integrity * SECTOR_HEALTH_POINTS;
}

export function accuracy(hits, shots) {
  return shots > 0 ? Math.min(100, Math.round((hits / shots) * 100)) : 0;
}

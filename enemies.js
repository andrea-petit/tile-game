// Arquetipos de nave hostil. Cada partida elige una combinación aleatoria
// (sin repetir) para que la arena nunca se sienta igual.
//
// Campos:
// - health/speed/radius/scale: cuerpo y movilidad.
// - damage/bulletSpeed/bulletScale: proyectil.
// - cooldownMin/Max: pausa entre ráfagas.
// - burst/burstGap/spread: disparos por ráfaga y dispersión.
// - vision/range/preferredDistance: percepción y distancia de combate.
// - strafe: intensidad del movimiento lateral (el signo es aleatorio).
// - weight: probabilidad relativa de aparecer.

export const ENEMY_TYPES = [
  {
    id: "interceptor",
    name: "Interceptor",
    color: 0xff914d,
    health: 48,
    speed: 3.7,
    radius: 0.6,
    scale: 0.92,
    damage: 7,
    bulletSpeed: 13.5,
    bulletScale: 0.85,
    cooldownMin: 1.05,
    cooldownMax: 1.6,
    burst: 1,
    burstGap: 0.12,
    spread: 0.06,
    vision: 15,
    range: 13,
    preferredDistance: 7.5,
    strafe: 1.15,
    weight: 16,
  },
  {
    id: "striker",
    name: "Fustigador",
    color: 0xff496c,
    health: 72,
    speed: 2.95,
    radius: 0.68,
    scale: 1,
    damage: 10,
    bulletSpeed: 11.5,
    bulletScale: 1,
    cooldownMin: 1.45,
    cooldownMax: 2.1,
    burst: 1,
    burstGap: 0.12,
    spread: 0.045,
    vision: 16,
    range: 14,
    preferredDistance: 8,
    strafe: 0.82,
    weight: 18,
  },
  {
    id: "twin",
    name: "Gemelo",
    color: 0xc472ff,
    health: 80,
    speed: 2.7,
    radius: 0.7,
    scale: 1,
    damage: 7,
    bulletSpeed: 11,
    bulletScale: 0.95,
    cooldownMin: 1.9,
    cooldownMax: 2.6,
    burst: 2,
    burstGap: 0.16,
    spread: 0.05,
    vision: 16,
    range: 14,
    preferredDistance: 8.5,
    strafe: 0.9,
    weight: 14,
  },
  {
    id: "cannon",
    name: "Cañón",
    color: 0xffc44d,
    health: 115,
    speed: 2,
    radius: 0.78,
    scale: 1.08,
    damage: 22,
    bulletSpeed: 7.2,
    bulletScale: 1.7,
    cooldownMin: 2.9,
    cooldownMax: 3.9,
    burst: 1,
    burstGap: 0.2,
    spread: 0.018,
    vision: 18,
    range: 16,
    preferredDistance: 10.5,
    strafe: 0.5,
    weight: 11,
  },
  {
    id: "sniper",
    name: "Francotirador",
    color: 0xff5d9d,
    health: 58,
    speed: 2.45,
    radius: 0.64,
    scale: 0.98,
    damage: 15,
    bulletSpeed: 19,
    bulletScale: 1.05,
    cooldownMin: 2.5,
    cooldownMax: 3.3,
    burst: 1,
    burstGap: 0.2,
    spread: 0.008,
    vision: 21,
    range: 19,
    preferredDistance: 13.5,
    strafe: 0.7,
    weight: 11,
  },
  {
    id: "shotgun",
    name: "Metralla",
    color: 0xff7a3d,
    health: 68,
    speed: 2.6,
    radius: 0.7,
    scale: 1,
    damage: 6,
    bulletSpeed: 12,
    bulletScale: 0.8,
    cooldownMin: 2.2,
    cooldownMax: 3,
    burst: 4,
    burstGap: 0.07,
    spread: 0.19,
    vision: 12,
    range: 10,
    preferredDistance: 6,
    strafe: 1,
    weight: 11,
  },
  {
    id: "drone",
    name: "Enjambre",
    color: 0x9dff6b,
    health: 34,
    speed: 4,
    radius: 0.55,
    scale: 0.82,
    damage: 4,
    bulletSpeed: 14,
    bulletScale: 0.75,
    cooldownMin: 0.7,
    cooldownMax: 1.05,
    burst: 2,
    burstGap: 0.09,
    spread: 0.1,
    vision: 14,
    range: 12,
    preferredDistance: 6.5,
    strafe: 1.25,
    weight: 10,
  },
  {
    id: "juggernaut",
    name: "Coloso",
    color: 0x6f8bff,
    health: 165,
    speed: 2.15,
    radius: 0.82,
    scale: 1.16,
    damage: 13,
    bulletSpeed: 10,
    bulletScale: 1.1,
    cooldownMin: 2.2,
    cooldownMax: 3,
    burst: 3,
    burstGap: 0.2,
    spread: 0.05,
    vision: 17,
    range: 15,
    preferredDistance: 9,
    strafe: 0.45,
    weight: 8,
  },
];

export function pickEnemyProfiles(count) {
  const pool = ENEMY_TYPES.map((profile) => ({ profile, weight: profile.weight }));
  const chosen = [];
  const distinct = Math.min(count, pool.length);
  while (chosen.length < distinct) {
    const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = Math.random() * total;
    let index = pool.length - 1;
    for (let i = 0; i < pool.length; i += 1) {
      roll -= pool[i].weight;
      if (roll <= 0) {
        index = i;
        break;
      }
    }
    chosen.push(pool.splice(index, 1)[0].profile);
  }
  // Si se piden más hostiles que arquetipos, se repiten al azar.
  while (chosen.length < count) {
    chosen.push(chosen[Math.floor(Math.random() * chosen.length)]);
  }
  return chosen;
}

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
//
// Los valores están calibrados para que la arena exija moverse: los proyectiles
// llegan antes, las recargas son más cortas y la dispersión es menor que en la
// primera versión, donde los hostiles apenas acertaban.

export const ENEMY_TYPES = [
  {
    id: "interceptor",
    name: "Interceptor",
    color: 0xff914d,
    health: 52,
    speed: 3.85,
    radius: 0.6,
    scale: 0.92,
    damage: 9,
    bulletSpeed: 16,
    bulletScale: 0.85,
    cooldownMin: 0.9,
    cooldownMax: 1.35,
    burst: 1,
    burstGap: 0.12,
    spread: 0.035,
    vision: 16,
    range: 14,
    preferredDistance: 7.5,
    strafe: 1.15,
    weight: 16,
  },
  {
    id: "striker",
    name: "Fustigador",
    color: 0xff496c,
    health: 78,
    speed: 3.05,
    radius: 0.68,
    scale: 1,
    damage: 13,
    bulletSpeed: 13.5,
    bulletScale: 1,
    cooldownMin: 1.2,
    cooldownMax: 1.75,
    burst: 1,
    burstGap: 0.12,
    spread: 0.03,
    vision: 17,
    range: 15,
    preferredDistance: 8,
    strafe: 0.82,
    weight: 18,
  },
  {
    id: "twin",
    name: "Gemelo",
    color: 0xc472ff,
    health: 88,
    speed: 2.8,
    radius: 0.7,
    scale: 1,
    damage: 9,
    bulletSpeed: 13,
    bulletScale: 0.95,
    cooldownMin: 1.6,
    cooldownMax: 2.2,
    burst: 2,
    burstGap: 0.16,
    spread: 0.035,
    vision: 17,
    range: 15,
    preferredDistance: 8.5,
    strafe: 0.9,
    weight: 14,
  },
  {
    id: "cannon",
    name: "Cañón",
    color: 0xffc44d,
    health: 125,
    speed: 2.1,
    radius: 0.78,
    scale: 1.08,
    damage: 28,
    bulletSpeed: 8.5,
    bulletScale: 1.7,
    cooldownMin: 2.4,
    cooldownMax: 3.2,
    burst: 1,
    burstGap: 0.2,
    spread: 0.012,
    vision: 19,
    range: 17,
    preferredDistance: 10.5,
    strafe: 0.5,
    weight: 11,
  },
  {
    id: "sniper",
    name: "Francotirador",
    color: 0xff5d9d,
    health: 62,
    speed: 2.55,
    radius: 0.64,
    scale: 0.98,
    damage: 19,
    bulletSpeed: 22,
    bulletScale: 1.05,
    cooldownMin: 2.1,
    cooldownMax: 2.8,
    burst: 1,
    burstGap: 0.2,
    spread: 0.005,
    vision: 23,
    range: 21,
    preferredDistance: 14.5,
    strafe: 0.7,
    weight: 11,
  },
  {
    id: "shotgun",
    name: "Metralla",
    color: 0xff7a3d,
    health: 74,
    speed: 2.7,
    radius: 0.7,
    scale: 1,
    damage: 8,
    bulletSpeed: 14,
    bulletScale: 0.8,
    cooldownMin: 1.8,
    cooldownMax: 2.5,
    burst: 4,
    burstGap: 0.07,
    spread: 0.15,
    vision: 13,
    range: 11,
    preferredDistance: 6,
    strafe: 1,
    weight: 11,
  },
  {
    id: "drone",
    name: "Enjambre",
    color: 0x9dff6b,
    health: 38,
    speed: 4.15,
    radius: 0.55,
    scale: 0.82,
    damage: 5,
    bulletSpeed: 16,
    bulletScale: 0.75,
    cooldownMin: 0.6,
    cooldownMax: 0.9,
    burst: 2,
    burstGap: 0.09,
    spread: 0.07,
    vision: 15,
    range: 13,
    preferredDistance: 6.5,
    strafe: 1.25,
    weight: 10,
  },
  {
    id: "juggernaut",
    name: "Coloso",
    color: 0x6f8bff,
    health: 180,
    speed: 2.2,
    radius: 0.82,
    scale: 1.16,
    damage: 16,
    bulletSpeed: 12,
    bulletScale: 1.1,
    cooldownMin: 1.9,
    cooldownMax: 2.6,
    burst: 3,
    burstGap: 0.2,
    spread: 0.035,
    vision: 18,
    range: 16,
    preferredDistance: 9,
    strafe: 0.45,
    weight: 8,
  },
];

export function enemyById(id) {
  return ENEMY_TYPES.find((profile) => profile.id === id) || ENEMY_TYPES[0];
}

export function pickEnemyProfiles(count, allowedIds = null) {
  const allowed = allowedIds ? new Set(allowedIds) : null;
  const pool = ENEMY_TYPES
    .filter((profile) => !allowed || allowed.has(profile.id))
    .map((profile) => ({ profile, weight: profile.weight }));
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

// Aplica los multiplicadores del sector sin mutar el arquetipo original.
export function tuneProfile(profile, difficulty = {}) {
  return {
    ...profile,
    health: profile.health * (difficulty.health ?? 1),
    damage: profile.damage * (difficulty.damage ?? 1),
    speed: profile.speed * (difficulty.speed ?? 1),
    cooldownMin: profile.cooldownMin * (difficulty.cooldown ?? 1),
    cooldownMax: profile.cooldownMax * (difficulty.cooldown ?? 1),
    spread: profile.spread * (difficulty.spread ?? 1),
  };
}

// Construye el perfil del jefe a partir de un arquetipo base ya ajustado por el
// sector. La vida resultante debe quedar en el rango 6-8× la de un Coloso.
export function buildBossProfile(baseProfile, bossConfig = {}, difficulty = {}) {
  const tuned = tuneProfile(baseProfile, difficulty);
  const scale = bossConfig.scale ?? 1;
  return {
    ...tuned,
    name: bossConfig.name || tuned.name,
    health: tuned.health * (bossConfig.health ?? 1),
    damage: tuned.damage * (bossConfig.damage ?? 1),
    speed: tuned.speed * (bossConfig.speed ?? 1),
    scale: tuned.scale * scale,
    radius: tuned.radius * scale,
    color: bossConfig.color ?? tuned.color,
    preferredDistance: bossConfig.preferredDistance ?? Math.min(tuned.preferredDistance, 7),
  };
}

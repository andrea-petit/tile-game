// Campaña de cinco sectores. Cada nivel cambia el mapa, la duración, la
// dotación enemiga y sus multiplicadores de combate. Los layouts están
// validados para que todos los pasillos admitan el radio real de la nave y
// para que el reparto aleatorio de spawns siempre encuentre sitio.
//
// Campos de dificultad:
// - health/damage/speed: multiplicadores sobre el arquetipo base.
// - cooldown: multiplica la pausa entre ráfagas (menos es más agresivo).
// - spread: multiplica la dispersión (menos es más preciso).
// - lead: multiplica la anticipación de movimiento del jugador.
// - rage/maxRage: enfurecimiento acumulado por cada baja.

// El Titán es el único jefe de la campaña. Vive fuera de LEVELS para que el
// sector 05 pueda referenciarlo tanto desde `boss` (compatibilidad) como desde
// la secuencia de dos actos `bossSequence`.
const TITAN = {
  name: "Titán",
  profileId: "juggernaut",
  health: 7,
  scale: 1.4,
  damage: 1.5,
  speed: 0.9,
  color: 0xff3c78,
  duration: 120,
  phases: [1, 0.66, 0.33],
};

export const LEVELS = [
  {
    code: "01",
    name: "Iniciación",
    tagline: "Patrulla de reconocimiento",
    description: "Arena abierta y pocos hostiles. Aprende a usar la cobertura y los drops.",
    duration: 120,
    enemies: 4,
    pool: ["striker", "drone", "twin"],
    bridgeNarrative: "La patrulla era la punta del iceberg. La señal viene del laberinto.",
    spawn: { separation: 8, clearance: 12 },
    pickup: { min: 7, max: 14 },
    difficulty: {
      health: 0.72,
      damage: 0.72,
      speed: 0.9,
      cooldown: 1.35,
      spread: 1.45,
      lead: 0.65,
      rage: 0.03,
      maxRage: 0.24,
    },
    walls: [
      [8, 5, 3, 3], [26, 5, 3, 3], [8, 19, 3, 3], [26, 19, 3, 3],
      [16, 7, 5, 2], [16, 18, 5, 2],
      [4, 12, 2, 3], [31, 12, 2, 3],
      [17, 12, 3, 3],
    ],
    theme: {
      background: 0x050810,
      fog: 0x050810,
      floor: [0x101d29, 0x122230, 0x0d1a26],
      wall: [0x203442, 0x253b49, 0x1b303e],
      cap: 0x254353,
      capEmissive: 0x0b2633,
      grid: 0x2a5264,
      key: 0xd5edff,
      accent: 0x55efff,
      dust: 0x69b7ce,
    },
  },
  {
    code: "02",
    name: "Laberinto",
    tagline: "Pasillos rotos",
    description: "Más muros y rutas de flanqueo. Los hostiles empiezan a coordinar ráfagas.",
    duration: 150,
    enemies: 6,
    pool: ["striker", "drone", "twin", "interceptor", "shotgun"],
    bridgeNarrative: "El laberinto guardaba una fortaleza. Y la fortaleza ya te esperaba.",
    spawn: { separation: 7, clearance: 10 },
    pickup: { min: 7, max: 13 },
    difficulty: {
      health: 0.88,
      damage: 0.85,
      speed: 0.95,
      cooldown: 1.15,
      spread: 1.2,
      lead: 0.8,
      rage: 0.05,
      maxRage: 0.32,
    },
    walls: [
      [7, 4, 3, 3], [27, 4, 3, 3], [7, 20, 3, 3], [27, 20, 3, 3],
      [16, 3, 5, 2], [16, 22, 5, 2], [3, 11, 2, 5], [32, 11, 2, 5],
      [17, 12, 3, 3],
      [11, 9, 2, 2], [24, 9, 2, 2], [11, 17, 2, 2], [24, 17, 2, 2],
      [4, 7, 2, 2], [31, 7, 2, 2], [4, 16, 2, 2], [31, 16, 2, 2],
      [15, 8, 2, 2], [20, 8, 2, 2], [15, 17, 2, 2], [20, 17, 2, 2],
    ],
    theme: {
      background: 0x04100f,
      fog: 0x04100f,
      floor: [0x0d2420, 0x102b25, 0x0b1f1c],
      wall: [0x1c3f3a, 0x204741, 0x173632],
      cap: 0x24544b,
      capEmissive: 0x0a2a24,
      grid: 0x2a6458,
      key: 0xc9fff0,
      accent: 0x63ffc4,
      dust: 0x6fceb7,
    },
  },
  {
    code: "03",
    name: "Emboscada",
    tagline: "Fortaleza central",
    description: "Una fortaleza parte la arena. Cañones y metralla cubren los cruces.",
    duration: 180,
    enemies: 8,
    pool: ["striker", "twin", "interceptor", "shotgun", "cannon"],
    bridgeNarrative: "La fortaleza alimentaba una fundición. Allí forjan lo que viene.",
    spawn: { separation: 6, clearance: 9 },
    pickup: { min: 6, max: 12 },
    difficulty: {
      health: 1,
      damage: 1,
      speed: 1,
      cooldown: 1,
      spread: 1,
      lead: 0.95,
      rage: 0.07,
      maxRage: 0.4,
    },
    walls: [
      [6, 4, 3, 3], [28, 4, 3, 3], [6, 20, 3, 3], [28, 20, 3, 3],
      [12, 8, 2, 4], [23, 8, 2, 4], [12, 15, 2, 4], [23, 15, 2, 4],
      [16, 4, 5, 2], [16, 21, 5, 2],
      [17, 11, 3, 5],
      [4, 12, 2, 3], [31, 12, 2, 3],
    ],
    theme: {
      background: 0x0d0a05,
      fog: 0x0d0a05,
      floor: [0x2a2114, 0x2e2617, 0x231b10],
      wall: [0x4a3a20, 0x534225, 0x3f311b],
      cap: 0x6a5128,
      capEmissive: 0x33240d,
      grid: 0x6e5528,
      key: 0xffe6b8,
      accent: 0xffc44d,
      dust: 0xd8b070,
    },
  },
  {
    code: "04",
    name: "Fundición",
    tagline: "Líneas de fuego",
    description: "Pasillos largos y francotiradores. Moverse en línea recta es una sentencia.",
    duration: 210,
    enemies: 10,
    pool: ["striker", "twin", "interceptor", "shotgun", "cannon", "sniper", "juggernaut"],
    bridgeNarrative: "La fundición alimenta el Núcleo. Es el último salto. No hay vuelta.",
    spawn: { separation: 5, clearance: 8 },
    pickup: { min: 6, max: 11 },
    difficulty: {
      health: 1.12,
      damage: 1.12,
      speed: 1.05,
      cooldown: 0.86,
      spread: 0.82,
      lead: 1.05,
      rage: 0.09,
      maxRage: 0.48,
    },
    walls: [
      [5, 4, 2, 7], [10, 4, 2, 7], [15, 4, 2, 7], [20, 4, 2, 7], [25, 4, 2, 7], [30, 4, 2, 7],
      [5, 16, 2, 7], [10, 16, 2, 7], [15, 16, 2, 7], [20, 16, 2, 7], [25, 16, 2, 7], [30, 16, 2, 7],
      [17, 12, 3, 3],
    ],
    theme: {
      background: 0x100507,
      fog: 0x100507,
      floor: [0x2a1218, 0x30151c, 0x230f14],
      wall: [0x4a202a, 0x55242f, 0x3f1b24],
      cap: 0x6b2b39,
      capEmissive: 0x330f18,
      grid: 0x6e2a3c,
      key: 0xffd0dc,
      accent: 0xff5d7d,
      dust: 0xd98a9c,
    },
  },
  {
    code: "05",
    name: "Núcleo",
    tagline: "Asalto final",
    description: "Dos actos: primero la oleada, después el Titán. La arena se cierra sobre ti.",
    duration: 150,
    enemies: 8,
    pool: ["striker", "drone", "twin", "interceptor"],
    spawn: { separation: 5, clearance: 7 },
    pickup: { min: 5, max: 10 },
    difficulty: {
      health: 1.25,
      damage: 1.25,
      speed: 1.1,
      cooldown: 0.76,
      spread: 0.7,
      lead: 1.15,
      rage: 0.11,
      maxRage: 0.56,
    },
    boss: TITAN,
    bossSequence: {
      phase1: {
        waves: [
          { enemies: 4, pool: ["striker", "drone", "twin", "interceptor"] },
          { enemies: 4, pool: ["striker", "drone", "twin", "interceptor"] },
        ],
        duration: 150,
      },
      entrance: {
        duration: 3,
        hitstop: 0.12,
        subtitle: "El Núcleo no se rinde. Se defiende.",
        bossBarLabel: "TITÁN",
      },
      boss: TITAN,
    },
    bridgeNarrative: "Los cinco sectores están asegurados y el Núcleo ha caído.",
    // El centro queda despejado para que el Titán descienda y el jugador pueda
    // orbitarlo por los cuatro cuadrantes, tal como pide el playbook.
    walls: [
      [4, 4, 3, 3], [30, 4, 3, 3], [4, 20, 3, 3], [30, 20, 3, 3],
      [12, 6, 2, 3], [23, 6, 2, 3], [12, 19, 2, 2], [23, 19, 2, 2],
      [16, 4, 5, 2], [16, 21, 5, 2],
      [8, 12, 2, 3], [27, 12, 2, 3],
    ],
    theme: {
      background: 0x090512,
      fog: 0x090512,
      floor: [0x1c1230, 0x211538, 0x170e28],
      wall: [0x35214f, 0x3d275b, 0x2d1c44],
      cap: 0x4d2f72,
      capEmissive: 0x22123c,
      grid: 0x4e2f7a,
      key: 0xe6d8ff,
      accent: 0xc472ff,
      dust: 0xa98ad8,
    },
  },
];

export const LEVEL_COUNT = LEVELS.length;
export const MAX_ENEMIES = Math.max(...LEVELS.map((level) => level.enemies));

export function getLevel(index) {
  return LEVELS[Math.max(0, Math.min(LEVEL_COUNT - 1, index))];
}

// Número de hostiles que hay que neutralizar en un sector. El sector final
// suma las dos oleadas y, después, el jefe. Se usa para estadísticas y HUD.
export function levelEnemyTotal(level) {
  if (!level.bossSequence) return level.enemies + (level.boss ? 1 : 0);
  const waves = level.bossSequence.phase1?.waves || [];
  const waveTotal = waves.reduce((sum, wave) => sum + (wave.enemies || 0), 0);
  return waveTotal + (level.bossSequence.boss ? 1 : 0);
}

// Etiqueta corta para el banner de sector y el selector de campaña.
export function levelEnemyLabel(level) {
  if (!level.bossSequence) return `${level.enemies} hostiles`;
  const waves = level.bossSequence.phase1?.waves?.length || 0;
  const bossName = level.bossSequence.boss?.name || "jefe";
  return `${levelEnemyTotal(level)} hostiles · ${waves} oleadas + ${bossName}`;
}

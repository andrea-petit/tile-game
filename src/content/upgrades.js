// Mejoras permanentes de campaña. Entre sector y sector el jugador elige una
// de dos opciones sorteadas de esta lista; la mejora se conserva hasta el
// final de la partida. Los efectos se acumulan si se repite una mejora.

export const UPGRADES = [
  {
    id: "hull",
    code: "VID",
    name: "Blindaje reforzado",
    description: "+30 de integridad máxima.",
    color: 0x55efff,
    apply(mods) {
      mods.maxHealth += 30;
    },
  },
  {
    id: "armor",
    code: "ARM",
    name: "Placas reactivas",
    description: "Recibes un 15 % menos de daño.",
    color: 0x8dffff,
    apply(mods) {
      mods.armor *= 0.85;
    },
  },
  {
    id: "damage",
    code: "DMG",
    name: "Núcleo sobrecargado",
    description: "+25 % de daño de proyectil.",
    color: 0xffc65c,
    apply(mods) {
      mods.damage *= 1.25;
    },
  },
  {
    id: "rate",
    code: "CAD",
    name: "Servos de recarga",
    description: "-16 % de espera entre disparos.",
    color: 0x75ffc1,
    apply(mods) {
      mods.fireRate *= 0.84;
    },
  },
  {
    id: "speed",
    code: "MOV",
    name: "Propulsores mejorados",
    description: "+15 % de velocidad de movimiento.",
    color: 0x63ffc4,
    apply(mods) {
      mods.speed *= 1.15;
    },
  },
  {
    id: "velocity",
    code: "VEL",
    name: "Munición acelerada",
    description: "+30 % de velocidad de proyectil.",
    color: 0x57a7ff,
    apply(mods) {
      mods.bulletSpeed *= 1.3;
    },
  },
  {
    id: "shield",
    code: "ESC",
    name: "Generador de escudo",
    description: "Empiezas cada sector con 60 de escudo.",
    color: 0x70f3ff,
    apply(mods) {
      mods.shieldStart += 60;
    },
  },
  {
    id: "regen",
    code: "REG",
    name: "Nanorreparación",
    description: "Regeneras 1,2 de integridad por segundo.",
    color: 0xff8ca5,
    apply(mods) {
      mods.regen += 1.2;
    },
  },
  {
    id: "magnet",
    code: "MAG",
    name: "Colector magnético",
    description: "+70 % de radio para recoger poderes.",
    color: 0xc472ff,
    apply(mods) {
      mods.pickupRadius *= 1.7;
    },
  },
];

export function createModifiers() {
  return {
    maxHealth: 0,
    damage: 1,
    fireRate: 1,
    speed: 1,
    bulletSpeed: 1,
    pickupRadius: 1,
    regen: 0,
    shieldStart: 0,
    armor: 1,
  };
}

export function computeModifiers(ids = []) {
  const mods = createModifiers();
  for (const id of ids) {
    const upgrade = upgradeById(id);
    if (upgrade) upgrade.apply(mods);
  }
  // Techos para que las acumulaciones no rompan el equilibrio ni la lectura.
  mods.fireRate = Math.max(0.5, mods.fireRate);
  mods.speed = Math.min(1.7, mods.speed);
  mods.bulletSpeed = Math.min(2.2, mods.bulletSpeed);
  mods.pickupRadius = Math.min(3, mods.pickupRadius);
  mods.armor = Math.max(0.5, mods.armor);
  return mods;
}

export function upgradeById(id) {
  return UPGRADES.find((upgrade) => upgrade.id === id) || null;
}

// Sortea `count` mejoras. Mientras queden opciones sin instalar, se priorizan
// para que cada partida descubra módulos nuevos; después se permiten stacks.
export function rollUpgrades(count = 2, owned = []) {
  const pool = [...UPGRADES];
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [pool[index], pool[swap]] = [pool[swap], pool[index]];
  }
  const ownedIds = new Set(owned);
  const fresh = pool.filter((upgrade) => !ownedIds.has(upgrade.id));
  const repeated = pool.filter((upgrade) => ownedIds.has(upgrade.id));
  return [...fresh, ...repeated].slice(0, Math.max(0, count));
}

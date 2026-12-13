// Drops de poder. Los temporales se guardan en player.buffs con su tiempo
// restante; "heal" es instantáneo y no deja buff activo.
export const POWERUPS = {
  heal: {
    id: "heal",
    name: "Reparación",
    short: "HP",
    color: 0x63ffb0,
    duration: 0,
    amount: 35,
    weight: 20,
  },
  rapid: {
    id: "rapid",
    name: "Cadencia",
    short: "RPM",
    color: 0x7bffb0,
    duration: 10,
    weight: 17,
  },
  power: {
    id: "power",
    name: "Sobrecarga",
    short: "DMG",
    color: 0xffb84d,
    duration: 12,
    weight: 15,
  },
  triple: {
    id: "triple",
    name: "Triple disparo",
    short: "x3",
    color: 0xc472ff,
    duration: 10,
    weight: 13,
  },
  shield: {
    id: "shield",
    name: "Escudo",
    short: "SHD",
    color: 0x55efff,
    duration: 7,
    weight: 14,
  },
  speed: {
    id: "speed",
    name: "Turbo",
    short: "SPD",
    color: 0x6be3ff,
    duration: 10,
    weight: 13,
  },
};

export const POWERUP_LIST = Object.values(POWERUPS);

export function randomPowerup() {
  const total = POWERUP_LIST.reduce((sum, powerup) => sum + powerup.weight, 0);
  let roll = Math.random() * total;
  for (const powerup of POWERUP_LIST) {
    roll -= powerup.weight;
    if (roll <= 0) return powerup;
  }
  return POWERUP_LIST[0];
}

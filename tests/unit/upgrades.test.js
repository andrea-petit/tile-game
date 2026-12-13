import { describe, expect, it } from "vitest";
import {
  UPGRADES,
  computeModifiers,
  createModifiers,
  rollUpgrades,
  upgradeById,
} from "../../src/content/upgrades.js";

describe("mejoras de campaña", () => {
  it("declara nueve mejoras completas", () => {
    expect(UPGRADES).toHaveLength(9);
    expect(new Set(UPGRADES.map((upgrade) => upgrade.id)).size).toBe(9);
    for (const upgrade of UPGRADES) {
      expect(upgrade.id.length).toBeGreaterThan(0);
      expect(upgrade.code).toMatch(/^[A-Z]{3}$/);
      expect(upgrade.name.length).toBeGreaterThan(0);
      expect(upgrade.description.length).toBeGreaterThan(0);
      expect(upgrade.color).toBeTypeOf("number");
      expect(upgrade.apply).toBeTypeOf("function");
    }
  });

  it("createModifiers parte de valores neutros", () => {
    expect(createModifiers()).toEqual({
      maxHealth: 0,
      damage: 1,
      fireRate: 1,
      speed: 1,
      bulletSpeed: 1,
      pickupRadius: 1,
      regen: 0,
      shieldStart: 0,
      armor: 1,
    });
  });

  it("cada mejora produce modificadores finitos", () => {
    for (const upgrade of UPGRADES) {
      const mods = createModifiers();
      upgrade.apply(mods);
      for (const value of Object.values(mods)) {
        expect(Number.isFinite(value)).toBe(true);
      }
    }
  });

  it("acumula mejoras repetidas", () => {
    const once = computeModifiers(["hull"]);
    const twice = computeModifiers(["hull", "hull"]);
    expect(once.maxHealth).toBe(30);
    expect(twice.maxHealth).toBe(60);
  });

  it("respeta los techos de seguridad", () => {
    const mods = computeModifiers([
      ...Array(20).fill("rate"),
      ...Array(20).fill("speed"),
      ...Array(20).fill("velocity"),
      ...Array(20).fill("magnet"),
      ...Array(20).fill("armor"),
    ]);
    expect(mods.fireRate).toBe(0.5);
    expect(mods.speed).toBe(1.7);
    expect(mods.bulletSpeed).toBe(2.2);
    expect(mods.pickupRadius).toBe(3);
    expect(mods.armor).toBe(0.5);
  });

  it("rollUpgrades prioriza las mejoras no instaladas", () => {
    const owned = ["hull", "armor", "damage", "rate", "speed", "velocity", "shield", "regen"];
    const result = rollUpgrades(1, owned);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("magnet");
  });

  it("rollUpgrades devuelve opciones únicas", () => {
    const result = rollUpgrades(2, []);
    expect(result).toHaveLength(2);
    expect(new Set(result.map((upgrade) => upgrade.id)).size).toBe(2);
  });

  it("upgradeById resuelve ids conocidos y desconocidos", () => {
    expect(upgradeById("hull")?.name).toBe("Blindaje reforzado");
    expect(upgradeById("no-existe")).toBeNull();
  });
});

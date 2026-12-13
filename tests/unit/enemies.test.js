import { describe, expect, it, vi } from "vitest";
import {
  ENEMY_TYPES,
  buildBossProfile,
  enemyById,
  pickEnemyProfiles,
  tuneProfile,
} from "../../src/content/enemies.js";

describe("arquetipos enemigos", () => {
  it("tiene ocho arquetipos con ids únicos", () => {
    expect(ENEMY_TYPES).toHaveLength(8);
    expect(new Set(ENEMY_TYPES.map((enemy) => enemy.id)).size).toBe(8);
  });

  it("declara estadísticas y pesos válidos", () => {
    for (const enemy of ENEMY_TYPES) {
      expect(enemy.health).toBeGreaterThan(0);
      expect(enemy.speed).toBeGreaterThan(0);
      expect(enemy.radius).toBeGreaterThan(0);
      expect(enemy.damage).toBeGreaterThan(0);
      expect(enemy.bulletSpeed).toBeGreaterThan(0);
      expect(enemy.burst).toBeGreaterThanOrEqual(1);
      expect(enemy.weight).toBeGreaterThan(0);
      expect(enemy.cooldownMax).toBeGreaterThanOrEqual(enemy.cooldownMin);
      expect(enemy.range).toBeGreaterThan(0);
      expect(enemy.vision).toBeGreaterThan(0);
    }
  });

  it("tuneProfile aplica multiplicadores sin mutar el original", () => {
    const base = ENEMY_TYPES[0];
    const tuned = tuneProfile(base, {
      health: 2,
      damage: 3,
      speed: 0.5,
      cooldown: 0.25,
      spread: 0.5,
    });

    expect(tuned).not.toBe(base);
    expect(base.health).toBe(ENEMY_TYPES[0].health);
    expect(tuned.health).toBe(base.health * 2);
    expect(tuned.damage).toBe(base.damage * 3);
    expect(tuned.speed).toBe(base.speed * 0.5);
    expect(tuned.cooldownMin).toBe(base.cooldownMin * 0.25);
    expect(tuned.cooldownMax).toBe(base.cooldownMax * 0.25);
    expect(tuned.spread).toBe(base.spread * 0.5);
  });

  it("tuneProfile usa 1 cuando faltan multiplicadores", () => {
    const base = ENEMY_TYPES[0];
    const tuned = tuneProfile(base, {});
    expect(tuned.health).toBe(base.health);
    expect(tuned.damage).toBe(base.damage);
  });

  it("reparte arquetipos distintos antes de repetir", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const profiles = pickEnemyProfiles(3, ["striker", "twin", "drone"]);
    expect(profiles).toHaveLength(3);
    expect(new Set(profiles.map((profile) => profile.id)).size).toBe(3);
  });

  it("repite arquetipos cuando se piden más que el pool", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const profiles = pickEnemyProfiles(4, ["striker"]);
    expect(profiles).toHaveLength(4);
    expect(profiles.every((profile) => profile.id === "striker")).toBe(true);
  });

  it("sin lista permitida usa todos los arquetipos", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999);
    const profiles = pickEnemyProfiles(2);
    expect(profiles).toHaveLength(2);
    for (const profile of profiles) {
      expect(ENEMY_TYPES).toContain(profile);
    }
  });

  it("encuentra arquetipos por id y cae en el primero si no existe", () => {
    expect(enemyById("juggernaut").name).toBe("Coloso");
    expect(enemyById("no-existe")).toBe(ENEMY_TYPES[0]);
  });

  it("construye un jefe con vida de 6-8× el Coloso ya ajustado", () => {
    const base = tuneProfile(enemyById("juggernaut"), { health: 1.25 });
    const boss = buildBossProfile(enemyById("juggernaut"), {
      name: "Titán",
      health: 7,
      scale: 1.4,
      damage: 1.5,
      speed: 0.9,
      color: 0xff3c78,
    }, { health: 1.25 });
    expect(boss.name).toBe("Titán");
    expect(boss.health).toBe(base.health * 7);
    expect(boss.health / base.health).toBeGreaterThanOrEqual(6);
    expect(boss.health / base.health).toBeLessThanOrEqual(8);
    expect(boss.scale).toBeCloseTo(base.scale * 1.4);
    expect(boss.radius).toBeCloseTo(base.radius * 1.4);
    expect(boss.damage).toBe(base.damage * 1.5);
    expect(boss.speed).toBe(base.speed * 0.9);
    expect(boss.color).toBe(0xff3c78);
  });
});

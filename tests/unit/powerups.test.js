import { describe, expect, it, vi } from "vitest";
import { POWERUPS, POWERUP_LIST, randomPowerup } from "../../src/content/powerups.js";

describe("drops de poder", () => {
  it("declara seis tipos con pesos válidos", () => {
    expect(POWERUP_LIST).toHaveLength(6);
    expect(new Set(POWERUP_LIST.map((powerup) => powerup.id)).size).toBe(6);
    for (const powerup of POWERUP_LIST) {
      expect(powerup.name.length).toBeGreaterThan(0);
      expect(powerup.short.length).toBeGreaterThan(0);
      expect(powerup.color).toBeTypeOf("number");
      expect(powerup.weight).toBeGreaterThan(0);
      expect(powerup.duration).toBeGreaterThanOrEqual(0);
    }
  });

  it("incluye la reparación instantánea", () => {
    expect(POWERUPS.heal.duration).toBe(0);
    expect(POWERUPS.heal.amount).toBe(35);
  });

  it("randomPowerup devuelve un poder del catálogo", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(randomPowerup()).toBe(POWERUPS.heal);
  });

  it("randomPowerup respeta el último tramo de la tabla", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999999);
    expect(randomPowerup()).toBe(POWERUPS.speed);
  });
});

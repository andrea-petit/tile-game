import { describe, expect, it } from "vitest";
import { ENEMY_TYPES } from "../../src/content/enemies.js";
import {
  LEVELS,
  LEVEL_COUNT,
  MAX_ENEMIES,
  getLevel,
  levelEnemyLabel,
  levelEnemyTotal,
} from "../../src/content/levels.js";

const ENEMY_IDS = new Set(ENEMY_TYPES.map((enemy) => enemy.id));
const COLS = 37;
const ROWS = 27;

describe("campaña", () => {
  it("declara cinco sectores con códigos únicos", () => {
    expect(LEVEL_COUNT).toBe(5);
    expect(new Set(LEVELS.map((level) => level.code)).size).toBe(LEVEL_COUNT);
  });

  it("cada sector incluye los campos obligatorios", () => {
    for (const level of LEVELS) {
      expect(level.code).toMatch(/^\d{2}$/);
      expect(level.name.length).toBeGreaterThan(0);
      expect(level.tagline.length).toBeGreaterThan(0);
      expect(level.description.length).toBeGreaterThan(0);
      expect(level.duration).toBeGreaterThan(0);
      expect(level.enemies).toBeGreaterThan(0);
      expect(Array.isArray(level.pool)).toBe(true);
      expect(level.spawn.separation).toBeGreaterThan(0);
      expect(level.spawn.clearance).toBeGreaterThan(0);
      expect(level.pickup.min).toBeGreaterThan(0);
      expect(level.pickup.max).toBeGreaterThanOrEqual(level.pickup.min);
      expect(level.walls.length).toBeGreaterThan(0);
      expect(level.theme.accent).toBeTypeOf("number");
    }
  });

  it("mantiene todos los muros dentro de la rejilla 37×27", () => {
    for (const level of LEVELS) {
      for (const [col, row, width, height] of level.walls) {
        expect(col).toBeGreaterThanOrEqual(0);
        expect(row).toBeGreaterThanOrEqual(0);
        expect(width).toBeGreaterThan(0);
        expect(height).toBeGreaterThan(0);
        expect(col + width).toBeLessThanOrEqual(COLS);
        expect(row + height).toBeLessThanOrEqual(ROWS);
      }
    }
  });

  it("solo usa arquetipos existentes en los pools", () => {
    for (const level of LEVELS) {
      for (const id of level.pool) {
        expect(ENEMY_IDS.has(id)).toBe(true);
      }
    }
  });

  it("aplica multiplicadores de dificultad positivos", () => {
    for (const level of LEVELS) {
      for (const key of ["health", "damage", "speed", "cooldown", "spread", "lead"]) {
        expect(level.difficulty[key]).toBeGreaterThan(0);
      }
      expect(level.difficulty.rage).toBeGreaterThanOrEqual(0);
      expect(level.difficulty.maxRage).toBeGreaterThanOrEqual(level.difficulty.rage);
    }
  });

  it("reserva el jefe para el último sector", () => {
    const bosses = LEVELS.filter((level) => level.boss);
    expect(bosses).toHaveLength(1);
    expect(bosses[0]).toBe(LEVELS[LEVELS.length - 1]);
    expect(bosses[0].boss.name).toBe("Titán");
  });

  it("estructura el sector 05 en dos actos con básicos y después el Titán", () => {
    const final = LEVELS[LEVELS.length - 1];
    const sequence = final.bossSequence;
    expect(sequence).toBeTruthy();
    expect(final.enemies).toBe(8);
    expect(final.duration).toBe(150);
    expect(sequence.phase1.waves).toHaveLength(2);
    expect(sequence.phase1.waves.map((wave) => wave.enemies)).toEqual([4, 4]);
    const basics = new Set(["striker", "drone", "twin", "interceptor"]);
    for (const wave of sequence.phase1.waves) {
      for (const id of wave.pool) expect(basics.has(id)).toBe(true);
    }
    expect(sequence.phase1.duration).toBe(150);
    expect(sequence.entrance.duration).toBeLessThanOrEqual(3);
    expect(sequence.entrance.hitstop).toBeGreaterThan(0);
    expect(sequence.boss).toBe(final.boss);
    expect(sequence.boss.health).toBeGreaterThanOrEqual(6);
    expect(sequence.boss.health).toBeLessThanOrEqual(8);
    expect(sequence.boss.duration).toBeGreaterThan(0);
  });

  it("cuenta las dos oleadas y el jefe para las estadísticas", () => {
    const final = LEVELS[LEVELS.length - 1];
    expect(levelEnemyTotal(final)).toBe(9);
    expect(levelEnemyLabel(final)).toContain("2 oleadas");
    expect(levelEnemyLabel(final)).toContain("Titán");
    expect(levelEnemyTotal(LEVELS[0])).toBe(4);
  });

  it("cada transición declara su latido narrativo", () => {
    for (const level of LEVELS) {
      expect(level.bridgeNarrative.length).toBeGreaterThan(10);
    }
  });

  it("MAX_ENEMIES coincide con el máximo de la campaña", () => {
    expect(MAX_ENEMIES).toBe(Math.max(...LEVELS.map((level) => level.enemies)));
    expect(MAX_ENEMIES).toBe(10);
  });

  it("getLevel acota índices fuera de rango", () => {
    expect(getLevel(-10)).toBe(LEVELS[0]);
    expect(getLevel(999)).toBe(LEVELS[LEVELS.length - 1]);
  });
});

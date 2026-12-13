import { describe, expect, it } from "vitest";
import {
  COMBO_MAX,
  COMBO_WINDOW,
  HIT_POINTS,
  accuracy,
  comboAfterKill,
  killPoints,
  sectorBonus,
} from "../../src/simulation/scoring.js";

describe("puntuación", () => {
  it("mantiene las constantes de diseño", () => {
    expect(COMBO_MAX).toBe(5);
    expect(COMBO_WINDOW).toBe(8);
    expect(HIT_POINTS).toBe(10);
  });

  it("inicia el combo en 1 y lo incrementa hasta 5", () => {
    expect(comboAfterKill(0, 0)).toBe(1);
    expect(comboAfterKill(2, 5)).toBe(3);
    expect(comboAfterKill(4, 5)).toBe(5);
    expect(comboAfterKill(5, 5)).toBe(5);
  });

  it("reinicia el combo si la ventana expiró", () => {
    expect(comboAfterKill(5, 0)).toBe(1);
    expect(comboAfterKill(3, -1)).toBe(1);
  });

  it("calcula puntos por baja con combo", () => {
    expect(killPoints(1)).toBe(100);
    expect(killPoints(3)).toBe(300);
    expect(killPoints(5)).toBe(500);
    expect(killPoints(0)).toBe(100);
  });

  it("calcula el bonus de sector por tiempo e integridad", () => {
    expect(sectorBonus(0, 100)).toBe(200);
    expect(sectorBonus(10.1, 50)).toBe(155);
    expect(sectorBonus(10, 0)).toBe(50);
  });

  it("acota valores negativos del bonus", () => {
    expect(sectorBonus(-10, -20)).toBe(0);
  });

  it("calcula precisión acotada a 100", () => {
    expect(accuracy(0, 0)).toBe(0);
    expect(accuracy(1, 3)).toBe(33);
    expect(accuracy(5, 3)).toBe(100);
  });
});

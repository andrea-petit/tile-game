import { beforeEach, describe, expect, it } from "vitest";
import {
  STORAGE_CAMPAIGN,
  STORAGE_SCORES,
  bestScore,
  formatTime,
  loadCampaign,
  loadScores,
  safeGet,
  safeSet,
  saveCampaign,
  saveScores,
} from "../../src/core/storage.js";
import { LEVEL_COUNT } from "../../src/content/levels.js";

describe("persistencia y formato", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("formatea segundos como mm:ss", () => {
    expect(formatTime(0)).toBe("00:00");
    expect(formatTime(59.1)).toBe("01:00");
    expect(formatTime(60)).toBe("01:00");
    expect(formatTime(125)).toBe("02:05");
    expect(formatTime(-5)).toBe("00:00");
  });

  it("safeGet/safeSet toleran el almacenamiento", () => {
    safeSet("triada.test", "ok");
    expect(safeGet("triada.test")).toBe("ok");
  });

  it("loadScores devuelve [] ante datos corruptos", () => {
    localStorage.setItem(STORAGE_SCORES, "no-json");
    expect(loadScores()).toEqual([]);
    localStorage.setItem(STORAGE_SCORES, JSON.stringify({ not: "array" }));
    expect(loadScores()).toEqual([]);
  });

  it("loadScores filtra y normaliza entradas", () => {
    localStorage.setItem(STORAGE_SCORES, JSON.stringify([
      { name: "Nova", score: 123.7, kills: -5, time: -1, sector: 0, campaign: 1, date: "2026-01-01" },
      { name: "Sin score" },
      null,
      { name: 123, score: 10 },
    ]));

    const scores = loadScores();
    expect(scores).toHaveLength(1);
    expect(scores[0]).toMatchObject({
      name: "Nova",
      score: 124,
      kills: 0,
      time: 0,
      sector: 1,
      campaign: true,
    });
  });

  it("loadScores limita el nickname a 14 caracteres", () => {
    localStorage.setItem(STORAGE_SCORES, JSON.stringify([
      { name: "UnNicknameDemasiadoLargo", score: 1 },
    ]));
    expect(loadScores()[0].name).toHaveLength(14);
  });

  it("saveScores conserva como máximo 50 partidas", () => {
    const scores = Array.from({ length: 60 }, (_, index) => ({
      id: String(index),
      name: `P${index}`,
      score: index,
    }));
    saveScores(scores);
    expect(loadScores()).toHaveLength(50);
  });

  it("bestScore devuelve la mejor marca o 0", () => {
    expect(bestScore()).toBe(0);
    saveScores([{ id: "a", name: "A", score: 10 }, { id: "b", name: "B", score: 90 }]);
    expect(bestScore()).toBe(90);
  });

  it("loadCampaign acota y normaliza el progreso", () => {
    localStorage.setItem(STORAGE_CAMPAIGN, "no-json");
    expect(loadCampaign()).toEqual({ unlocked: 1, bestSector: 0 });

    localStorage.setItem(STORAGE_CAMPAIGN, JSON.stringify({ unlocked: 99, bestSector: 99 }));
    expect(loadCampaign()).toEqual({ unlocked: LEVEL_COUNT, bestSector: LEVEL_COUNT });
  });

  it("saveCampaign persiste el progreso acotado", () => {
    saveCampaign({ unlocked: 3, bestSector: 2 });
    expect(loadCampaign()).toEqual({ unlocked: 3, bestSector: 2 });
    saveCampaign({ unlocked: -1, bestSector: -5 });
    expect(loadCampaign()).toEqual({ unlocked: 1, bestSector: 0 });
  });
});

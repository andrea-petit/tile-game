import { LEVEL_COUNT } from "../content/levels.js";

// Claves versionadas: cualquier cambio de forma exige migración de lectura.
export const STORAGE_SCORES = "triada.scores.v1";
export const STORAGE_NAME = "triada.nickname";
export const STORAGE_SOUND = "triada.sound";
export const STORAGE_CAMPAIGN = "triada.campaign.v1";

export function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // La partida continúa aunque el navegador bloquee el almacenamiento.
  }
}

export function loadScores() {
  try {
    const parsed = JSON.parse(safeGet(STORAGE_SCORES) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry) => entry && typeof entry.name === "string" && Number.isFinite(entry.score))
      .map((entry) => ({
        id: String(entry.id || ""),
        name: entry.name.slice(0, 14),
        score: Math.max(0, Math.round(entry.score)),
        kills: Math.max(0, Math.min(999, Number(entry.kills) || 0)),
        time: Math.max(0, Number(entry.time) || 0),
        result: String(entry.result || "defeat"),
        sector: Math.max(1, Math.min(99, Number(entry.sector) || 1)),
        campaign: Boolean(entry.campaign),
        date: String(entry.date || ""),
      }));
  } catch {
    return [];
  }
}

export function saveScores(scores) {
  safeSet(STORAGE_SCORES, JSON.stringify(scores.slice(0, 50)));
}

export function bestScore() {
  return loadScores().reduce((best, entry) => Math.max(best, entry.score), 0);
}

// Progreso de campaña: cuántos sectores ha desbloqueado el piloto.
export function loadCampaign() {
  try {
    const parsed = JSON.parse(safeGet(STORAGE_CAMPAIGN) || "{}");
    const unlocked = Math.max(1, Math.min(LEVEL_COUNT, Number(parsed.unlocked) || 1));
    const bestSector = Math.max(0, Math.min(LEVEL_COUNT, Number(parsed.bestSector) || 0));
    return { unlocked, bestSector };
  } catch {
    return { unlocked: 1, bestSector: 0 };
  }
}

export function saveCampaign(progress) {
  safeSet(STORAGE_CAMPAIGN, JSON.stringify({
    unlocked: Math.max(1, Math.min(LEVEL_COUNT, Number(progress.unlocked) || 1)),
    bestSector: Math.max(0, Math.min(LEVEL_COUNT, Number(progress.bestSector) || 0)),
  }));
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(whole / 60);
  return `${String(minutes).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
}

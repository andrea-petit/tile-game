import {
  STORAGE_CAMPAIGN,
  STORAGE_NAME,
  STORAGE_SCORES,
  STORAGE_SOUND,
  bestScore,
  formatTime,
  loadCampaign,
  loadScores,
  safeGet,
  safeSet,
  saveCampaign,
  saveScores,
} from "./core/storage.js";

export {
  STORAGE_CAMPAIGN,
  STORAGE_NAME,
  STORAGE_SCORES,
  STORAGE_SOUND,
  bestScore,
  formatTime,
  loadCampaign,
  loadScores,
  safeGet,
  safeSet,
  saveCampaign,
  saveScores,
};

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export const GAME_DURATION = 300;
export const numberFormat = new Intl.NumberFormat("es-ES");
export const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const coarsePointer = window.matchMedia("(pointer: coarse)").matches;

const deviceMemory = Number(navigator.deviceMemory) || 8;
const hardwareConcurrency = Number(navigator.hardwareConcurrency) || 8;
export const mobileDevice = coarsePointer
  || /Android|iPhone|iPad|iPod|Mobile|Silk/i.test(navigator.userAgent || "");

// Equipos que no deberían pagar bloom, materiales físicos ni luces extra.
// Safari no expone deviceMemory (queda en 8), así que un iPhone moderno no cae aquí.
export const lowPowerDevice = deviceMemory <= 2
  || hardwareConcurrency <= 2
  || (mobileDevice && deviceMemory <= 4 && hardwareConcurrency <= 4);

// Techo de resolución de render. La calidad se ajusta además en tiempo real.
const tierPixelRatio = lowPowerDevice ? 1 : coarsePointer ? 1.25 : 1.5;
export const MAX_PIXEL_RATIO = Math.min(window.devicePixelRatio || 1, tierPixelRatio);

if (lowPowerDevice) document.body.classList.add("perf-low");
else if (mobileDevice) document.body.classList.add("perf-mobile");

export const ui = {
  start: $("#start-screen"),
  hud: $("#game-hud"),
  pause: $("#pause-screen"),
  results: $("#results-screen"),
  form: $("#nickname-form"),
  nickname: $("#nickname"),
  nicknameError: $("#nickname-error"),
  menuBest: $("#menu-best-score"),
  hudNickname: $("#hud-nickname"),
  hudBest: $("#hud-best-score"),
  score: $("#game-score"),
  combo: $("#combo-label"),
  timer: $("#game-timer"),
  timerPanel: $("#timer-panel"),
  timerProgress: $("#timer-progress"),
  health: $("#health-value"),
  healthPanel: $(".health-panel"),
  healthProgress: $("#health-progress"),
  healthStatus: $("#health-status"),
  enemyCount: $("#enemy-count"),
  enemyPips: $$("#enemy-pips span"),
  enemyTotal: $("#enemy-total"),
  hostileStatus: $("#hostile-status"),
  eventFeed: $("#event-feed"),
  minimap: $("#minimap"),
  soundButton: $("#sound-button"),
  damageFlash: $("#damage-flash"),
  resultEyebrow: $("#result-eyebrow"),
  resultTitle: $("#result-title"),
  resultSubtitle: $("#result-subtitle"),
  resultRank: $("#result-rank strong"),
  finalScore: $("#final-score"),
  previousScore: $("#previous-score"),
  comparisonScore: $("#comparison-score"),
  comparisonText: $("#comparison-text"),
  recordBadge: $("#record-badge"),
  statKills: $("#stat-kills"),
  statAccuracy: $("#stat-accuracy"),
  statTime: $("#stat-time"),
  leaderboard: $("#leaderboard"),
  quitDialog: $("#quit-dialog"),
  buffStrip: $("#buff-strip"),
  sectorLabel: $("#hud-sector"),
  sectorSelect: $("#sector-select"),
  sectorSelectLabel: $("#sector-select-label"),
  sectorBanner: $("#sector-banner"),
  sectorBannerCode: $("#sector-banner-code"),
  sectorBannerName: $("#sector-banner-name"),
  sectorBannerMeta: $("#sector-banner-meta"),
  sectorClear: $("#sector-clear"),
  sectorClearEyebrow: $("#sector-clear-eyebrow"),
  sectorClearTitle: $("#sector-clear-title"),
  sectorClearStats: $("#sector-clear-stats"),
  bridgeNarrative: $("#bridge-narrative"),
  nextSectorButton: $("#next-sector-button"),
  bossBar: $("#boss-bar"),
  bossBarLabel: $("#boss-bar-label"),
  bossBarPhase: $("#boss-bar-phase"),
  bossProgress: $("#boss-progress"),
  bossAnnounce: $("#boss-announce"),
  bossAnnounceTitle: $("#boss-announce-title"),
  bossAnnounceText: $("#boss-announce-text"),
  hostilePanel: $(".hostile-panel"),
  retryButton: $("#retry-button"),
  upgradeOptions: $("#upgrade-options"),
  upgradeLoadout: $("#upgrade-loadout"),
  upgradeHint: $("#upgrade-hint"),
  campaignCongrats: $("#campaign-congrats"),
  campaignCongratsName: $("#campaign-congrats-name"),
  specEnemies: $("#spec-enemies"),
  specDuration: $("#spec-duration"),
  startButton: $("#start-button"),
};

// Los indicadores de hostiles se reconstruyen en cada sector.
export function configureEnemyPips(count) {
  const container = $("#enemy-pips");
  if (!container) return;
  container.replaceChildren(
    ...Array.from({ length: count }, () => document.createElement("span")),
  );
  ui.enemyPips = [...container.children];
  if (ui.enemyTotal) ui.enemyTotal.textContent = `/${count}`;
}
ui.enemyPips = [];

export function setText(element, value) {
  const text = String(value);
  if (element.textContent !== text) element.textContent = text;
}
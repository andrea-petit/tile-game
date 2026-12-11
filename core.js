export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export const GAME_DURATION = 300;
export const ENEMY_TOTAL = 7;
export const STORAGE_SCORES = "triada.scores.v1";
export const STORAGE_NAME = "triada.nickname";
export const STORAGE_SOUND = "triada.sound";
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
};

// Los indicadores de hostiles se generan según el total real de la partida.
const enemyPipContainer = $("#enemy-pips");
if (enemyPipContainer) {
  enemyPipContainer.replaceChildren(
    ...Array.from({ length: ENEMY_TOTAL }, () => document.createElement("span")),
  );
  ui.enemyPips = [...enemyPipContainer.children];
}
if (ui.enemyTotal) ui.enemyTotal.textContent = `/${ENEMY_TOTAL}`;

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
        kills: Math.max(0, Math.min(ENEMY_TOTAL, Number(entry.kills) || 0)),
        time: Math.max(0, Number(entry.time) || 0),
        result: String(entry.result || "defeat"),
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

export function formatTime(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(whole / 60);
  return `${String(minutes).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
}

export function setText(element, value) {
  const text = String(value);
  if (element.textContent !== text) element.textContent = text;
}
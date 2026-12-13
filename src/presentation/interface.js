import {
  GAME_DURATION,
  formatTime,
  loadScores,
  numberFormat,
  saveScores,
  setText,
  ui,
} from "../core.js";
import { LEVEL_COUNT } from "../content/levels.js";
import { COLS, ROWS, HALF_D, HALF_W, grid, onMapBuilt } from "../world.js";
import { POWERUPS } from "../content/powerups.js";
import { accuracy } from "../simulation/scoring.js";

export function showEvent(text, danger = false) {
  const item = document.createElement("div");
  item.className = `event-item${danger ? " is-danger" : ""}`;
  item.textContent = text;
  ui.eventFeed.append(item);
  while (ui.eventFeed.children.length > 3) ui.eventFeed.firstElementChild.remove();
  window.setTimeout(() => item.remove(), 2700);
}

export function showBossAnnounce(title, subtitle = "") {
  if (!ui.bossAnnounce) return;
  setText(ui.bossAnnounceTitle, title);
  setText(ui.bossAnnounceText, subtitle);
  ui.bossAnnounce.classList.remove("is-visible");
  void ui.bossAnnounce.offsetWidth;
  ui.bossAnnounce.hidden = false;
  ui.bossAnnounce.classList.add("is-visible");
}

export function hideBossAnnounce() {
  if (!ui.bossAnnounce) return;
  ui.bossAnnounce.classList.remove("is-visible");
  ui.bossAnnounce.hidden = true;
}

let buffSignature = "";

function renderBuffs(player) {
  if (!ui.buffStrip) return;
  const active = [];
  for (const key of Object.keys(player?.buffs || {})) {
    const remaining = player.buffs[key];
    if (remaining <= 0) continue;
    const powerup = POWERUPS[key];
    if (powerup) active.push({ powerup, remaining });
  }
  // Solo se reconstruye el DOM cuando cambia el segundo visible de algún buff.
  const signature = active
    .map(({ powerup, remaining }) => `${powerup.id}:${Math.ceil(remaining)}`)
    .join("|");
  if (signature === buffSignature) return;
  buffSignature = signature;

  const fragment = document.createDocumentFragment();
  for (const { powerup, remaining } of active) {
    const chip = document.createElement("span");
    chip.className = "buff-chip";
    chip.style.setProperty(
      "--buff-color",
      `#${powerup.color.toString(16).padStart(6, "0")}`,
    );
    const dot = document.createElement("i");
    dot.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.textContent = powerup.name;
    const time = document.createElement("b");
    time.textContent = `${Math.ceil(remaining)}s`;
    chip.append(dot, label, time);
    fragment.append(chip);
  }
  ui.buffStrip.replaceChildren(fragment);
}

export function updateHUD(state) {
  const {
    player,
    enemies,
    score,
    runBest,
    combo,
    comboTimer,
    remaining,
    duration = GAME_DURATION,
    boss = null,
    bossPhase = 0,
    showBossBar = false,
    phase = "standard",
    waveIndex = 0,
    waveCount = 0,
    bossLabel = "",
    bossPhases = [],
  } = state;
  if (!player) return;
  setText(ui.score, numberFormat.format(score));
  setText(ui.hudBest, numberFormat.format(Math.max(runBest, score)));
  setText(ui.timer, formatTime(remaining));
  const remainingWhole = Math.ceil(remaining);
  ui.timerPanel.setAttribute(
    "aria-label",
    `${Math.floor(remainingWhole / 60)} minutos y ${remainingWhole % 60} segundos restantes`,
  );
  ui.timerProgress.style.transform = `scaleX(${Math.max(0, remaining / duration)})`;
  ui.timerPanel.classList.toggle("is-danger", remaining <= 30);
  const healthRatio = player.health / (player.maxHealth || 100);
  setText(ui.health, Math.ceil(player.health));
  ui.healthProgress.style.transform = `scaleX(${Math.max(0, healthRatio)})`;
  ui.healthPanel.classList.toggle("is-low", healthRatio <= 0.3);
  setText(
    ui.healthStatus,
    player.health <= 0
      ? "Núcleo destruido"
      : healthRatio <= 0.3
        ? "Integridad crítica"
        : healthRatio <= 0.65
          ? "Daño moderado"
          : "Sistemas estables",
  );
  renderBuffs(player);

  let alive = 0;
  for (const enemy of enemies) if (enemy.alive) alive += 1;
  for (let index = 0; index < ui.enemyPips.length; index += 1) {
    const isAlive = Boolean(enemies[index]?.alive);
    ui.enemyPips[index].classList.toggle("is-destroyed", !isAlive);
  }
  setText(ui.enemyCount, alive);

  const bossVisible = Boolean(showBossBar && boss?.alive);
  const bossMode = bossVisible || phase === "boss_entrance" || phase === "boss_fight";
  ui.hostilePanel?.classList.toggle("is-boss", bossMode);
  if (ui.bossBar) {
    ui.bossBar.hidden = !bossVisible;
    if (bossVisible) {
      const bossRatio = Math.max(0, Math.min(1, boss.health / (boss.maxHealth || 1)));
      ui.bossProgress.style.transform = `scaleX(${bossRatio})`;
      setText(ui.bossBarLabel, bossLabel || boss.profile?.name || "Titán");
      const phaseIndex = Math.max(0, Math.min(bossPhase, Math.max(0, bossPhases.length - 1)));
      setText(ui.bossBarPhase, `FASE ${["I", "II", "III", "IV", "V"][phaseIndex] || phaseIndex + 1}`);
      ui.bossBar.dataset.phase = String(bossPhase);
      ui.bossBar.classList.toggle("is-critical", bossRatio <= 0.33);
    }
  }

  let hostileStatus;
  if (phase === "boss_entrance") {
    hostileStatus = "Anomalía en el Núcleo";
  } else if (phase === "boss_fight") {
    hostileStatus = "Duelo contra el Titán";
  } else if (phase === "boss_phase1") {
    const wave = Math.min(waveIndex + 1, Math.max(1, waveCount));
    hostileStatus = alive === 0
      ? `Oleada ${wave}/${waveCount || 1} despejada`
      : `Oleada ${wave}/${waveCount || 1} · ${alive === 1 ? "una señal" : `${numberFormat.format(alive)} señales`}`;
  } else {
    hostileStatus = alive === 0
      ? "Arena despejada"
      : alive === 1
        ? "Una señal hostil"
        : `${numberFormat.format(alive)} señales activas`;
  }
  setText(ui.hostileStatus, hostileStatus);
  ui.combo.classList.toggle("is-active", combo > 1 && comboTimer > 0);
  setText(ui.combo, `Combo ×${Math.max(1, combo)}`);
}

function createScoreEntry({ nickname, score, kills, elapsed, reason, sector = 1, campaignComplete = false }) {
  return {
    id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
    name: nickname,
    score,
    kills,
    time: Math.floor(elapsed),
    result: reason,
    sector,
    campaign: campaignComplete,
    date: new Date().toISOString(),
  };
}

function populateLeaderboard(scores, currentId, currentRank) {
  ui.leaderboard.replaceChildren();
  const fragment = document.createDocumentFragment();
  const visible = scores.slice(0, 5);
  if (currentRank > 5) visible.push(scores[currentRank - 1]);

  visible.forEach((entry) => {
    const item = document.createElement("li");
    if (entry.id === currentId) {
      item.classList.add("is-current");
      if (currentRank > 5) item.dataset.rank = String(currentRank).padStart(2, "0");
    }
    const cell = document.createElement("span");
    cell.className = "player-cell";
    const name = document.createElement("span");
    name.className = "player-name";
    name.setAttribute("translate", "no");
    name.textContent = entry.name;
    const sector = document.createElement("small");
    sector.className = "player-sector";
    sector.textContent = `S${String(entry.sector || 1).padStart(2, "0")}`;
    cell.append(name, sector);
    const points = document.createElement("strong");
    points.textContent = numberFormat.format(entry.score);
    item.append(cell, points);
    fragment.append(item);
  });
  ui.leaderboard.append(fragment);
}

export function recordRun(run) {
  const scoresBefore = loadScores();
  const personalScores = scoresBefore.filter(
    (entry) => entry.name.toLocaleLowerCase("es") === run.nickname.toLocaleLowerCase("es"),
  );
  const previousBest = personalScores.length
    ? Math.max(...personalScores.map((entry) => entry.score))
    : null;
  const entry = createScoreEntry(run);
  const scores = [...scoresBefore, entry].sort(
    (a, b) => b.score - a.score || a.time - b.time || a.date.localeCompare(b.date),
  );
  const rank = scores.findIndex((item) => item.id === entry.id) + 1;
  saveScores(scores);

  const sectorName = run.sectorName || `Sector ${String(run.sector || 1).padStart(2, "0")}`;
  const enemyTotal = Math.max(1, run.enemyTotal || run.kills || 1);
  const copy = run.campaignComplete
    ? [
      "Campaña completada",
      "Protocolo asegurado",
      `Has despejado los ${LEVEL_COUNT} sectores de TRIADA. Puntuación total: ${numberFormat.format(run.score)}.`,
    ]
    : {
      victory: ["Misión cumplida", "Arena asegurada", `Los ${enemyTotal} hostiles del ${sectorName} han sido neutralizados.`],
      defeat: ["Unidad fuera de combate", `${sectorName} perdido`, `Caíste en el ${sectorName}. Ajusta la estrategia y vuelve a intentarlo.`],
      time: ["Tiempo agotado", `${sectorName} sin despejar`, `Neutralizaste ${run.kills} de ${enemyTotal} hostiles antes del cierre.`],
    }[run.reason];

  setText(ui.resultEyebrow, copy[0]);
  setText(ui.resultTitle, copy[1]);
  setText(ui.resultSubtitle, copy[2]);
  if (ui.campaignCongrats) {
    ui.campaignCongrats.hidden = !run.campaignComplete;
    if (run.campaignComplete) setText(ui.campaignCongratsName, run.nickname);
  }
  setText(ui.resultRank, `#${rank}`);
  setText(ui.finalScore, numberFormat.format(run.score));
  setText(ui.previousScore, previousBest === null ? "—" : numberFormat.format(previousBest));
  setText(ui.comparisonScore, numberFormat.format(run.score));
  setText(ui.statKills, `${run.kills}/${enemyTotal}`);
  setText(
    ui.statAccuracy,
    `${accuracy(run.hits, run.shots)}%`,
  );
  const elapsedSeconds = Math.max(0, Math.floor(run.elapsed));
  setText(
    ui.statTime,
    `${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(elapsedSeconds % 60).padStart(2, "0")}`,
  );

  const isRecord = previousBest === null || run.score > previousBest;
  ui.recordBadge.hidden = !isRecord;
  if (previousBest === null) {
    setText(ui.comparisonText, `Primera marca registrada para ${run.nickname}.`);
  } else if (run.score > previousBest) {
    setText(
      ui.comparisonText,
      `Superaste tu mejor marca por ${numberFormat.format(run.score - previousBest)} puntos.`,
    );
  } else if (run.score === previousBest) {
    setText(ui.comparisonText, "Igualaste exactamente tu mejor marca personal.");
  } else {
    setText(
      ui.comparisonText,
      `Te faltaron ${numberFormat.format(previousBest - run.score)} puntos para igualar tu récord personal.`,
    );
  }
  populateLeaderboard(scores, entry.id, rank);
  return { rank, previousBest };
}

const minimapContext = ui.minimap.getContext("2d");
const minimapUnderlay = document.createElement("canvas");
minimapUnderlay.width = ui.minimap.width;
minimapUnderlay.height = ui.minimap.height;

function buildMinimapUnderlay() {
  const context = minimapUnderlay.getContext("2d");
  const cellWidth = minimapUnderlay.width / COLS;
  const cellHeight = minimapUnderlay.height / ROWS;
  context.fillStyle = "#08131e";
  context.fillRect(0, 0, minimapUnderlay.width, minimapUnderlay.height);
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      context.fillStyle = grid[row][col]
        ? "#36505f"
        : (row + col) % 2
          ? "#102331"
          : "#0e202d";
      context.fillRect(
        col * cellWidth,
        row * cellHeight,
        cellWidth - 0.35,
        cellHeight - 0.35,
      );
    }
  }
}
buildMinimapUnderlay();
onMapBuilt(buildMinimapUnderlay);

function worldToMinimap(position) {
  return {
    x: ((position.x + HALF_W) / (HALF_W * 2)) * ui.minimap.width,
    y: ((position.z + HALF_D) / (HALF_D * 2)) * ui.minimap.height,
  };
}

export function drawMinimap(player, enemies, time = 0, pickups = []) {
  const context = minimapContext;
  context.clearRect(0, 0, ui.minimap.width, ui.minimap.height);
  context.drawImage(minimapUnderlay, 0, 0);
  pickups.forEach((pickup) => {
    const point = worldToMinimap(pickup.visual.group.position);
    context.save();
    context.translate(point.x, point.y);
    context.rotate(Math.PI / 4);
    context.fillStyle = `#${pickup.config.color.toString(16).padStart(6, "0")}`;
    context.globalAlpha = 0.55 + Math.sin(time * 4 + pickup.phase) * 0.35;
    context.fillRect(-2.4, -2.4, 4.8, 4.8);
    context.restore();
  });
  context.globalAlpha = 1;
  enemies.forEach((enemy) => {
    if (!enemy.alive) return;
    const point = worldToMinimap(enemy.group.position);
    context.beginPath();
    context.fillStyle = `#${enemy.color.toString(16).padStart(6, "0")}`;
    context.globalAlpha = 0.78 + Math.sin(time * 5 + enemy.index) * 0.2;
    context.arc(point.x, point.y, enemy.isBoss ? 5.4 : 3.2, 0, Math.PI * 2);
    context.fill();
  });
  context.globalAlpha = 1;
  if (!player) return;
  const point = worldToMinimap(player.group.position);
  const forwardX = Math.sin(player.heading);
  const forwardZ = Math.cos(player.heading);
  context.strokeStyle = "#8dffff";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(point.x, point.y);
  context.lineTo(point.x + forwardX * 7, point.y + forwardZ * 7);
  context.stroke();
  context.beginPath();
  context.fillStyle = player.alive ? "#70f3ff" : "#53656d";
  context.shadowColor = "#70f3ff";
  context.shadowBlur = 6;
  context.arc(point.x, point.y, 4, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;
}
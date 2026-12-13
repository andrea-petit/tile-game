import * as THREE from "three";
import { Timer } from "three/addons/misc/Timer.js";
import { SoundSystem } from "./presentation/audio.js";
import {
  $,
  bestScore,
  configureEnemyPips,
  formatTime,
  loadCampaign,
  MAX_PIXEL_RATIO,
  numberFormat,
  reducedMotion,
  safeGet,
  safeSet,
  saveCampaign,
  STORAGE_NAME,
  setText,
  ui,
} from "./core.js";
import { LEVELS, LEVEL_COUNT, levelEnemyLabel } from "./content/levels.js";
import { computeModifiers, rollUpgrades, upgradeById } from "./content/upgrades.js";
import {
  camera,
  dust,
  renderer,
  renderFrame,
  getPixelRatio,
  setBossMood,
  setPixelRatio,
  resizeRender,
  updateSpawnPadsFade,
} from "./world.js";
import { Simulation } from "./simulation.js";
import { drawMinimap, recordRun, updateHUD } from "./presentation/interface.js";

const sound = new SoundSystem();
const simulation = new Simulation(sound, handleFinish);
const cameraTarget = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const pointerHit = new THREE.Vector3();

let gameState = "menu";
let nickname = "";
let runBest = 0;
let minimapAccumulator = 0;
let hudAccumulator = 0;
let stickPointer = null;
// El banner de sector es UI: se mide con reloj de pared para que no se alargue
// en equipos lentos donde cada frame aporta poco delta.
let introEndsAt = 0;
let startSector = 0;
let pendingUpgrades = [];
let selectedUpgradeId = null;

const campaign = {
  levelIndex: 0,
  score: 0,
  kills: 0,
  shots: 0,
  hits: 0,
  time: 0,
  enemyTotal: 0,
  upgrades: [],
  // Fotografía del estado al entrar en el sector: un reintento descarta el
  // intento fallido pero conserva todo lo conseguido en los sectores previos.
  sectorStart: { score: 0, kills: 0, shots: 0, hits: 0, time: 0, enemyTotal: 0 },
};

// Seguimiento de rendimiento para bajar/subir la resolución de render en caliente.
let perfAccumulator = 0;
let perfFrames = 0;
let perfCooldown = 0;

const ZERO = new THREE.Vector3(0, 0, 0);
const camDesired = new THREE.Vector3();
const camLead = new THREE.Vector3();
const camTargetVec = new THREE.Vector3();
const CAM_OFFSET_PORTRAIT = new THREE.Vector3(0, 34, 26);
const CAM_OFFSET_LANDSCAPE = new THREE.Vector3(0, 27, 21);
let canvasRect = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };

const input = {
  keys: new Set(),
  mouseDown: false,
  keyFire: false,
  touchFire: false,
  pointerActive: false,
  pointerNdc: new THREE.Vector2(),
  aimPoint: new THREE.Vector3(0, 0, -5),
  aimHeading: Math.PI,
  aimRotating: false,
  stickX: 0,
  stickY: 0,
};

const stick = $("#move-stick");
const stickKnob = $("#stick-knob");
const touchFire = $("#touch-fire");

function resetInput() {
  input.keys.clear();
  input.mouseDown = false;
  input.keyFire = false;
  input.touchFire = false;
  input.aimRotating = false;
  input.stickX = 0;
  input.stickY = 0;
  stickKnob.style.transform = "translate(0px, 0px)";
}

function refreshHUD() {
  const pendingScore = gameState === "playing" || gameState === "intro" ? simulation.score : 0;
  updateHUD({
    player: simulation.player,
    enemies: simulation.enemies,
    score: campaign.score + pendingScore,
    runBest,
    combo: simulation.combo,
    comboTimer: simulation.comboTimer,
    remaining: simulation.getRemaining(),
    duration: simulation.duration,
    boss: simulation.boss,
    bossPhase: simulation.bossPhase,
    showBossBar: simulation.bossBarVisible,
    phase: simulation.phase,
    waveIndex: simulation.waveIndex,
    waveCount: simulation.waveCount,
    bossLabel: simulation.sequence?.entrance?.bossBarLabel || simulation.boss?.profile?.name,
    bossPhases: simulation.sequence?.boss?.phases,
  });
}

function unlockProgress(sectorIndex) {
  const progress = loadCampaign();
  progress.unlocked = Math.max(progress.unlocked, Math.min(LEVEL_COUNT, sectorIndex + 2));
  progress.bestSector = Math.max(progress.bestSector, Math.min(LEVEL_COUNT, sectorIndex + 1));
  saveCampaign(progress);
}

function renderUpgradeLoadout(counts) {
  if (!ui.upgradeLoadout) return;
  if (!counts.size) {
    const empty = document.createElement("span");
    empty.className = "upgrade-loadout-empty";
    empty.textContent = "Sin mejoras instaladas.";
    ui.upgradeLoadout.replaceChildren(empty);
    return;
  }
  const fragment = document.createDocumentFragment();
  for (const [id, count] of counts) {
    const upgrade = upgradeById(id);
    if (!upgrade) continue;
    const chip = document.createElement("span");
    chip.className = "upgrade-chip";
    chip.style.setProperty("--upgrade-color", `#${upgrade.color.toString(16).padStart(6, "0")}`);
    chip.textContent = count > 1 ? `${upgrade.name} ×${count}` : upgrade.name;
    fragment.append(chip);
  }
  ui.upgradeLoadout.replaceChildren(fragment);
}

function renderUpgradePicker() {
  if (!ui.upgradeOptions) return;
  const ownedCounts = new Map();
  for (const id of campaign.upgrades) {
    ownedCounts.set(id, (ownedCounts.get(id) || 0) + 1);
  }

  const fragment = document.createDocumentFragment();
  pendingUpgrades.forEach((upgrade) => {
    const level = ownedCounts.get(upgrade.id) || 0;
    const card = document.createElement("button");
    card.type = "button";
    card.className = "upgrade-card";
    card.dataset.upgrade = upgrade.id;
    card.setAttribute("aria-pressed", String(selectedUpgradeId === upgrade.id));
    card.classList.toggle("is-selected", selectedUpgradeId === upgrade.id);
    card.style.setProperty("--upgrade-color", `#${upgrade.color.toString(16).padStart(6, "0")}`);

    const icon = document.createElement("span");
    icon.className = "upgrade-icon";
    icon.textContent = upgrade.code;
    icon.setAttribute("aria-hidden", "true");

    const body = document.createElement("span");
    body.className = "upgrade-body";
    const name = document.createElement("strong");
    name.textContent = upgrade.name;
    const description = document.createElement("small");
    description.textContent = upgrade.description;
    body.append(name, description);

    const check = document.createElement("span");
    check.className = "upgrade-check";
    check.setAttribute("aria-hidden", "true");

    card.append(icon, body, check);
    if (level > 0) {
      const tag = document.createElement("span");
      tag.className = "upgrade-level";
      tag.textContent = `Nv. ${level + 1}`;
      body.append(tag);
    }

    card.addEventListener("click", () => {
      selectedUpgradeId = upgrade.id;
      sound.ui();
      for (const other of ui.upgradeOptions.querySelectorAll(".upgrade-card")) {
        const isSelected = other.dataset.upgrade === upgrade.id;
        other.classList.toggle("is-selected", isSelected);
        other.setAttribute("aria-pressed", String(isSelected));
      }
      updateUpgradePickerStatus();
    });
    fragment.append(card);
  });
  ui.upgradeOptions.replaceChildren(fragment);
  renderUpgradeLoadout(ownedCounts);
  updateUpgradePickerStatus();
}

function updateUpgradePickerStatus() {
  const nextLevel = LEVELS[campaign.levelIndex + 1];
  const ready = !pendingUpgrades.length || Boolean(selectedUpgradeId);
  ui.nextSectorButton.disabled = !ready;
  if (!pendingUpgrades.length) {
    setText(ui.nextSectorButton, nextLevel ? `Desplegar en sector ${nextLevel.code}` : "Continuar");
    setText(ui.upgradeHint, "Sin mejoras disponibles. Continúa al siguiente sector.");
  } else if (selectedUpgradeId) {
    const chosen = upgradeById(selectedUpgradeId);
    setText(ui.nextSectorButton, nextLevel ? `Desplegar en sector ${nextLevel.code}` : "Continuar");
    setText(
      ui.upgradeHint,
      `${chosen ? chosen.name : "Mejora"} seleccionada. Lista para el siguiente sector.`,
    );
  } else {
    setText(ui.nextSectorButton, "Elige una mejora");
    setText(ui.upgradeHint, "Selecciona una de las dos mejoras para continuar.");
  }
}

function handleFinish(reason) {
  campaign.score += simulation.score;
  campaign.kills += simulation.kills;
  campaign.shots += simulation.shots;
  campaign.hits += simulation.hits;
  campaign.time += simulation.elapsed;
  campaign.enemyTotal += simulation.enemyTotal;

  const level = LEVELS[campaign.levelIndex];
  const isFinalSector = campaign.levelIndex >= LEVEL_COUNT - 1;
  resetInput();

  if (reason === "victory" && !isFinalSector) {
    unlockProgress(campaign.levelIndex);
    gameState = "intermission";
    document.body.classList.remove("is-playing");
    sound.victory();
    pendingUpgrades = rollUpgrades(2, campaign.upgrades);
    selectedUpgradeId = null;
    setText(ui.sectorClearEyebrow, `Sector ${level.code} despejado`);
    setText(ui.sectorClearTitle, "Avanza al siguiente sector");
    setText(
      ui.sectorClearStats,
      `+${numberFormat.format(simulation.score)} puntos · ${simulation.kills}/${simulation.enemyTotal} hostiles · ${formatTime(simulation.elapsed)}`,
    );
    setText(ui.bridgeNarrative, level.bridgeNarrative || "");
    ui.sectorClear.hidden = false;
    renderUpgradePicker();
    refreshHUD();
    drawMinimap(simulation.player, simulation.enemies, 0, simulation.pickups);
    const focusTarget = ui.upgradeOptions?.querySelector(".upgrade-card") || ui.nextSectorButton;
    window.setTimeout(() => focusTarget.focus({ preventScroll: true }), 80);
    return;
  }

  if (reason === "victory") {
    unlockProgress(campaign.levelIndex);
    sound.victory();
    setBossMood(false);
    simulation.bossCheckpoint = false;
  } else {
    sound.defeat();
  }

  gameState = "results";
  document.body.classList.remove("is-playing");
  const bossRetry = isFinalSector && reason !== "victory" && simulation.bossCheckpoint;
  recordRun({
    nickname,
    score: campaign.score,
    kills: campaign.kills,
    shots: campaign.shots,
    hits: campaign.hits,
    elapsed: campaign.time,
    reason,
    sector: campaign.levelIndex + 1,
    sectorName: `Sector ${level.code} · ${level.name}`,
    enemyTotal: campaign.enemyTotal,
    campaignComplete: reason === "victory" && isFinalSector,
  });
  setText(ui.retryButton, bossRetry ? "Reintentar duelo contra el Titán" : "Reintentar sector");
  if (bossRetry) {
    setText(ui.resultSubtitle, "El Titán sigue en pie. El checkpoint del Núcleo te devuelve al duelo con tus mejoras.");
  } else if (reason === "victory" && isFinalSector && level.bridgeNarrative) {
    setText(ui.resultSubtitle, level.bridgeNarrative);
  }
  refreshHUD();
  drawMinimap(simulation.player, simulation.enemies, 0, simulation.pickups);
  ui.results.hidden = false;
  window.setTimeout(() => ui.resultTitle.focus({ preventScroll: true }), 80);
}

function loadLevel(index, options = {}) {
  const level = LEVELS[index];
  campaign.levelIndex = index;
  campaign.sectorStart = {
    score: campaign.score,
    kills: campaign.kills,
    shots: campaign.shots,
    hits: campaign.hits,
    time: campaign.time,
    enemyTotal: campaign.enemyTotal,
  };
  pendingUpgrades = [];
  selectedUpgradeId = null;
  ui.eventFeed.replaceChildren();
  simulation.reset(level, computeModifiers(campaign.upgrades), {
    startAtBoss: Boolean(options.startAtBoss),
  });
  configureEnemyPips(level.enemies);
  runBest = bestScore();
  minimapAccumulator = 0;
  hudAccumulator = 0;
  cameraTarget.copy(simulation.player.group.position);
  gameState = "intro";
  introEndsAt = performance.now() + 1700;
  resetInput();
  input.pointerActive = false;
  ui.start.hidden = true;
  ui.results.hidden = true;
  ui.pause.hidden = true;
  ui.sectorClear.hidden = true;
  ui.hud.hidden = false;
  document.body.classList.add("is-playing");
  setText(ui.hudNickname, nickname);
  setText(ui.hudBest, numberFormat.format(runBest));
  setText(
    ui.sectorLabel,
    `SECTOR ${level.code}/${String(LEVEL_COUNT).padStart(2, "0")} · ${level.name.toUpperCase()}`,
  );
  setText(ui.sectorBannerCode, `SECTOR ${level.code} · ${level.tagline.toUpperCase()}`);
  setText(ui.sectorBannerName, level.name);
  setText(
    ui.sectorBannerMeta,
    level.bossSequence
      ? `${levelEnemyLabel(level)} · ${formatTime(level.bossSequence.phase1.duration)} + ${formatTime(level.bossSequence.boss.duration)}`
      : `${levelEnemyLabel(level)} · ${formatTime(level.duration)}`,
  );
  ui.sectorBanner.hidden = false;
  refreshHUD();
  drawMinimap(simulation.player, simulation.enemies, 0, simulation.pickups);
}

function startGame(playerName, sectorIndex = 0, { keepUpgrades = false, resume = false } = {}) {
  sound.init();
  sound.ui();
  nickname = playerName;
  safeSet(STORAGE_NAME, nickname);
  resetInput();
  input.pointerActive = false;
  // Se lee antes de reset(): reset limpia el checkpoint del intento anterior.
  const resumeAtBoss = resume && simulation.bossCheckpoint;
  campaign.levelIndex = sectorIndex;
  if (resume) {
    const start = campaign.sectorStart || {};
    campaign.score = start.score ?? 0;
    campaign.kills = start.kills ?? 0;
    campaign.shots = start.shots ?? 0;
    campaign.hits = start.hits ?? 0;
    campaign.time = start.time ?? 0;
    campaign.enemyTotal = start.enemyTotal ?? 0;
  } else {
    campaign.score = 0;
    campaign.kills = 0;
    campaign.shots = 0;
    campaign.hits = 0;
    campaign.time = 0;
    campaign.enemyTotal = 0;
    campaign.sectorStart = { score: 0, kills: 0, shots: 0, hits: 0, time: 0, enemyTotal: 0 };
  }
  if (!keepUpgrades) campaign.upgrades = [];
  pendingUpgrades = [];
  selectedUpgradeId = null;
  loadLevel(sectorIndex, { startAtBoss: resumeAtBoss });
}

function nextSector() {
  if (gameState !== "intermission") return;
  if (pendingUpgrades.length && !selectedUpgradeId) {
    ui.upgradeHint?.classList.add("is-warning");
    window.setTimeout(() => ui.upgradeHint?.classList.remove("is-warning"), 700);
    return;
  }
  if (selectedUpgradeId) campaign.upgrades.push(selectedUpgradeId);
  pendingUpgrades = [];
  selectedUpgradeId = null;
  ui.sectorClear.hidden = true;
  sound.ui();
  loadLevel(campaign.levelIndex + 1);
}

function updateMenuBest() {
  const best = bestScore();
  setText(ui.menuBest, best ? numberFormat.format(best) : "Sin récord");
}

function renderSectorSelect() {
  if (!ui.sectorSelect) return;
  const progress = loadCampaign();
  startSector = Math.min(Math.max(0, startSector), progress.unlocked - 1);
  const fragment = document.createDocumentFragment();
  LEVELS.forEach((level, index) => {
    const unlocked = index < progress.unlocked;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sector-node";
    button.dataset.sector = String(index);
    button.disabled = !unlocked;
    button.setAttribute("aria-pressed", String(index === startSector));
    button.classList.toggle("is-selected", index === startSector);
    button.classList.toggle("is-locked", !unlocked);
    const code = document.createElement("span");
    code.className = "sector-code";
    code.textContent = level.code;
    const name = document.createElement("span");
    name.className = "sector-name";
    name.textContent = level.name;
    const meta = document.createElement("span");
    meta.className = "sector-meta";
    meta.textContent = unlocked ? levelEnemyLabel(level) : "Bloqueado";
    button.append(code, name, meta);
    button.addEventListener("click", () => {
      startSector = index;
      sound.ui();
      renderSectorSelect();
    });
    fragment.append(button);
  });
  ui.sectorSelect.replaceChildren(fragment);
  setText(
    ui.sectorSelectLabel,
    `Campaña · ${progress.unlocked}/${LEVEL_COUNT} sectores desbloqueados`,
  );
  const level = LEVELS[startSector];
  if (ui.specEnemies) setText(ui.specEnemies, String(level.enemies).padStart(2, "0"));
  if (ui.specDuration) setText(ui.specDuration, formatTime(level.duration));
  if (ui.startButton) setText(ui.startButton, `Desplegar en sector ${level.code}`);
}

function showMenu() {
  if (ui.quitDialog.open) ui.quitDialog.close();
  gameState = "menu";
  resetInput();
  campaign.levelIndex = 0;
  campaign.score = 0;
  campaign.kills = 0;
  campaign.shots = 0;
  campaign.hits = 0;
  campaign.time = 0;
  campaign.enemyTotal = 0;
  campaign.upgrades = [];
  campaign.sectorStart = { score: 0, kills: 0, shots: 0, hits: 0, time: 0, enemyTotal: 0 };
  pendingUpgrades = [];
  selectedUpgradeId = null;
  simulation.reset(LEVELS[0]);
  simulation.active = false;
  setBossMood(false);
  document.body.classList.remove("is-playing");
  ui.results.hidden = true;
  ui.pause.hidden = true;
  ui.sectorClear.hidden = true;
  ui.sectorBanner.hidden = true;
  ui.hud.hidden = true;
  ui.start.hidden = false;
  ui.nickname.value = nickname || safeGet(STORAGE_NAME) || "";
  startSector = loadCampaign().unlocked - 1;
  renderSectorSelect();
  updateMenuBest();
}

function togglePause(forcePause = false) {
  if (ui.quitDialog.open) return;
  if (gameState === "playing") {
    gameState = "paused";
    resetInput();
    ui.pause.hidden = false;
    sound.ui();
  } else if (gameState === "paused" && !forcePause) {
    gameState = "playing";
    ui.pause.hidden = true;
    sound.init();
    sound.ui();
  }
}

function updateCamera(dt, time) {
  if (gameState === "menu") {
    cameraTarget.lerp(ZERO, 1 - Math.exp(-2 * dt));
    const angle = time * 0.075;
    camDesired.set(Math.sin(angle) * 14, 25, Math.cos(angle) * 14 + 17);
  } else if (simulation.player) {
    const player = simulation.player;
    if (player.alive) {
      camLead.set(Math.sin(player.heading), 0, Math.cos(player.heading)).multiplyScalar(1.1);
    } else {
      camLead.set(0, 0, 0);
    }
    camTargetVec.copy(player.group.position).add(camLead).setY(0);
    cameraTarget.lerp(camTargetVec, 1 - Math.exp(-4.2 * dt));
    camDesired.copy(cameraTarget).add(
      camera.aspect < 0.8 ? CAM_OFFSET_PORTRAIT : CAM_OFFSET_LANDSCAPE,
    );
  } else {
    camDesired.copy(camera.position);
  }

  camera.position.lerp(camDesired, 1 - Math.exp(-3.8 * dt));
  if (simulation.shake > 0.001 && !reducedMotion) {
    camera.position.x += (Math.random() - 0.5) * simulation.shake;
    camera.position.y += (Math.random() - 0.5) * simulation.shake * 0.45;
    camera.position.z += (Math.random() - 0.5) * simulation.shake;
  }
  simulation.shake = THREE.MathUtils.damp(simulation.shake, 0, 7, dt);
  camera.lookAt(cameraTarget);
}

function updateSoundButton() {
  ui.soundButton.classList.toggle("is-muted", sound.muted);
  const label = sound.muted ? "Activar sonido" : "Silenciar sonido";
  ui.soundButton.setAttribute("aria-label", label);
  ui.soundButton.title = label;
}

function updatePointerAim(event) {
  input.pointerNdc.set(
    ((event.clientX - canvasRect.left) / canvasRect.width) * 2 - 1,
    -((event.clientY - canvasRect.top) / canvasRect.height) * 2 + 1,
  );
  input.pointerActive = true;
}

function refreshPointerAim() {
  if (!input.pointerActive) return;
  raycaster.setFromCamera(input.pointerNdc, camera);
  if (raycaster.ray.intersectPlane(groundPlane, pointerHit)) input.aimPoint.copy(pointerHit);
}

function moveStick(event) {
  const rect = stick.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  let dx = event.clientX - centerX;
  let dy = event.clientY - centerY;
  const maxDistance = rect.width * 0.32;
  const distance = Math.hypot(dx, dy);
  if (distance > maxDistance) {
    dx = (dx / distance) * maxDistance;
    dy = (dy / distance) * maxDistance;
  }
  input.stickX = dx / maxDistance;
  input.stickY = dy / maxDistance;
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
}

function releaseStick(event) {
  if (event.pointerId !== stickPointer) return;
  stickPointer = null;
  input.stickX = 0;
  input.stickY = 0;
  stickKnob.style.transform = "translate(0px, 0px)";
}

ui.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = ui.nickname.value
    .replace(/[\p{Cc}]/gu, "")
    .trim()
    .replace(/\s+/g, " ");
  const length = [...value].length;
  if (length < 2 || length > 14) {
    ui.nicknameError.textContent = "Escribe un nickname de entre 2 y 14 caracteres para continuar.";
    ui.nickname.setAttribute("aria-invalid", "true");
    ui.nickname.focus();
    return;
  }
  ui.nicknameError.textContent = "";
  ui.nickname.removeAttribute("aria-invalid");
  startGame(value, startSector);
});

ui.nickname.addEventListener("input", () => {
  ui.nicknameError.textContent = "";
  ui.nickname.removeAttribute("aria-invalid");
});

ui.retryButton.addEventListener("click", () => (
  startGame(nickname, campaign.levelIndex, { keepUpgrades: true, resume: true })
));
$("#change-pilot-button").addEventListener("click", showMenu);
ui.nextSectorButton.addEventListener("click", nextSector);
$("#resume-button").addEventListener("click", () => togglePause());
$("#pause-button").addEventListener("click", () => togglePause());
$("#quit-button").addEventListener("click", () => {
  sound.ui();
  if (!ui.quitDialog.open) ui.quitDialog.showModal();
});
$("#cancel-quit").addEventListener("click", () => ui.quitDialog.close());
$("#confirm-quit").addEventListener("click", showMenu);
ui.soundButton.addEventListener("click", () => {
  sound.init();
  sound.setMuted(!sound.muted);
  updateSoundButton();
  sound.ui();
});

window.addEventListener("keydown", (event) => {
  if (ui.quitDialog.open) return;
  if (
    ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)
    && gameState === "playing"
  ) {
    event.preventDefault();
  }
  if ((event.code === "KeyP" || event.code === "Escape") && !event.repeat) {
    if (gameState === "playing" || gameState === "paused") {
      event.preventDefault();
      togglePause();
      return;
    }
  }
  // Al apuntar con teclado se abandona la mira del ratón (evita una mira vieja).
  if (
    event.code === "ArrowUp" || event.code === "ArrowDown"
    || event.code === "ArrowLeft" || event.code === "ArrowRight"
    || event.code === "KeyQ" || event.code === "KeyE"
  ) {
    input.pointerActive = false;
  }
  input.keys.add(event.code);
  if (event.code === "Space" || event.code === "KeyJ") input.keyFire = true;
});

window.addEventListener("keyup", (event) => {
  input.keys.delete(event.code);
  if (event.code === "Space" || event.code === "KeyJ") input.keyFire = false;
});

renderer.domElement.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "touch") updatePointerAim(event);
});
renderer.domElement.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch" || event.button !== 0 || gameState !== "playing") return;
  updatePointerAim(event);
  input.mouseDown = true;
  sound.init();
});
window.addEventListener("pointerup", (event) => {
  if (event.pointerType !== "touch") input.mouseDown = false;
});
renderer.domElement.addEventListener("contextmenu", (event) => event.preventDefault());

stick.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  stickPointer = event.pointerId;
  stick.setPointerCapture(event.pointerId);
  moveStick(event);
});
stick.addEventListener("pointermove", (event) => {
  if (event.pointerId === stickPointer) moveStick(event);
});
stick.addEventListener("pointerup", releaseStick);
stick.addEventListener("pointercancel", releaseStick);

touchFire.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  touchFire.setPointerCapture(event.pointerId);
  input.touchFire = true;
  sound.init();
});
["pointerup", "pointercancel", "lostpointercapture"].forEach((type) => {
  touchFire.addEventListener(type, () => {
    input.touchFire = false;
  });
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && gameState === "playing") togglePause(true);
});

window.addEventListener("blur", () => {
  if (gameState === "playing") resetInput();
});

window.addEventListener("beforeunload", (event) => {
  if (gameState !== "playing") return;
  event.preventDefault();
  event.returnValue = "";
});

function resizeViewport() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  resizeRender(width, height);
  canvasRect = { left: 0, top: 0, width, height };
  // Al redimensionar con la partida en pausa el buffer se limpia: repinta una vez.
  if (gameState === "paused") renderFrame();
}

let resizeFrame = 0;
function scheduleResize() {
  if (resizeFrame) return;
  resizeFrame = window.requestAnimationFrame(() => {
    resizeFrame = 0;
    resizeViewport();
  });
}

window.addEventListener("resize", scheduleResize);
window.addEventListener("orientationchange", scheduleResize);
resizeViewport();

function tuneResolution(realDt) {
  if (document.hidden || realDt <= 0) return;
  perfAccumulator += realDt;
  perfFrames += 1;
  perfCooldown -= realDt;
  if (perfAccumulator < 1.25 || perfCooldown > 0) return;
  const average = perfAccumulator / perfFrames;
  perfAccumulator = 0;
  perfFrames = 0;
  const ratio = getPixelRatio();
  if (average > 1 / 45 && ratio > 0.75) {
    setPixelRatio(ratio - 0.15);
    perfCooldown = 1.5;
  } else if (average < 1 / 58 && ratio < MAX_PIXEL_RATIO) {
    setPixelRatio(ratio + 0.1);
    perfCooldown = 2.5;
  }
}

const timer = new Timer();
renderer.setAnimationLoop(() => {
  timer.update();
  const realDt = Math.min(timer.getDelta(), 0.25);
  if (gameState === "paused") return; // La escena queda congelada tras el último frame.
  const dt = Math.min(realDt, 0.05);
  const time = timer.getElapsed();

  if (gameState === "playing") {
    refreshPointerAim();
    simulation.update(dt, time, input, realDt);
    hudAccumulator -= dt;
    if (hudAccumulator <= 0) {
      refreshHUD();
      hudAccumulator = 1 / 12;
    }
    minimapAccumulator -= dt;
    if (minimapAccumulator <= 0) {
      drawMinimap(simulation.player, simulation.enemies, time, simulation.pickups);
      minimapAccumulator = 1 / 15;
    }
  } else if (gameState === "intro") {
    simulation.updateAmbient(dt, time, false);
    if (performance.now() >= introEndsAt) {
      ui.sectorBanner.hidden = true;
      gameState = "playing";
    }
  } else if (gameState === "menu") {
    simulation.updateAmbient(dt, time, true);
  } else if (gameState === "results") {
    simulation.updateAmbient(dt, time, false);
  }

  updateSpawnPadsFade(dt);
  if (!reducedMotion) dust.rotation.y = time * 0.006;
  updateCamera(dt, time);
  tuneResolution(realDt);
  renderFrame();
});

showMenu();
updateSoundButton();
updateMenuBest();
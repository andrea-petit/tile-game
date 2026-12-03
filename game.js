import * as THREE from "three";
import { Timer } from "three/addons/misc/Timer.js";
import { SoundSystem } from "./audio.js";
import {
  $,
  bestScore,
  numberFormat,
  reducedMotion,
  safeGet,
  safeSet,
  STORAGE_NAME,
  setText,
  ui,
} from "./core.js";
import { camera, composer, dust, renderer, renderFrame } from "./world.js";
import { Simulation } from "./simulation.js";
import { drawMinimap, recordRun, updateHUD } from "./interface.js";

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
let stickPointer = null;

const input = {
  keys: new Set(),
  mouseDown: false,
  keyFire: false,
  touchFire: false,
  pointerActive: false,
  pointerNdc: new THREE.Vector2(),
  aimPoint: new THREE.Vector3(0, 0, -5),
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
  input.stickX = 0;
  input.stickY = 0;
  stickKnob.style.transform = "translate(0px, 0px)";
}

function refreshHUD() {
  updateHUD({
    player: simulation.player,
    enemies: simulation.enemies,
    score: simulation.score,
    runBest,
    combo: simulation.combo,
    comboTimer: simulation.comboTimer,
    remaining: simulation.getRemaining(),
  });
}

function handleFinish(reason) {
  gameState = "results";
  resetInput();
  document.body.classList.remove("is-playing");
  if (reason === "victory") sound.victory();
  else sound.defeat();

  recordRun({
    nickname,
    score: simulation.score,
    kills: simulation.kills,
    shots: simulation.shots,
    hits: simulation.hits,
    elapsed: simulation.elapsed,
    reason,
  });
  refreshHUD();
  drawMinimap(simulation.player, simulation.enemies);
  ui.results.hidden = false;
  window.setTimeout(() => ui.resultTitle.focus({ preventScroll: true }), 80);
}

function startGame(playerName) {
  sound.init();
  sound.ui();
  nickname = playerName;
  safeSet(STORAGE_NAME, nickname);
  resetInput();
  simulation.reset();
  runBest = bestScore();
  minimapAccumulator = 0;
  cameraTarget.copy(simulation.player.group.position);
  gameState = "playing";
  ui.start.hidden = true;
  ui.results.hidden = true;
  ui.pause.hidden = true;
  ui.hud.hidden = false;
  document.body.classList.add("is-playing");
  setText(ui.hudNickname, nickname);
  setText(ui.hudBest, numberFormat.format(runBest));
  ui.eventFeed.replaceChildren();
  refreshHUD();
  drawMinimap(simulation.player, simulation.enemies);
}

function updateMenuBest() {
  const best = bestScore();
  setText(ui.menuBest, best ? numberFormat.format(best) : "Sin récord");
}

function showMenu() {
  if (ui.quitDialog.open) ui.quitDialog.close();
  gameState = "menu";
  resetInput();
  simulation.reset();
  simulation.active = false;
  document.body.classList.remove("is-playing");
  ui.results.hidden = true;
  ui.pause.hidden = true;
  ui.hud.hidden = true;
  ui.start.hidden = false;
  ui.nickname.value = nickname || safeGet(STORAGE_NAME) || "";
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
  const desired = new THREE.Vector3();
  if (gameState === "menu") {
    cameraTarget.lerp(new THREE.Vector3(0, 0, 0), 1 - Math.exp(-2 * dt));
    const angle = time * 0.075;
    desired.set(Math.sin(angle) * 14, 25, Math.cos(angle) * 14 + 17);
  } else if (simulation.player) {
    const player = simulation.player;
    const lead = player.alive
      ? new THREE.Vector3(
          Math.sin(player.heading),
          0,
          Math.cos(player.heading),
        ).multiplyScalar(1.1)
      : new THREE.Vector3();
    const target = player.group.position.clone().add(lead).setY(0);
    cameraTarget.lerp(target, 1 - Math.exp(-4.2 * dt));
    desired.copy(cameraTarget).add(
      camera.aspect < 0.8 ? new THREE.Vector3(0, 29, 22) : new THREE.Vector3(0, 23, 17),
    );
  } else {
    desired.copy(camera.position);
  }

  camera.position.lerp(desired, 1 - Math.exp(-3.8 * dt));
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
  const rect = renderer.domElement.getBoundingClientRect();
  input.pointerNdc.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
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
    .replace(/[\u0000-\u001f\u007f]/g, "")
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
  startGame(value);
});

ui.nickname.addEventListener("input", () => {
  ui.nicknameError.textContent = "";
  ui.nickname.removeAttribute("aria-invalid");
});

$("#retry-button").addEventListener("click", () => startGame(nickname));
$("#change-pilot-button").addEventListener("click", showMenu);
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
  camera.aspect = width / height;
  camera.fov = camera.aspect < 0.8 ? 53 : 42;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  composer?.setSize(width, height);
}

window.addEventListener("resize", resizeViewport);
resizeViewport();

const timer = new Timer();
renderer.setAnimationLoop(() => {
  timer.update();
  const realDt = Math.min(timer.getDelta(), 0.25);
  const dt = Math.min(realDt, 0.05);
  const time = timer.getElapsed();

  if (gameState === "playing") {
    refreshPointerAim();
    simulation.update(dt, time, input, realDt);
    refreshHUD();
    minimapAccumulator -= dt;
    if (minimapAccumulator <= 0) {
      drawMinimap(simulation.player, simulation.enemies, time);
      minimapAccumulator = 1 / 15;
    }
  } else if (gameState === "menu") {
    simulation.updateAmbient(dt, time, true);
  } else if (gameState === "results") {
    simulation.updateAmbient(dt, time, false);
  }

  if (!reducedMotion) dust.rotation.y = time * 0.006;
  updateCamera(dt, time);
  renderFrame();
});

showMenu();
updateSoundButton();
updateMenuBest();
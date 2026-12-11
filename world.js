import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { $, coarsePointer, mobileDevice, lowPowerDevice, MAX_PIXEL_RATIO } from "./core.js";
import { LEVELS, MAX_ENEMIES } from "./levels.js";

export const TILE = 2;
export const COLS = 37;
export const ROWS = 27;
export const HALF_W = (COLS * TILE) / 2;
export const HALF_D = (ROWS * TILE) / 2;
export const ENEMY_COLORS = [
  0xff496c,
  0xff914d,
  0xc472ff,
  0xff5d9d,
  0xffc44d,
  0xff7a3d,
  0x9dff6b,
  0x6f8bff,
];

function detectWebGL() {
  const canvas = document.createElement("canvas");
  let webgl2 = false;
  let webgl1 = false;
  try {
    const gl = canvas.getContext("webgl2");
    webgl2 = Boolean(gl);
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webgl2 = false;
  }
  if (!webgl2) {
    try {
      const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      webgl1 = Boolean(gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl1 = false;
    }
  }
  return { webgl2, webgl1 };
}

function createRenderer(canvas) {
  const support = detectWebGL();
  const useComposer = support.webgl2 && !lowPowerDevice;
  const webgl1Class = THREE.WebGL1Renderer ?? THREE.WebGLRenderer;
  const rendererClasses = support.webgl2
    ? [THREE.WebGLRenderer, webgl1Class]
    : [webgl1Class];
  // Con composer el antialias del framebuffer final no aporta: el MSAA se hace
  // sobre el render target intermedio. Evitarlo ahorra memoria y una resolución.
  const attempts = [
    { antialias: !useComposer, powerPreference: "high-performance" },
    { antialias: !useComposer, powerPreference: "default" },
    { antialias: false, powerPreference: "low-power" },
  ];
  let lastError;
  for (const RendererClass of rendererClasses) {
    for (const options of attempts) {
      try {
        return new RendererClass({ canvas, ...options });
      } catch (error) {
        lastError = error;
      }
    }
  }
  throw lastError;
}

function showWebGLFallback(error) {
  const support = detectWebGL();
  const fallback = $("#webgl-fallback");
  if (!fallback) return;
  const detail = $("#webgl-detail");
  if (detail) {
    detail.textContent = support.webgl2 || support.webgl1
      ? `El navegador detecta WebGL ${support.webgl2 ? "2.0" : "1.0"}, pero no pudo crear el contexto. Cierra otras pestañas con gráficos 3D y vuelve a intentarlo.`
      : "El navegador no expone WebGL. La aceleración por hardware parece estar desactivada o bloqueada por el sistema.";
  }
  document.body.classList.add("no-webgl");
  const main = $("#main-content");
  const start = $("#start-screen");
  if (main) main.hidden = true;
  if (start) start.hidden = true;
  fallback.hidden = false;
  fallback.focus({ preventScroll: true });
  $("#webgl-retry")?.addEventListener("click", () => window.location.reload(), { once: true });
  console.error("No se pudo iniciar WebGL:", error);
}

export let renderer;
try {
  renderer = createRenderer($("#game-canvas"));
} catch (error) {
  try {
    showWebGLFallback(error);
  } catch {
    // El diagnóstico nunca debe ocultar el error original.
  }
  throw new Error("WebGL no disponible");
}

let currentPixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
renderer.setPixelRatio(currentPixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = !coarsePointer;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050810);
scene.fog = new THREE.Fog(0x050810, 48, 108);

export const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  0.1,
  190,
);
camera.position.set(12, 25, 25);

const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment(renderer);
const environmentScale = 0.48;
room.traverse((object) => {
  if (object.isLight) object.intensity *= environmentScale;
  if (object.isMesh && object.material?.isMeshBasicMaterial) {
    object.material.color.multiplyScalar(environmentScale);
  }
});
const environmentTarget = pmrem.fromScene(room, 0.04);
scene.environment = environmentTarget.texture;
room.dispose();
pmrem.dispose();

export const isWebGL2 = renderer.capabilities.isWebGL2;
export let composer = null;
export let bloomPass = null;

// El bloom es el efecto más caro del pipeline: en equipos limitados se omite y
// en el resto se calcula a media resolución (visualmente casi idéntico).
if (isWebGL2 && !lowPowerDevice) {
  const composerTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
    type: THREE.HalfFloatType,
    samples: coarsePointer ? 0 : 2,
  });
  composer = new EffectComposer(renderer, composerTarget);
  composer.addPass(new RenderPass(scene, camera));
  const bloomScale = coarsePointer ? 0.4 : 0.5;
  bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.45, 0.88);
  // EffectComposer fuerza a cada pass a la resolución física completa; escalamos
  // el bloom para que se calcule a menor resolución (mucha menos carga de GPU).
  const baseBloomSetSize = bloomPass.setSize.bind(bloomPass);
  bloomPass.setSize = (width, height) => baseBloomSetSize(
    Math.max(1, Math.round(width * bloomScale)),
    Math.max(1, Math.round(height * bloomScale)),
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
}

export function getPixelRatio() {
  return currentPixelRatio;
}

export function setPixelRatio(ratio) {
  const next = THREE.MathUtils.clamp(ratio, 0.75, MAX_PIXEL_RATIO);
  if (Math.abs(next - currentPixelRatio) < 0.01) return;
  currentPixelRatio = next;
  renderer.setPixelRatio(next);
  composer?.setPixelRatio(next);
}

export function resizeRender(width, height) {
  camera.aspect = width / height;
  camera.fov = camera.aspect < 0.8 ? 53 : 42;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(currentPixelRatio);
  renderer.setSize(width, height);
  composer?.setSize(width, height);
}

export function renderFrame() {
  if (composer) composer.render();
  else renderer.render(scene, camera);
}

scene.add(new THREE.HemisphereLight(0x91d9ff, 0x080912, 1.25));
const keyLight = new THREE.DirectionalLight(0xd5edff, 2.7);
keyLight.position.set(-18, 34, 20);
keyLight.castShadow = !coarsePointer;
const shadowMapSize = lowPowerDevice ? 1024 : 2048;
keyLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
keyLight.shadow.camera.left = -52;
keyLight.shadow.camera.right = 52;
keyLight.shadow.camera.top = 52;
keyLight.shadow.camera.bottom = -52;
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 110;
keyLight.shadow.normalBias = 0.025;
keyLight.shadow.bias = -0.00025;
scene.add(keyLight);

// Las luces puntuales extra son caras por fragmento; en móviles se omiten.
let cyanLight = null;
let magentaLight = null;
if (!mobileDevice) {
  cyanLight = new THREE.PointLight(0x28ddef, 56, 26, 2);
  cyanLight.position.set(-24, 4, -8);
  scene.add(cyanLight);
  magentaLight = new THREE.PointLight(0xff3c78, 42, 24, 2);
  magentaLight.position.set(24, 3, 10);
  scene.add(magentaLight);
}

// El mapa es mutable: cada sector reconstruye la rejilla y las instancias.
export const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
let currentLevel = LEVELS[0];
let floorCells = [];
let wallCells = [];
let openSpawnTiles = [];
let floorMesh = null;
let wallMesh = null;
let capMesh = null;
let gridLines = null;
let basePlane = null;
const mapBuiltListeners = [];

export function onMapBuilt(listener) {
  mapBuiltListeners.push(listener);
  return () => {
    const index = mapBuiltListeners.indexOf(listener);
    if (index >= 0) mapBuiltListeners.splice(index, 1);
  };
}

function applyWallRect(col, row, width, height) {
  for (let r = row; r < row + height; r += 1) {
    for (let c = col; c < col + width; c += 1) {
      if (r > 0 && r < ROWS - 1 && c > 0 && c < COLS - 1) grid[r][c] = 1;
    }
  }
}

export function tileCenter(col, row) {
  return new THREE.Vector3(
    (col - COLS / 2 + 0.5) * TILE,
    0,
    (row - ROWS / 2 + 0.5) * TILE,
  );
}

export function worldToTile(x, z) {
  return {
    col: Math.floor(x / TILE + COLS / 2),
    row: Math.floor(z / TILE + ROWS / 2),
  };
}

export function isWallTile(col, row) {
  return row < 0 || col < 0 || row >= ROWS || col >= COLS || grid[row][col] === 1;
}

export function isSolidWorld(x, z) {
  // Inline de worldToTile: hasLineOfSight lo llama decenas de veces por frame.
  const col = Math.floor(x / TILE + COLS / 2);
  const row = Math.floor(z / TILE + ROWS / 2);
  return isWallTile(col, row);
}

export function circleHitsWall(x, z, radius) {
  const minCol = Math.floor((x - radius + HALF_W) / TILE);
  const maxCol = Math.floor((x + radius + HALF_W) / TILE);
  const minRow = Math.floor((z - radius + HALF_D) / TILE);
  const maxRow = Math.floor((z + radius + HALF_D) / TILE);
  for (let row = minRow; row <= maxRow; row += 1) {
    for (let col = minCol; col <= maxCol; col += 1) {
      if (!isWallTile(col, row)) continue;
      const left = col * TILE - HALF_W;
      const right = left + TILE;
      const top = row * TILE - HALF_D;
      const bottom = top + TILE;
      const nearestX = THREE.MathUtils.clamp(x, left, right);
      const nearestZ = THREE.MathUtils.clamp(z, top, bottom);
      const dx = x - nearestX;
      const dz = z - nearestZ;
      if (dx * dx + dz * dz < radius * radius) return true;
    }
  }
  return false;
}

export function moveCircle(position, dx, dz, radius) {
  let collided = false;
  if (!circleHitsWall(position.x + dx, position.z, radius)) position.x += dx;
  else collided = true;
  if (!circleHitsWall(position.x, position.z + dz, radius)) position.z += dz;
  else collided = true;
  return collided;
}

export function hasLineOfSight(from, to) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const distance = Math.hypot(dx, dz);
  const steps = Math.ceil(distance / 0.32);
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    if (isSolidWorld(from.x + dx * t, from.z + dz * t)) return false;
  }
  return true;
}

const PATH_SIZE = COLS * ROWS;
const pathGScore = new Float32Array(PATH_SIZE);
const pathFScore = new Float32Array(PATH_SIZE);
const pathCameFrom = new Int32Array(PATH_SIZE);
const pathClosed = new Uint8Array(PATH_SIZE);
const pathInOpen = new Uint8Array(PATH_SIZE);
const PATH_DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function findPath(start, goal) {
  if (isWallTile(goal.col, goal.row)) return [];
  const startIndex = start.row * COLS + start.col;
  const goalIndex = goal.row * COLS + goal.col;
  if (startIndex === goalIndex) return [];
  pathGScore.fill(Infinity);
  pathFScore.fill(Infinity);
  pathCameFrom.fill(-1);
  pathClosed.fill(0);
  pathInOpen.fill(0);
  const open = [startIndex];
  pathGScore[startIndex] = 0;
  pathFScore[startIndex] = Math.abs(start.col - goal.col) + Math.abs(start.row - goal.row);
  pathInOpen[startIndex] = 1;

  while (open.length) {
    let bestIndex = 0;
    for (let i = 1; i < open.length; i += 1) {
      if (pathFScore[open[i]] < pathFScore[open[bestIndex]]) bestIndex = i;
    }
    const current = open.splice(bestIndex, 1)[0];
    pathInOpen[current] = 0;
    if (current === goalIndex) {
      const path = [];
      let cursor = current;
      while (cursor !== startIndex && cursor >= 0) {
        path.push(tileCenter(cursor % COLS, Math.floor(cursor / COLS)));
        cursor = pathCameFrom[cursor];
      }
      return path.reverse();
    }
    pathClosed[current] = 1;
    const currentCol = current % COLS;
    const currentRow = Math.floor(current / COLS);
    for (const [dc, dr] of PATH_DIRECTIONS) {
      const col = currentCol + dc;
      const row = currentRow + dr;
      if (isWallTile(col, row)) continue;
      const neighbor = row * COLS + col;
      if (pathClosed[neighbor]) continue;
      const tentative = pathGScore[current] + 1;
      if (tentative < pathGScore[neighbor]) {
        pathCameFrom[neighbor] = current;
        pathGScore[neighbor] = tentative;
        pathFScore[neighbor] = tentative + Math.abs(col - goal.col) + Math.abs(row - goal.row);
        if (!pathInOpen[neighbor]) {
          open.push(neighbor);
          pathInOpen[neighbor] = 1;
        }
      }
    }
  }
  return [];
}

export function lerpAngle(from, to, amount) {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + difference * amount;
}

function seededRandom(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = seededRandom(50421);
const dummy = new THREE.Object3D();

function tileDistance(a, b) {
  return Math.hypot(a.col - b.col, a.row - b.row);
}

function shuffledOpenTiles() {
  const tiles = openSpawnTiles.slice();
  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
}

export function pickPlayerSpawn() {
  return openSpawnTiles[Math.floor(Math.random() * openSpawnTiles.length)];
}

// Reparte los hostiles lejos del jugador y entre sí. La segunda pasada relaja
// las distancias solo si el mapa no permitiera colocar a todos.
export function pickEnemySpawns(count, playerTile, minSeparation = 6, playerClearance = 9) {
  const candidates = shuffledOpenTiles();
  const chosen = [];
  for (const tile of candidates) {
    if (chosen.length >= count) break;
    if (playerTile && tileDistance(playerTile, tile) < playerClearance) continue;
    if (chosen.some((other) => tileDistance(other, tile) < minSeparation)) continue;
    chosen.push(tile);
  }
  if (chosen.length < count) {
    for (const tile of candidates) {
      if (chosen.length >= count) break;
      if (chosen.includes(tile)) continue;
      if (playerTile && tileDistance(playerTile, tile) < 3) continue;
      chosen.push(tile);
    }
  }
  return chosen;
}

export function randomOpenTile() {
  return openSpawnTiles[Math.floor(Math.random() * openSpawnTiles.length)];
}

// Capacidad máxima: se reutilizan las mismas InstancedMesh al cambiar de sector.
const MAX_CELLS = ROWS * COLS;
floorMesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(TILE * 0.97, 0.28, TILE * 0.97),
  new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.24, roughness: 0.82 }),
  MAX_CELLS,
);
floorMesh.receiveShadow = true;
floorMesh.frustumCulled = false;
scene.add(floorMesh);

wallMesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(TILE * 0.96, 1.5, TILE * 0.96),
  new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.58, roughness: 0.38 }),
  MAX_CELLS,
);
wallMesh.castShadow = true;
wallMesh.receiveShadow = true;
wallMesh.frustumCulled = false;
capMesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1.42, 0.055, 1.42),
  new THREE.MeshStandardMaterial({
    color: 0x254353,
    emissive: 0x0b2633,
    emissiveIntensity: 0.45,
    metalness: 0.7,
    roughness: 0.3,
  }),
  MAX_CELLS,
);
capMesh.frustumCulled = false;
scene.add(wallMesh, capMesh);

const gridPoints = [];
for (let col = 0; col <= COLS; col += 1) {
  const x = col * TILE - HALF_W;
  gridPoints.push(x, 0.009, -HALF_D, x, 0.009, HALF_D);
}
for (let row = 0; row <= ROWS; row += 1) {
  const z = row * TILE - HALF_D;
  gridPoints.push(-HALF_W, 0.009, z, HALF_W, 0.009, z);
}
const gridGeometry = new THREE.BufferGeometry();
gridGeometry.setAttribute("position", new THREE.Float32BufferAttribute(gridPoints, 3));
gridLines = new THREE.LineSegments(
  gridGeometry,
  new THREE.LineBasicMaterial({ color: 0x2a5264, transparent: true, opacity: 0.24 }),
);
scene.add(gridLines);

basePlane = new THREE.Mesh(
  new THREE.PlaneGeometry(180, 180),
  new THREE.MeshStandardMaterial({ color: 0x04070c, metalness: 0.08, roughness: 0.96 }),
);
basePlane.rotation.x = -Math.PI / 2;
basePlane.position.y = -0.31;
basePlane.receiveShadow = true;
scene.add(basePlane);

function applyTheme(level) {
  const theme = level.theme;
  scene.background.set(theme.background);
  scene.fog.color.set(theme.fog);
  keyLight.color.set(theme.key);
  capMesh.material.color.set(theme.cap);
  capMesh.material.emissive.set(theme.capEmissive);
  gridLines.material.color.set(theme.grid);
  basePlane.material.color.set(theme.background);
  if (dust) dust.material.color.set(theme.dust);
  if (cyanLight) cyanLight.color.set(theme.accent);
  if (magentaLight) {
    magentaLight.color.set(theme.accent);
    magentaLight.color.offsetHSL(0.45, 0, 0.04);
  }
}

// Reconstruye rejilla, instancias y lista de tiles libres para el sector dado.
export function buildMap(level = LEVELS[0]) {
  currentLevel = level;
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      grid[row][col] = row === 0 || col === 0 || row === ROWS - 1 || col === COLS - 1 ? 1 : 0;
    }
  }
  for (const [col, row, width, height] of level.walls) applyWallRect(col, row, width, height);

  floorCells = [];
  wallCells = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      (grid[row][col] ? wallCells : floorCells).push({ col, row });
    }
  }

  const floorPalette = level.theme.floor;
  floorMesh.count = floorCells.length;
  floorCells.forEach(({ col, row }, index) => {
    const position = tileCenter(col, row);
    dummy.position.set(position.x, -0.14, position.z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    floorMesh.setMatrixAt(index, dummy.matrix);
    floorMesh.setColorAt(
      index,
      new THREE.Color(floorPalette[Math.floor(random() * floorPalette.length)]),
    );
  });
  floorMesh.instanceMatrix.needsUpdate = true;
  if (floorMesh.instanceColor) floorMesh.instanceColor.needsUpdate = true;

  const wallPalette = level.theme.wall;
  wallMesh.count = wallCells.length;
  capMesh.count = wallCells.length;
  wallCells.forEach(({ col, row }, index) => {
    const position = tileCenter(col, row);
    dummy.position.set(position.x, 0.75, position.z);
    dummy.updateMatrix();
    wallMesh.setMatrixAt(index, dummy.matrix);
    wallMesh.setColorAt(
      index,
      new THREE.Color(wallPalette[Math.floor(random() * wallPalette.length)]),
    );
    dummy.position.y = 1.525;
    dummy.updateMatrix();
    capMesh.setMatrixAt(index, dummy.matrix);
  });
  wallMesh.instanceMatrix.needsUpdate = true;
  if (wallMesh.instanceColor) wallMesh.instanceColor.needsUpdate = true;
  capMesh.instanceMatrix.needsUpdate = true;

  // Un tile es válido para aparecer si tiene los 8 vecinos libres: así cualquier
  // nave (incluido el Titán, radio 0.82) cabe sin quedar incrustada en un muro.
  openSpawnTiles = floorCells.filter(({ col, row }) => {
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (isWallTile(col + dc, row + dr)) return false;
      }
    }
    return true;
  });

  applyTheme(level);
  hideSpawnPads();
  mapBuiltListeners.forEach((listener) => listener(level));
  return currentLevel;
}

function createSpawnPad(color) {
  const group = new THREE.Group();
  const fill = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 40),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.075, depthWrite: false }),
  );
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.016;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.01, 40),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  group.add(fill, ring);
  group.visible = false;
  group.userData.fillMaterial = fill.material;
  group.userData.ringMaterial = ring.material;
  scene.add(group);
  return group;
}

// Las balizas de aparición se reposicionan en cada partida según los spawns
// aleatorios. Se desvanecen en el primer segundo y medio: antes quedaban
// encendidas toda la partida y dejaban un halo extraño bajo cada nave.
const playerPad = createSpawnPad(0x55efff);
const enemyPads = Array.from({ length: MAX_ENEMIES }, (_, index) => (
  createSpawnPad(ENEMY_COLORS[index % ENEMY_COLORS.length])
));

const SPAWN_PAD_FADE = 1.4;
const PAD_FILL_OPACITY = 0.075;
const PAD_RING_OPACITY = 0.48;
let spawnPadFade = 0;

function setPadOpacity(pad, amount) {
  pad.userData.fillMaterial.opacity = PAD_FILL_OPACITY * amount;
  pad.userData.ringMaterial.opacity = PAD_RING_OPACITY * amount;
}

export function hideSpawnPads() {
  spawnPadFade = 0;
  playerPad.visible = false;
  enemyPads.forEach((pad) => {
    pad.visible = false;
  });
}

export function updateSpawnPads(playerSpawn, enemySpawns, enemyColors = ENEMY_COLORS) {
  spawnPadFade = SPAWN_PAD_FADE;
  if (playerSpawn) {
    playerPad.position.copy(tileCenter(playerSpawn.col, playerSpawn.row));
    setPadOpacity(playerPad, 1);
    playerPad.visible = true;
  }
  enemyPads.forEach((pad, index) => {
    const spawn = enemySpawns[index];
    if (!spawn) {
      pad.visible = false;
      return;
    }
    pad.position.copy(tileCenter(spawn.col, spawn.row));
    const color = enemyColors[index] ?? ENEMY_COLORS[index % ENEMY_COLORS.length];
    pad.userData.fillMaterial.color.set(color);
    pad.userData.ringMaterial.color.set(color);
    setPadOpacity(pad, 1);
    pad.visible = true;
  });
}

// Fundido suave tras el spawn; al llegar a cero las balizas desaparecen.
export function updateSpawnPadsFade(dt) {
  if (spawnPadFade <= 0) return;
  spawnPadFade = Math.max(0, spawnPadFade - dt);
  const eased = (spawnPadFade / SPAWN_PAD_FADE) ** 2;
  [playerPad, ...enemyPads].forEach((pad) => {
    if (pad.visible) setPadOpacity(pad, eased);
  });
  if (spawnPadFade === 0) hideSpawnPads();
}

const dustCount = lowPowerDevice ? 300 : 520;
const dustPositions = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i += 1) {
  dustPositions[i * 3] = (random() - 0.5) * COLS * TILE;
  dustPositions[i * 3 + 1] = 0.25 + random() * 3.5;
  dustPositions[i * 3 + 2] = (random() - 0.5) * ROWS * TILE;
}
const dustGeometry = new THREE.BufferGeometry();
dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
export const dust = new THREE.Points(
  dustGeometry,
  new THREE.PointsMaterial({
    color: 0x69b7ce,
    size: 0.035,
    transparent: true,
    opacity: 0.43,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }),
);
scene.add(dust);

// Primer sector por defecto; game.js llama a buildMap en cada cambio de nivel.
buildMap(LEVELS[0]);

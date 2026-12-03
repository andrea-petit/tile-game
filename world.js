import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { $, coarsePointer, mobileDevice, lowPowerDevice, MAX_PIXEL_RATIO } from "./core.js";

export const TILE = 2;
export const COLS = 25;
export const ROWS = 19;
export const HALF_W = (COLS * TILE) / 2;
export const HALF_D = (ROWS * TILE) / 2;
export const PLAYER_SPAWN = { col: 2, row: 16 };
export const ENEMY_SPAWNS = [
  { col: 2, row: 2 },
  { col: 22, row: 2 },
  { col: 12, row: 4 },
  { col: 22, row: 16 },
  { col: 2, row: 8 },
];
export const ENEMY_COLORS = [0xff496c, 0xff914d, 0xc472ff, 0xff5d9d, 0xffc44d];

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
scene.fog = new THREE.Fog(0x050810, 37, 82);

export const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  0.1,
  130,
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
keyLight.position.set(-12, 26, 14);
keyLight.castShadow = !coarsePointer;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -29;
keyLight.shadow.camera.right = 29;
keyLight.shadow.camera.top = 29;
keyLight.shadow.camera.bottom = -29;
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 75;
keyLight.shadow.normalBias = 0.025;
keyLight.shadow.bias = -0.00025;
scene.add(keyLight);

// Las luces puntuales extra son caras por fragmento; en móviles se omiten.
if (!mobileDevice) {
  const cyanLight = new THREE.PointLight(0x28ddef, 48, 22, 2);
  cyanLight.position.set(-16, 4, -4);
  scene.add(cyanLight);
  const magentaLight = new THREE.PointLight(0xff3c78, 34, 20, 2);
  magentaLight.position.set(16, 3, 5);
  scene.add(magentaLight);
}

export const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
function wallRect(col, row, width, height) {
  for (let r = row; r < row + height; r += 1) {
    for (let c = col; c < col + width; c += 1) {
      if (r > 0 && r < ROWS - 1 && c > 0 && c < COLS - 1) grid[r][c] = 1;
    }
  }
}
for (let row = 0; row < ROWS; row += 1) {
  for (let col = 0; col < COLS; col += 1) {
    if (row === 0 || col === 0 || row === ROWS - 1 || col === COLS - 1) grid[row][col] = 1;
  }
}
wallRect(4, 3, 4, 1);
wallRect(17, 3, 4, 1);
wallRect(11, 2, 3, 1);
wallRect(7, 6, 2, 3);
wallRect(16, 6, 2, 3);
wallRect(11, 7, 3, 2);
wallRect(3, 10, 4, 1);
wallRect(18, 10, 4, 1);
wallRect(9, 12, 2, 2);
wallRect(14, 12, 2, 2);
wallRect(5, 15, 3, 1);
wallRect(17, 15, 3, 1);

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
const floorCells = [];
const wallCells = [];
for (let row = 0; row < ROWS; row += 1) {
  for (let col = 0; col < COLS; col += 1) {
    (grid[row][col] ? wallCells : floorCells).push({ col, row });
  }
}

const floorMesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(TILE * 0.97, 0.28, TILE * 0.97),
  new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.24, roughness: 0.82 }),
  floorCells.length,
);
floorMesh.receiveShadow = true;
const floorPalette = [0x101d29, 0x122230, 0x0d1a26];
floorCells.forEach(({ col, row }, index) => {
  const position = tileCenter(col, row);
  dummy.position.set(position.x, -0.14, position.z);
  dummy.rotation.set(0, 0, 0);
  dummy.updateMatrix();
  floorMesh.setMatrixAt(index, dummy.matrix);
  floorMesh.setColorAt(index, new THREE.Color(floorPalette[Math.floor(random() * floorPalette.length)]));
});
floorMesh.instanceMatrix.needsUpdate = true;
floorMesh.instanceColor.needsUpdate = true;
scene.add(floorMesh);

const wallMesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(TILE * 0.96, 1.5, TILE * 0.96),
  new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.58, roughness: 0.38 }),
  wallCells.length,
);
wallMesh.castShadow = true;
wallMesh.receiveShadow = true;
const capMesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1.42, 0.055, 1.42),
  new THREE.MeshStandardMaterial({
    color: 0x254353,
    emissive: 0x0b2633,
    emissiveIntensity: 0.45,
    metalness: 0.7,
    roughness: 0.3,
  }),
  wallCells.length,
);
const wallPalette = [0x203442, 0x253b49, 0x1b303e];
wallCells.forEach(({ col, row }, index) => {
  const position = tileCenter(col, row);
  dummy.position.set(position.x, 0.75, position.z);
  dummy.updateMatrix();
  wallMesh.setMatrixAt(index, dummy.matrix);
  wallMesh.setColorAt(index, new THREE.Color(wallPalette[Math.floor(random() * wallPalette.length)]));
  dummy.position.y = 1.525;
  dummy.updateMatrix();
  capMesh.setMatrixAt(index, dummy.matrix);
});
wallMesh.instanceMatrix.needsUpdate = true;
wallMesh.instanceColor.needsUpdate = true;
capMesh.instanceMatrix.needsUpdate = true;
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
scene.add(new THREE.LineSegments(
  gridGeometry,
  new THREE.LineBasicMaterial({ color: 0x2a5264, transparent: true, opacity: 0.24 }),
));

const basePlane = new THREE.Mesh(
  new THREE.PlaneGeometry(180, 180),
  new THREE.MeshStandardMaterial({ color: 0x04070c, metalness: 0.08, roughness: 0.96 }),
);
basePlane.rotation.x = -Math.PI / 2;
basePlane.position.y = -0.31;
basePlane.receiveShadow = true;
scene.add(basePlane);

function createSpawnPad(col, row, color) {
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
  group.position.copy(tileCenter(col, row));
  scene.add(group);
}
createSpawnPad(PLAYER_SPAWN.col, PLAYER_SPAWN.row, 0x55efff);
ENEMY_SPAWNS.forEach((spawn, index) => createSpawnPad(spawn.col, spawn.row, ENEMY_COLORS[index]));

const dustPositions = new Float32Array(330 * 3);
for (let i = 0; i < 330; i += 1) {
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
import * as THREE from "three";
import { scene } from "../world.js";
import { mobileDevice, lowPowerDevice } from "../core.js";

const spawnColor = new THREE.Color();

class ParticleSystem {
  constructor(max = 520) {
    this.max = max;
    this.cursor = 0;
    this.active = 0;
    this.positions = new Float32Array(max * 3).fill(-999);
    this.colors = new Float32Array(max * 3);
    this.baseColors = new Float32Array(max * 3);
    this.velocities = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(this.colors, 3));
    this.points = new THREE.Points(
      this.geometry,
      new THREE.PointsMaterial({
        size: 0.17,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  spawn(position, colorValue, count = 12, power = 4) {
    spawnColor.set(colorValue);
    for (let n = 0; n < count; n += 1) {
      let index = -1;
      for (let attempt = 0; attempt < this.max; attempt += 1) {
        const candidate = (this.cursor + attempt) % this.max;
        if (this.life[candidate] <= 0) {
          index = candidate;
          this.cursor = (candidate + 1) % this.max;
          break;
        }
      }
      if (index < 0) return;
      const i3 = index * 3;
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.2 + Math.random() * 0.8);
      this.positions[i3] = position.x;
      this.positions[i3 + 1] = position.y;
      this.positions[i3 + 2] = position.z;
      this.velocities[i3] = Math.cos(angle) * speed;
      this.velocities[i3 + 1] = (0.18 + Math.random() * 0.9) * power * 0.58;
      this.velocities[i3 + 2] = Math.sin(angle) * speed;
      this.life[index] = 0.35 + Math.random() * 0.65;
      this.maxLife[index] = this.life[index];
      this.baseColors[i3] = spawnColor.r;
      this.baseColors[i3 + 1] = spawnColor.g;
      this.baseColors[i3 + 2] = spawnColor.b;
      this.active += 1;
    }
  }

  update(dt) {
    if (this.active <= 0) return;
    const drag = Math.exp(-1.65 * dt);
    let alive = 0;
    for (let i = 0; i < this.max; i += 1) {
      if (this.life[i] <= 0) continue;
      const i3 = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.positions[i3 + 1] = -999;
        this.colors[i3] = this.colors[i3 + 1] = this.colors[i3 + 2] = 0;
        continue;
      }
      alive += 1;
      this.velocities[i3] *= drag;
      this.velocities[i3 + 1] = this.velocities[i3 + 1] * drag - 2.4 * dt;
      this.velocities[i3 + 2] *= drag;
      this.positions[i3] += this.velocities[i3] * dt;
      this.positions[i3 + 1] += this.velocities[i3 + 1] * dt;
      this.positions[i3 + 2] += this.velocities[i3 + 2] * dt;
      const fade = Math.max(0, this.life[i] / this.maxLife[i]);
      this.colors[i3] = this.baseColors[i3] * fade;
      this.colors[i3 + 1] = this.baseColors[i3 + 1] * fade;
      this.colors[i3 + 2] = this.baseColors[i3 + 2] * fade;
    }
    this.active = alive;
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }

  clear() {
    this.active = 0;
    this.life.fill(0);
    this.positions.fill(-999);
    this.colors.fill(0);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }
}

export const particles = new ParticleSystem(lowPowerDevice ? 260 : 520);
export const shockwaves = [];
const shockwaveGeometry = new THREE.RingGeometry(0.7, 0.79, 48);

export function spawnShockwave(position, color, maxScale = 3.4) {
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(shockwaveGeometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(position.x, 0.07, position.z);
  mesh.scale.setScalar(0.2);
  scene.add(mesh);
  shockwaves.push({ mesh, life: 0.55, maxLife: 0.55, maxScale });
}

export function updateShockwaves(dt) {
  for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
    const wave = shockwaves[i];
    wave.life -= dt;
    if (wave.life <= 0) {
      scene.remove(wave.mesh);
      wave.mesh.material.dispose();
      shockwaves.splice(i, 1);
      continue;
    }
    const progress = 1 - wave.life / wave.maxLife;
    wave.mesh.scale.setScalar(0.2 + progress * wave.maxScale);
    wave.mesh.material.opacity = (1 - progress) * 0.75;
  }
}

export function clearShockwaves() {
  for (const wave of shockwaves) {
    scene.remove(wave.mesh);
    wave.mesh.material.dispose();
  }
  shockwaves.length = 0;
}

function makeShadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(64, 64, 4, 64, 64, 62);
  gradient.addColorStop(0, "rgba(0,0,0,0.72)");
  gradient.addColorStop(0.45, "rgba(0,0,0,0.38)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createHullGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.3);
  shape.lineTo(0.98, -0.88);
  shape.lineTo(0.38, -0.6);
  shape.lineTo(0, -0.84);
  shape.lineTo(-0.38, -0.6);
  shape.lineTo(-0.98, -0.88);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: 0.38,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.075,
    bevelThickness: 0.075,
    curveSegments: 1,
  });
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, 0.19, 0);
  geometry.computeVertexNormals();
  return geometry;
}

const hullGeometry = createHullGeometry();
const hullEdges = new THREE.EdgesGeometry(hullGeometry, 24);
const cockpitGeometry = new THREE.OctahedronGeometry(0.32, 0);
const barrelGeometry = new THREE.CylinderGeometry(0.085, 0.12, 0.9, 8);
barrelGeometry.rotateX(Math.PI / 2);
const engineGeometry = new THREE.SphereGeometry(0.13, 10, 8);
const muzzleGeometry = new THREE.SphereGeometry(0.13, 8, 8);
const hoverRingGeometry = new THREE.RingGeometry(0.57, 0.67, 40);
const shieldGeometry = new THREE.SphereGeometry(1, 20, 14);
const barrelMaterial = new THREE.MeshStandardMaterial({
  color: 0x17232d,
  metalness: 0.9,
  roughness: 0.22,
});
const shadowMaterial = new THREE.MeshBasicMaterial({
  map: makeShadowTexture(),
  transparent: true,
  opacity: 0.62,
  depthWrite: false,
});

export function createHoverTank(color, isEnemy = false) {
  const group = new THREE.Group();
  // clearcoat exige el shader físico (más caro); en móviles usamos el estándar.
  const bodyMaterial = mobileDevice
    ? new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: isEnemy ? 0.12 : 0.16,
        metalness: 0.72,
        roughness: 0.25,
        flatShading: true,
      })
    : new THREE.MeshPhysicalMaterial({
        color,
        emissive: color,
        emissiveIntensity: isEnemy ? 0.12 : 0.16,
        metalness: 0.72,
        roughness: 0.25,
        clearcoat: 0.9,
        clearcoatRoughness: 0.16,
        flatShading: true,
      });
  const body = new THREE.Mesh(hullGeometry, bodyMaterial);
  body.position.y = 0.88;
  body.castShadow = !lowPowerDevice;
  body.receiveShadow = !lowPowerDevice;
  group.add(body);

  const edgeMaterial = new THREE.LineBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(1.7),
    transparent: true,
    opacity: 0.7,
  });
  body.add(new THREE.LineSegments(hullEdges, edgeMaterial));

  const cockpitMaterial = mobileDevice
    ? new THREE.MeshStandardMaterial({
        color: 0x3d8a94,
        emissive: color,
        emissiveIntensity: 0.36,
        metalness: 0.4,
        roughness: 0.12,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x3d8a94,
        emissive: color,
        emissiveIntensity: 0.36,
        metalness: 0.4,
        roughness: 0.12,
        clearcoat: 1,
      });
  const cockpit = new THREE.Mesh(cockpitGeometry, cockpitMaterial);
  cockpit.scale.set(0.78, 0.55, 1.15);
  cockpit.position.set(0, 1.16, 0.12);
  cockpit.castShadow = !lowPowerDevice;
  group.add(cockpit);

  const barrel = new THREE.Mesh(barrelGeometry, barrelMaterial);
  barrel.position.set(0, 0.93, 0.98);
  barrel.castShadow = !lowPowerDevice;
  group.add(barrel);

  const muzzleMaterial = new THREE.MeshBasicMaterial({ color });
  const muzzle = new THREE.Mesh(muzzleGeometry, muzzleMaterial);
  muzzle.position.set(0, 0.93, 1.45);
  group.add(muzzle);

  const engineMaterial = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const engineA = new THREE.Mesh(engineGeometry, engineMaterial);
  const engineB = new THREE.Mesh(engineGeometry, engineMaterial);
  engineA.position.set(-0.37, 0.88, -0.76);
  engineB.position.set(0.37, 0.88, -0.76);
  engineA.scale.z = engineB.scale.z = 1.9;
  group.add(engineA, engineB);

  const hoverMaterial = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const hoverRing = new THREE.Mesh(hoverRingGeometry, hoverMaterial);
  hoverRing.rotation.x = -Math.PI / 2;
  hoverRing.position.y = 0.17;
  group.add(hoverRing);

  const shieldMaterial = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shield = new THREE.Mesh(shieldGeometry, shieldMaterial);
  shield.position.y = 0.85;
  shield.scale.setScalar(1.6);
  shield.visible = false;
  group.add(shield);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.8), shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.035;
  group.add(shadow);

  return {
    group,
    body,
    bodyMaterial,
    edgeMaterial,
    cockpit,
    cockpitMaterial,
    muzzle,
    muzzleMaterial,
    engineA,
    engineB,
    engineMaterial,
    hoverRing,
    hoverMaterial,
    shield,
    shieldMaterial,
    shadow,
  };
}

export function disposeTank(tank) {
  if (!tank) return;
  scene.remove(tank.group);
  tank.bodyMaterial.dispose();
  tank.edgeMaterial.dispose();
  tank.cockpitMaterial.dispose();
  tank.muzzleMaterial.dispose();
  tank.engineMaterial.dispose();
  tank.hoverMaterial.dispose();
  tank.shieldMaterial?.dispose();
  tank.shadow.geometry.dispose();
  tank.barMaterial?.dispose();
  tank.barBackMaterial?.dispose();
}

export const bulletGeometry = new THREE.SphereGeometry(1, 9, 7);
export const playerBulletMaterial = new THREE.MeshBasicMaterial({ color: 0x9dffff });
export const enemyBulletMaterial = new THREE.MeshBasicMaterial({ color: 0xff6688 });

// Los proyectiles enemigos se tiñen según el arquetipo. El material se cachea
// por color para no crear uno nuevo por disparo.
const enemyBulletMaterials = new Map();
export function enemyBulletMaterialFor(color) {
  let material = enemyBulletMaterials.get(color);
  if (!material) {
    material = new THREE.MeshBasicMaterial({ color });
    enemyBulletMaterials.set(color, material);
  }
  return material;
}

// Drops de poder: un octaedro giratorio, un anillo en el suelo y un haz tenue.
const pickupCoreGeometry = new THREE.OctahedronGeometry(0.4, 0);
const pickupRingGeometry = new THREE.RingGeometry(0.55, 0.7, 6);
const pickupBeamGeometry = new THREE.CylinderGeometry(0.13, 0.02, 2.6, 8, 1, true);
const pickupCoreMaterials = new Map();

function pickupCoreMaterial(color) {
  let material = pickupCoreMaterials.get(color);
  if (!material) {
    material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    pickupCoreMaterials.set(color, material);
  }
  return material;
}

export function createPickupMesh(color) {
  const group = new THREE.Group();
  const core = new THREE.Mesh(pickupCoreGeometry, pickupCoreMaterial(color));
  core.position.y = 1.05;
  const ringMaterial = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(pickupRingGeometry, ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  const beam = new THREE.Mesh(pickupBeamGeometry, ringMaterial);
  beam.position.y = 1.3;
  group.add(core, ring, beam);
  scene.add(group);
  return { group, core, ring };
}

export function disposePickupMesh(pickup) {
  scene.remove(pickup.group);
  pickup.ring.material.dispose();
}

// Columna de energía de la aparición del jefe: un cilindro abierto que sube y
// se desvanece. Es puro efecto visual, no colisiona ni hace daño.
const bossPillarGeometry = new THREE.CylinderGeometry(1.5, 2.6, 14, 24, 1, true);
export const bossPillars = [];

export function spawnBossPillar(position, color = 0xff3c78) {
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(bossPillarGeometry, material);
  mesh.position.set(position.x, 7, position.z);
  scene.add(mesh);
  bossPillars.push({ mesh, life: 1.3, maxLife: 1.3 });
}

export function updateBossPillars(dt) {
  for (let i = bossPillars.length - 1; i >= 0; i -= 1) {
    const pillar = bossPillars[i];
    pillar.life -= dt;
    if (pillar.life <= 0) {
      scene.remove(pillar.mesh);
      pillar.mesh.material.dispose();
      bossPillars.splice(i, 1);
      continue;
    }
    const progress = 1 - pillar.life / pillar.maxLife;
    pillar.mesh.material.opacity = (1 - progress) * 0.55;
    pillar.mesh.scale.setScalar(0.65 + progress * 0.7);
  }
}

export function clearBossPillars() {
  for (const pillar of bossPillars) {
    scene.remove(pillar.mesh);
    pillar.mesh.material.dispose();
  }
  bossPillars.length = 0;
}
import * as THREE from "three";
import { scene } from "./world.js";
import { tileCenter } from "./world.js";
import {
  bulletGeometry,
  createHoverTank,
  enemyBulletMaterial,
  enemyBulletMaterialFor,
  playerBulletMaterial,
} from "./presentation/effects.js";

const Z_AXIS = new THREE.Vector3(0, 0, 1);

function headingToCenter(position) {
  return Math.atan2(-position.x, -position.z);
}

export function createPlayer(spawn, modifiers = {}) {
  const tank = createHoverTank(0x1cc6da, false);
  tank.group.position.copy(tileCenter(spawn.col, spawn.row));
  const heading = headingToCenter(tank.group.position);
  tank.group.rotation.y = heading;
  const light = new THREE.PointLight(0x42efff, 2.2, 5.5, 2);
  light.position.y = 0.25;
  tank.group.add(light);
  scene.add(tank.group);
  const maxHealth = 100 + (modifiers.maxHealth || 0);
  return {
    ...tank,
    health: maxHealth,
    maxHealth,
    alive: true,
    radius: 0.7,
    velocity: new THREE.Vector3(),
    heading,
    fireCooldown: 0,
    invulnerable: 0,
    flash: 0,
    recoil: 0,
    shieldHealth: 0,
    upgradeShield: 0,
    regen: modifiers.regen || 0,
    buffs: { rapid: 0, power: 0, triple: 0, shield: 0, speed: 0 },
  };
}

export function createEnemy(spawn, index, profile) {
  const color = profile.color;
  const tank = createHoverTank(color, true);
  tank.group.position.copy(tileCenter(spawn.col, spawn.row));
  const heading = headingToCenter(tank.group.position);
  tank.group.rotation.y = heading;
  tank.group.scale.setScalar(profile.scale);

  const barBackMaterial = new THREE.SpriteMaterial({
    color: 0x071019,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const barBack = new THREE.Sprite(barBackMaterial);
  barBack.position.y = 2.02;
  barBack.scale.set(1.5, 0.13, 1);
  tank.group.add(barBack);

  const barMaterial = new THREE.SpriteMaterial({
    color,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const bar = new THREE.Sprite(barMaterial);
  bar.position.y = 2.02;
  bar.position.z = 0.005;
  bar.scale.set(1.38, 0.065, 1);
  tank.group.add(bar);
  scene.add(tank.group);

  // Pequeña variación individual: dos naves del mismo arquetipo no son idénticas.
  const health = Math.round(profile.health * (0.9 + Math.random() * 0.2));

  return {
    ...tank,
    index,
    color,
    profile,
    health,
    maxHealth: health,
    alive: true,
    radius: profile.radius,
    speed: profile.speed * (0.94 + Math.random() * 0.12),
    heading,
    fireCooldown: 0.9 + Math.random() * 1.6,
    burstLeft: 0,
    burstTimer: 0,
    pathTimer: Math.random() * 0.5,
    path: [],
    pathIndex: 0,
    strafe: (Math.random() < 0.5 ? 1 : -1) * profile.strafe,
    flash: 0,
    los: false,
    losTimer: Math.random() * 0.12,
    bar,
    barMaterial,
    barBack,
    barBackMaterial,
  };
}

export function createBullet(owner, position, direction, speed, damage, options = {}) {
  const friendly = owner === "player";
  const scale = options.scale ?? 1;
  const material = friendly
    ? playerBulletMaterial
    : options.color
      ? enemyBulletMaterialFor(options.color)
      : enemyBulletMaterial;
  const mesh = new THREE.Mesh(bulletGeometry, material);
  mesh.position.copy(position);
  mesh.scale.set(
    0.11 * scale,
    0.11 * scale,
    (friendly ? 0.62 : 0.48) * scale,
  );
  mesh.quaternion.setFromUnitVectors(Z_AXIS, direction);
  scene.add(mesh);
  return {
    owner,
    mesh,
    velocity: direction.clone().multiplyScalar(speed),
    damage,
    life: friendly ? 1.8 : 2.9,
    radius: friendly ? 0.82 : 0.72 + 0.12 * scale,
  };
}

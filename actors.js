import * as THREE from "three";
import { scene } from "./world.js";
import { ENEMY_COLORS, PLAYER_SPAWN, tileCenter } from "./world.js";
import {
  bulletGeometry,
  createHoverTank,
  enemyBulletMaterial,
  playerBulletMaterial,
} from "./effects.js";

const Z_AXIS = new THREE.Vector3(0, 0, 1);

export function createPlayer() {
  const tank = createHoverTank(0x1cc6da, false);
  tank.group.position.copy(tileCenter(PLAYER_SPAWN.col, PLAYER_SPAWN.row));
  tank.group.rotation.y = Math.PI;
  const light = new THREE.PointLight(0x42efff, 2.2, 5.5, 2);
  light.position.y = 0.25;
  tank.group.add(light);
  scene.add(tank.group);
  return {
    ...tank,
    health: 100,
    alive: true,
    radius: 0.7,
    velocity: new THREE.Vector3(),
    heading: Math.PI,
    fireCooldown: 0,
    invulnerable: 0,
    flash: 0,
    recoil: 0,
  };
}

export function createEnemy(spawn, index) {
  const color = ENEMY_COLORS[index];
  const tank = createHoverTank(color, true);
  tank.group.position.copy(tileCenter(spawn.col, spawn.row));
  tank.group.rotation.y = Math.PI;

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

  return {
    ...tank,
    index,
    color,
    health: 60,
    maxHealth: 60,
    alive: true,
    radius: 0.68,
    speed: 2.45 + index * 0.13,
    heading: Math.PI,
    fireCooldown: 0.8 + Math.random() * 1.4,
    pathTimer: Math.random() * 0.5,
    path: [],
    pathIndex: 0,
    strafe: index % 2 ? 1 : -1,
    flash: 0,
    los: false,
    losTimer: Math.random() * 0.12,
    bar,
    barMaterial,
    barBack,
    barBackMaterial,
  };
}

export function createBullet(owner, position, direction, speed, damage) {
  const friendly = owner === "player";
  const mesh = new THREE.Mesh(
    bulletGeometry,
    friendly ? playerBulletMaterial : enemyBulletMaterial,
  );
  mesh.position.copy(position);
  mesh.scale.set(0.11, 0.11, friendly ? 0.62 : 0.48);
  mesh.quaternion.setFromUnitVectors(Z_AXIS, direction);
  scene.add(mesh);
  return {
    owner,
    mesh,
    velocity: direction.clone().multiplyScalar(speed),
    damage,
    life: friendly ? 1.8 : 2.7,
  };
}
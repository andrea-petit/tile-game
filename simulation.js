import * as THREE from "three";
import { GAME_DURATION, numberFormat, ui, reducedMotion } from "./core.js";
import { LEVELS } from "./levels.js";
import {
  buildMap,
  findPath,
  hasLineOfSight,
  isSolidWorld,
  lerpAngle,
  moveCircle,
  pickEnemySpawns,
  pickPlayerSpawn,
  randomOpenTile,
  tileCenter,
  updateSpawnPads,
  worldToTile,
} from "./world.js";
import { createBullet, createEnemy, createPlayer } from "./actors.js";
import { pickEnemyProfiles, tuneProfile } from "./enemies.js";
import { createModifiers } from "./upgrades.js";
import { randomPowerup } from "./powerups.js";
import {
  clearShockwaves,
  createPickupMesh,
  disposePickupMesh,
  disposeTank,
  particles,
  spawnShockwave,
  updateShockwaves,
} from "./effects.js";
import { scene } from "./world.js";
import { showEvent } from "./interface.js";

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const PICKUP_LIFETIME = 22;
const MAX_PICKUPS = 3;
const SHIELD_HEALTH = 60;

// Vectores reutilizables: evita cientos de asignaciones por frame y las pausas de GC.
const _toPlayer = new THREE.Vector3();
const _direction = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _strafe = new THREE.Vector3();
const _away = new THREE.Vector3();
const _waypoint = new THREE.Vector3();
const _move = new THREE.Vector3();
const _aim = new THREE.Vector3();
const _shotTarget = new THREE.Vector3();
const _shotDirection = new THREE.Vector3();
const _shotPosition = new THREE.Vector3();

export class Simulation {
  constructor(sound, onFinish) {
    this.sound = sound;
    this.onFinish = onFinish;
    this.player = null;
    this.enemies = [];
    this.bullets = [];
    this.pickups = [];
    this.active = false;
    this.elapsed = 0;
    this.score = 0;
    this.kills = 0;
    this.shots = 0;
    this.hits = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = 0;
    this.lastCountdownSecond = 6;
    this.pickupTimer = 0;
    this.level = LEVELS[0];
    this.duration = GAME_DURATION;
    this.modifiers = createModifiers();
    this.pickupMin = 6;
    this.pickupMax = 13;
    this.ragePerKill = 0.09;
    this.maxRage = 0.54;
  }

  clear() {
    if (this.player) disposeTank(this.player);
    this.enemies.forEach((enemy) => disposeTank(enemy));
    this.player = null;
    this.enemies = [];
    this.bullets.forEach((bullet) => scene.remove(bullet.mesh));
    this.bullets = [];
    this.pickups.forEach((pickup) => disposePickupMesh(pickup.visual));
    this.pickups = [];
    clearShockwaves();
    particles.clear();
  }

  reset(level = LEVELS[0], modifiers = null) {
    this.clear();
    this.level = level;
    this.duration = level.duration ?? GAME_DURATION;
    this.modifiers = { ...createModifiers(), ...(modifiers || {}) };
    buildMap(level);

    // Cada partida sortea posiciones y arquetipos: no hay dos arenas iguales.
    const playerSpawn = pickPlayerSpawn();
    const spawnRule = level.spawn || {};
    const enemySpawns = pickEnemySpawns(
      level.enemies,
      playerSpawn,
      spawnRule.separation ?? 5,
      spawnRule.clearance ?? 7,
    );
    const profiles = pickEnemyProfiles(level.enemies, level.pool)
      .map((profile) => tuneProfile(profile, level.difficulty));

    // El último hostil del sector final es un Titán con stats propios.
    if (level.boss && profiles.length) {
      const base = profiles[profiles.length - 1];
      profiles[profiles.length - 1] = {
        ...base,
        name: level.boss.name,
        health: base.health * level.boss.health,
        scale: base.scale * level.boss.scale,
        damage: base.damage * level.boss.damage,
        speed: base.speed * level.boss.speed,
        color: level.boss.color ?? base.color,
      };
    }

    this.player = createPlayer(playerSpawn, this.modifiers);
    if (this.modifiers.shieldStart > 0) {
      this.player.upgradeShield = this.modifiers.shieldStart;
      this.player.shieldHealth = this.modifiers.shieldStart;
    }
    this.enemies = enemySpawns.map((spawn, index) => createEnemy(spawn, index, profiles[index]));
    updateSpawnPads(
      playerSpawn,
      enemySpawns,
      profiles.map((profile) => profile.color),
    );
    this.elapsed = 0;
    this.score = 0;
    this.kills = 0;
    this.shots = 0;
    this.hits = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = 0;
    this.lastCountdownSecond = 6;
    const pickup = level.pickup || {};
    this.pickupMin = pickup.min ?? 6;
    this.pickupMax = pickup.max ?? 13;
    this.pickupTimer = 4 + Math.random() * 3;
    this.ragePerKill = level.difficulty?.rage ?? 0.09;
    this.maxRage = level.difficulty?.maxRage ?? 0.54;
    this.active = true;
  }

  getRemaining() {
    return Math.max(0, this.duration - this.elapsed);
  }

  finish(reason) {
    if (!this.active) return;
    this.active = false;
    if (reason === "victory") {
      this.score += Math.ceil(this.getRemaining()) * 5 + Math.round(this.player.health) * 2;
    }
    this.onFinish(reason);
  }

  nearestEnemyForAim() {
    if (!this.player) return null;
    const origin = this.player.group.position;
    const forwardX = Math.sin(this.player.heading);
    const forwardZ = Math.cos(this.player.heading);
    let bestVisible = null;
    let bestScore = Infinity;
    let fallback = null;
    let fallbackDistance = Infinity;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const dx = enemy.group.position.x - origin.x;
      const dz = enemy.group.position.z - origin.z;
      const distanceSq = dx * dx + dz * dz;
      if (distanceSq < fallbackDistance) {
        fallback = enemy;
        fallbackDistance = distanceSq;
      }
      if (!enemy.los) continue;
      const distance = Math.sqrt(distanceSq) || 0.001;
      // Alineación con la mira actual: evita que la asistencia gire 180°.
      const alignment = (dx * forwardX + dz * forwardZ) / distance;
      const score = distance * (1.8 - alignment);
      if (score < bestScore) {
        bestVisible = enemy;
        bestScore = score;
      }
    }
    return bestVisible || fallback;
  }

  firePlayer() {
    const player = this.player;
    if (!player?.alive || player.fireCooldown > 0 || !this.active) return;
    const buffs = player.buffs;
    const triple = buffs.triple > 0;
    const empowered = buffs.power > 0;
    const angles = triple ? [-0.17, 0, 0.17] : [0];
    const damage = (empowered ? 40 : 20) * (this.modifiers.damage ?? 1);
    const bulletScale = empowered ? 1.32 : 1;
    const bulletSpeed = 24 * (this.modifiers.bulletSpeed ?? 1);
    for (const offset of angles) {
      const angle = player.heading + offset;
      const direction = _direction
        .set(Math.sin(angle), 0, Math.cos(angle))
        .applyAxisAngle(Y_AXIS, (Math.random() - 0.5) * 0.018);
      const position = _shotPosition.copy(player.group.position).addScaledVector(direction, 1.48);
      position.y = 0.94;
      this.bullets.push(createBullet("player", position, direction, bulletSpeed, damage, {
        scale: bulletScale,
      }));
    }
    player.fireCooldown = (buffs.rapid > 0 ? 0.115 : 0.21) * (this.modifiers.fireRate ?? 1);
    player.recoil = 0.13;
    this.shots += angles.length;
    particles.spawn(_shotPosition, empowered ? 0xffd27a : 0x8dffff, 4, 1.4);
    this.shake = Math.max(this.shake, 0.055);
    this.sound.shoot();
  }

  fireEnemy(enemy) {
    const player = this.player;
    if (!player?.alive) return;
    const profile = enemy.profile;
    const from = enemy.group.position;
    const distance = from.distanceTo(player.group.position);
    // Los supervivientes se vuelven más precisos y dañinos: la partida no se
    // relaja aunque queden pocos hostiles.
    const rage = Math.min(this.kills * this.ragePerKill, this.maxRage);
    // Predicción de movimiento proporcional al tiempo de vuelo del proyectil.
    const lead = Math.min(
      Math.min(distance / profile.bulletSpeed, 0.75) * (this.level.difficulty?.lead ?? 1),
      1,
    );
    const target = _shotTarget.copy(player.group.position).addScaledVector(player.velocity, lead);
    const direction = _shotDirection.copy(target).sub(from).setY(0);
    if (direction.lengthSq() < 0.0001) direction.set(0, 0, 1);
    direction.normalize();
    direction.applyAxisAngle(Y_AXIS, (Math.random() - 0.5) * profile.spread * (1 - rage * 0.6));
    const position = _shotPosition.copy(from).addScaledVector(direction, 1.42 * profile.scale);
    position.y = 0.92;
    this.bullets.push(createBullet(
      "enemy",
      position,
      direction,
      profile.bulletSpeed,
      profile.damage * (1 + rage * 0.5),
      { scale: profile.bulletScale, color: profile.color },
    ));
    particles.spawn(position, profile.color, 3, 0.9);
    this.sound.enemyShoot();
  }

  destroyEnemy(enemy) {
    if (!enemy.alive) return;
    enemy.alive = false;
    enemy.burstLeft = 0;
    enemy.group.visible = false;
    this.kills += 1;
    this.combo = this.comboTimer > 0 ? Math.min(this.combo + 1, 5) : 1;
    this.comboTimer = 8;
    const points = 100 * this.combo;
    this.score += points;
    const position = enemy.group.position.clone();
    position.y = 0.8;
    particles.spawn(position, enemy.color, 46, 6.4);
    particles.spawn(position, 0xffffff, 14, 3.4);
    spawnShockwave(enemy.group.position, enemy.color, 3.7);
    this.shake = Math.max(this.shake, 0.58);
    this.sound.explosion();
    showEvent(
      `Hostil ${String(enemy.index + 1).padStart(2, "0")} · ${enemy.profile.name} · +${numberFormat.format(points)}`,
    );
    // Algunos hostiles sueltan un poder al caer.
    if (Math.random() < 0.22) this.spawnPickup(enemy.group.position);
    if (this.kills === this.enemies.length) this.finish("victory");
  }

  damageEnemy(enemy, damage) {
    if (!enemy.alive) return;
    enemy.health -= damage;
    enemy.flash = 0.1;
    this.hits += 1;
    this.score += 10;
    const ratio = Math.max(0, enemy.health / enemy.maxHealth);
    enemy.bar.scale.x = 1.38 * ratio;
    const position = enemy.group.position.clone();
    position.y = 0.85;
    particles.spawn(position, enemy.color, 7, 2.5);
    this.sound.hit();
    if (enemy.health <= 0) this.destroyEnemy(enemy);
  }

  damagePlayer(amount) {
    const player = this.player;
    if (!player?.alive || player.invulnerable > 0 || !this.active) return;
    let remaining = amount * (this.modifiers.armor ?? 1);

    // El escudo absorbe daño antes de tocar la integridad. Vale tanto para el
    // escudo temporal de los drops como para el generador permanente de campaña.
    const shieldReady = player.shieldHealth > 0
      && (player.buffs.shield > 0 || player.upgradeShield > 0);
    if (shieldReady) {
      const absorbed = Math.min(remaining, player.shieldHealth);
      player.shieldHealth -= absorbed;
      remaining -= absorbed;
      player.invulnerable = 0.2;
      player.flash = 0.08;
      const shieldHit = player.group.position.clone();
      shieldHit.y = 0.9;
      particles.spawn(shieldHit, 0x55efff, 10, 2.6);
      spawnShockwave(player.group.position, 0x55efff, 1.5);
      this.sound.hit();
      if (player.shieldHealth <= 0.5) {
        player.shieldHealth = 0;
        player.buffs.shield = 0;
        player.upgradeShield = 0;
      }
      if (remaining <= 0) return;
    }

    player.health = Math.max(0, player.health - remaining);
    player.invulnerable = 0.34;
    player.flash = 0.11;
    this.shake = Math.max(this.shake, 0.38);
    this.sound.playerHit();
    if (!reducedMotion) {
      ui.damageFlash.animate(
        [{ opacity: 0.58 }, { opacity: 0 }],
        { duration: 380, easing: "ease-out" },
      );
    }
    if (player.health > 0) return;
    player.alive = false;
    player.group.visible = false;
    const position = player.group.position.clone();
    position.y = 0.8;
    particles.spawn(position, 0x55efff, 60, 7);
    particles.spawn(position, 0xffffff, 20, 4);
    spawnShockwave(player.group.position, 0x55efff, 4.5);
    this.shake = 0.9;
    this.sound.explosion();
    this.finish("defeat");
  }

  removeBullet(index) {
    scene.remove(this.bullets[index].mesh);
    this.bullets.splice(index, 1);
  }

  updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i -= 1) {
      const bullet = this.bullets[i];
      bullet.life -= dt;
      if (bullet.life <= 0) {
        this.removeBullet(i);
        continue;
      }
      bullet.mesh.position.addScaledVector(bullet.velocity, dt);
      const position = bullet.mesh.position;
      if (isSolidWorld(position.x, position.z)) {
        particles.spawn(
          position,
          bullet.owner === "player" ? 0x70efff : 0xff6688,
          5,
          1.5,
        );
        this.removeBullet(i);
        continue;
      }

      if (bullet.owner === "player") {
        let impacted = false;
        for (const enemy of this.enemies) {
          if (!enemy.alive) continue;
          const dx = position.x - enemy.group.position.x;
          const dz = position.z - enemy.group.position.z;
          const hitRadius = bullet.radius + enemy.radius * 0.18;
          if (dx * dx + dz * dz < hitRadius * hitRadius) {
            this.damageEnemy(enemy, bullet.damage);
            this.removeBullet(i);
            impacted = true;
            break;
          }
        }
        if (!this.active) return;
        if (impacted) continue;
      } else if (this.player?.alive) {
        const dx = position.x - this.player.group.position.x;
        const dz = position.z - this.player.group.position.z;
        const hitRadius = bullet.radius + 0.05;
        if (dx * dx + dz * dz < hitRadius * hitRadius) {
          this.damagePlayer(bullet.damage);
          this.removeBullet(i);
          if (!this.active) return;
          continue;
        }
      }

      if (Math.random() < dt * 24) {
        particles.spawn(
          position,
          bullet.owner === "player" ? 0x62eaff : 0xff496c,
          1,
          0.3,
        );
      }
    }
  }

  spawnPickup(position = null) {
    const config = randomPowerup();
    let point;
    if (position) {
      point = position.clone();
      point.y = 0;
    } else {
      const tile = randomOpenTile();
      point = tileCenter(tile.col, tile.row);
      point.x += (Math.random() - 0.5) * 0.7;
      point.z += (Math.random() - 0.5) * 0.7;
    }
    const visual = createPickupMesh(config.color);
    visual.group.position.copy(point);
    visual.group.rotation.y = Math.random() * Math.PI * 2;
    this.pickups.push({
      config,
      visual,
      life: PICKUP_LIFETIME,
      phase: Math.random() * Math.PI * 2,
    });
  }

  spawnRandomPickup() {
    const playerPosition = this.player?.group.position;
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const tile = randomOpenTile();
      const point = tileCenter(tile.col, tile.row);
      if (playerPosition && point.distanceToSquared(playerPosition) < 49) continue;
      if (this.pickups.some((pickup) => (
        pickup.visual.group.position.distanceToSquared(point) < 25
      ))) continue;
      this.spawnPickup(point);
      return;
    }
    this.spawnPickup();
  }

  removePickup(index) {
    disposePickupMesh(this.pickups[index].visual);
    this.pickups.splice(index, 1);
  }

  collectPickup(pickup) {
    const player = this.player;
    const config = pickup.config;
    if (config.id === "heal") {
      const before = player.health;
      player.health = Math.min(player.maxHealth, player.health + config.amount);
      if (player.health === before) this.score += 25;
    } else {
      player.buffs[config.id] = Math.max(player.buffs[config.id] || 0, config.duration);
      if (config.id === "shield") {
        player.shieldHealth = Math.max(player.shieldHealth, SHIELD_HEALTH);
      }
    }
    const position = pickup.visual.group.position.clone();
    position.y = 0.9;
    particles.spawn(position, config.color, 18, 3.6);
    spawnShockwave(position, config.color, 2.2);
    this.sound.pickup();
    showEvent(
      config.id === "heal"
        ? `Poder · ${config.name} · +${config.amount} integridad`
        : `Poder · ${config.name} · ${config.duration}s`,
    );
  }

  updatePickups(dt, time) {
    this.pickupTimer -= dt;
    if (this.pickupTimer <= 0) {
      this.pickupTimer = this.pickupMin + Math.random() * Math.max(0, this.pickupMax - this.pickupMin);
      if (this.pickups.length < MAX_PICKUPS) this.spawnRandomPickup();
    }

    for (let i = this.pickups.length - 1; i >= 0; i -= 1) {
      const pickup = this.pickups[i];
      pickup.life -= dt;
      if (pickup.life <= 0) {
        this.removePickup(i);
        continue;
      }
      const { group, core, ring } = pickup.visual;
      group.rotation.y += dt * 1.5;
      core.position.y = 1.05 + Math.sin(time * 2.4 + pickup.phase) * 0.16;
      core.rotation.x += dt * 0.9;
      ring.material.opacity = 0.3 + Math.sin(time * 3 + pickup.phase) * 0.14;
      // Parpadeo de aviso cuando está a punto de desaparecer.
      group.visible = pickup.life > 4 || Math.sin(time * 16 + pickup.phase) > -0.25;

      const player = this.player;
      if (!player?.alive) continue;
      const dx = group.position.x - player.group.position.x;
      const dz = group.position.z - player.group.position.z;
      const collectRadius = 1.3 * (this.modifiers.pickupRadius ?? 1);
      if (dx * dx + dz * dz < collectRadius * collectRadius) {
        this.collectPickup(pickup);
        this.removePickup(i);
      }
    }
  }

  updatePlayer(dt, time, input) {
    const player = this.player;
    if (!player?.alive) return;
    player.fireCooldown -= dt;
    player.invulnerable -= dt;
    player.flash = Math.max(0, player.flash - dt);
    player.recoil = THREE.MathUtils.damp(player.recoil, 0, 15, dt);
    for (const key of Object.keys(player.buffs)) {
      if (player.buffs[key] > 0) player.buffs[key] = Math.max(0, player.buffs[key] - dt);
    }
    if (player.regen > 0 && player.health > 0 && player.health < player.maxHealth) {
      player.health = Math.min(player.maxHealth, player.health + player.regen * dt);
    }
    const upgradeShieldActive = player.upgradeShield > 0 && player.shieldHealth > 0;
    if (player.shieldHealth > 0 && player.buffs.shield <= 0 && !upgradeShieldActive) {
      player.shieldHealth = 0;
    }

    const shieldActive = (player.buffs.shield > 0 || upgradeShieldActive)
      && player.shieldHealth > 0;
    player.shield.visible = shieldActive;
    if (shieldActive) {
      const ratio = Math.max(0, Math.min(1, player.shieldHealth / SHIELD_HEALTH));
      player.shieldMaterial.opacity = 0.1 + ratio * 0.16 + Math.sin(time * 6) * 0.03;
      player.shield.rotation.y += dt * 0.7;
      player.shield.scale.setScalar(1.55 + Math.sin(time * 4) * 0.04);
    }

    let moveX = (input.keys.has("KeyD") ? 1 : 0)
      - (input.keys.has("KeyA") ? 1 : 0)
      + input.stickX;
    let moveZ = (input.keys.has("KeyS") ? 1 : 0)
      - (input.keys.has("KeyW") ? 1 : 0)
      + input.stickY;
    const moveLength = Math.hypot(moveX, moveZ);
    if (moveLength > 1) {
      moveX /= moveLength;
      moveZ /= moveLength;
    }
    const move = _move.set(moveX, 0, moveZ);
    const responsiveness = 1 - Math.exp(-11 * dt);
    const maxSpeed = 6.4 * (this.modifiers.speed ?? 1) * (player.buffs.speed > 0 ? 1.4 : 1);
    player.velocity.x = THREE.MathUtils.lerp(player.velocity.x, moveX * maxSpeed, responsiveness);
    player.velocity.z = THREE.MathUtils.lerp(player.velocity.z, moveZ * maxSpeed, responsiveness);
    const collided = moveCircle(
      player.group.position,
      player.velocity.x * dt,
      player.velocity.z * dt,
      player.radius,
    );
    if (collided) player.velocity.multiplyScalar(0.72);

    // Puntería por teclado: flechas = 8 direcciones, Q/E = giro fino.
    // Tiene prioridad sobre el ratón, para poder jugar sin mouse.
    const keys = input.keys;
    const arrowX = (keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0);
    const arrowZ = (keys.has("ArrowDown") ? 1 : 0) - (keys.has("ArrowUp") ? 1 : 0);
    const rotate = (keys.has("KeyE") ? 1 : 0) - (keys.has("KeyQ") ? 1 : 0);
    let aimDirection = null;

    if (arrowX !== 0 || arrowZ !== 0) {
      aimDirection = _aim.set(arrowX, 0, arrowZ).normalize();
      input.aimHeading = Math.atan2(aimDirection.x, aimDirection.z);
      input.aimRotating = false;
    } else if (rotate !== 0) {
      if (!input.aimRotating) {
        input.aimHeading = player.heading;
        input.aimRotating = true;
      }
      input.aimHeading += rotate * 3 * dt;
      aimDirection = _aim.set(Math.sin(input.aimHeading), 0, Math.cos(input.aimHeading));
    } else {
      input.aimRotating = false;
    }

    if (!aimDirection && (input.keyFire || input.touchFire)) {
      const target = this.nearestEnemyForAim();
      if (target) aimDirection = _aim.copy(target.group.position).sub(player.group.position).setY(0);
    }
    if ((!aimDirection || aimDirection.lengthSq() < 0.01) && input.pointerActive) {
      aimDirection = _aim.copy(input.aimPoint).sub(player.group.position).setY(0);
    }
    if ((!aimDirection || aimDirection.lengthSq() < 0.01) && move.lengthSq() > 0.04) {
      aimDirection = _aim.copy(move);
    }
    if (aimDirection?.lengthSq() > 0.01) {
      aimDirection.normalize();
      const targetHeading = Math.atan2(aimDirection.x, aimDirection.z);
      player.heading = lerpAngle(player.heading, targetHeading, 1 - Math.exp(-15 * dt));
    }
    player.group.rotation.y = player.heading;

    const forwardAmount = moveX * Math.sin(player.heading) + moveZ * Math.cos(player.heading);
    const rightAmount = moveX * Math.cos(player.heading) - moveZ * Math.sin(player.heading);
    player.body.position.y = 0.88 + Math.sin(time * 3.4) * 0.055;
    player.body.position.z = -player.recoil;
    player.body.rotation.x = THREE.MathUtils.damp(
      player.body.rotation.x,
      -forwardAmount * 0.045,
      8,
      dt,
    );
    player.body.rotation.z = THREE.MathUtils.damp(
      player.body.rotation.z,
      -rightAmount * 0.075,
      8,
      dt,
    );
    player.hoverRing.rotation.z += dt * 0.45;
    player.engineA.scale.z = player.engineB.scale.z = 1.75 + Math.sin(time * 18) * 0.3;
    player.bodyMaterial.emissiveIntensity = player.flash > 0 ? 1.4 : 0.16;

    if (input.mouseDown || input.keyFire || input.touchFire) this.firePlayer();
  }

  updateEnemies(dt, time) {
    const player = this.player;
    if (!player) return;
    const playerPosition = player.group.position;
    const playerTile = worldToTile(playerPosition.x, playerPosition.z);
    // Enfurecimiento progresivo: cada baja acelera y agresiva a los supervivientes.
    const rage = Math.min(this.kills * this.ragePerKill, this.maxRage);

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const profile = enemy.profile;
      enemy.fireCooldown -= dt;
      enemy.pathTimer -= dt;
      enemy.losTimer -= dt;
      enemy.flash = Math.max(0, enemy.flash - dt);
      const position = enemy.group.position;
      _toPlayer.copy(playerPosition).sub(position).setY(0);
      const distanceSq = _toPlayer.lengthSq();
      const distance = Math.sqrt(distanceSq);
      if (distance > 0.001) _direction.copy(_toPlayer).multiplyScalar(1 / distance);
      else _direction.set(0, 0, 0);

      // El LOS marcha por la rejilla: basta con refrescarlo unas pocas veces por segundo.
      if (distance >= profile.vision) {
        enemy.los = false;
      } else if (enemy.losTimer <= 0) {
        enemy.los = hasLineOfSight(position, playerPosition);
        enemy.losTimer = 0.12 + Math.random() * 0.05;
      }
      _desired.set(0, 0, 0);

      if (enemy.los && distance < profile.vision) {
        // Cada arquetipo mantiene su distancia ideal: francotiradores se alejan,
        // la metralla se pega al jugador y los interceptores orbitan.
        const keep = profile.preferredDistance;
        const radial = distance > keep + 1.6 ? 1 : distance < keep - 1.6 ? -0.85 : 0;
        _strafe.set(-_direction.z, 0, _direction.x).multiplyScalar(enemy.strafe * 0.72);
        _desired.addScaledVector(_direction, radial).add(_strafe);
        enemy.pathTimer = 0;
      } else {
        if (enemy.pathTimer <= 0) {
          enemy.path = findPath(worldToTile(position.x, position.z), playerTile);
          enemy.pathIndex = 0;
          enemy.pathTimer = 0.7 + Math.random() * 0.45;
        }
        if (enemy.pathIndex < enemy.path.length) {
          const waypoint = enemy.path[enemy.pathIndex];
          _waypoint.copy(waypoint).sub(position).setY(0);
          if (_waypoint.lengthSq() < 0.16) enemy.pathIndex += 1;
          else _desired.add(_waypoint.normalize());
        }
      }

      for (const other of this.enemies) {
        if (other === enemy || !other.alive) continue;
        _away.copy(position).sub(other.group.position).setY(0);
        const separation = _away.length();
        const personalSpace = 1.4 + (enemy.radius + other.radius) * 0.4;
        if (separation > 0.001 && separation < personalSpace) {
          _desired.addScaledVector(
            _away.multiplyScalar(1 / separation),
            (personalSpace - separation) * 0.8,
          );
        }
      }

      if (_desired.lengthSq() > 0.01) {
        _desired.normalize();
        const moveSpeed = enemy.speed * (1 + rage * 0.55);
        const collided = moveCircle(
          position,
          _desired.x * moveSpeed * dt,
          _desired.z * moveSpeed * dt,
          enemy.radius,
        );
        if (collided) {
          enemy.strafe *= -1;
          enemy.pathTimer = 0;
        }
      }

      const facing = enemy.los
        ? _direction
        : _desired.lengthSq() > 0.01
          ? _desired
          : null;
      if (facing) {
        const targetHeading = Math.atan2(facing.x, facing.z);
        enemy.heading = lerpAngle(enemy.heading, targetHeading, 1 - Math.exp(-7 * dt));
        enemy.group.rotation.y = enemy.heading;
      }

      enemy.body.position.y = 0.88 + Math.sin(time * 3.1 + enemy.index) * 0.055;
      enemy.hoverRing.rotation.z -= dt * (0.35 + enemy.index * 0.03);
      enemy.engineA.scale.z = enemy.engineB.scale.z = 1.6 + Math.sin(time * 15 + enemy.index) * 0.28;
      enemy.bodyMaterial.emissiveIntensity = enemy.flash > 0 ? 1.3 : 0.12;

      if (!player.alive) continue;
      if (enemy.burstLeft > 0) {
        // Ráfagas: los proyectiles salen espaciados y luego llega la recarga.
        enemy.burstTimer -= dt;
        if (enemy.burstTimer <= 0) {
          this.fireEnemy(enemy);
          enemy.burstLeft -= 1;
          if (enemy.burstLeft > 0) {
            enemy.burstTimer = profile.burstGap;
          } else {
            enemy.fireCooldown = (profile.cooldownMin
              + Math.random() * (profile.cooldownMax - profile.cooldownMin)) * (1 - rage * 0.4);
          }
        }
      } else if (enemy.los && distance < profile.range && enemy.fireCooldown <= 0) {
        enemy.burstLeft = profile.burst;
        enemy.burstTimer = 0;
      }
    }
  }

  update(dt, time, input, realDt = dt) {
    if (!this.active) return;
    this.elapsed += realDt;
    const remaining = this.getRemaining();
    const second = Math.ceil(remaining);
    if (second <= 5 && second > 0 && second !== this.lastCountdownSecond) {
      this.sound.countdown();
      this.lastCountdownSecond = second;
    }
    if (remaining <= 0) {
      this.finish("time");
      return;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    this.updatePlayer(dt, time, input);
    this.updateEnemies(dt, time);
    if (!this.active) {
      updateShockwaves(dt);
      particles.update(dt);
      return;
    }
    this.updatePickups(dt, time);
    this.updateBullets(dt);
    updateShockwaves(dt);
    particles.update(dt);
  }

  updateAmbient(dt, time, menu = false) {
    if (this.player) {
      this.player.body.position.y = 0.88 + Math.sin(time * 2.4) * 0.05;
      if (menu) this.player.group.rotation.y += dt * 0.08;
    }
    this.enemies.forEach((enemy, index) => {
      if (!enemy.alive) return;
      enemy.body.position.y = 0.88 + Math.sin(time * 2.2 + index) * 0.05;
      if (menu) enemy.group.rotation.y -= dt * (0.07 + index * 0.008);
    });
    this.pickups.forEach((pickup) => {
      pickup.visual.group.rotation.y += dt * 1.2;
      pickup.visual.core.position.y = 1.05 + Math.sin(time * 2.2 + pickup.phase) * 0.14;
    });
    updateShockwaves(dt);
    particles.update(dt);
  }
}

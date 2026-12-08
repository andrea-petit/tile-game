import * as THREE from "three";
import { ENEMY_TOTAL, GAME_DURATION, numberFormat, ui, reducedMotion } from "./core.js";
import {
  ENEMY_SPAWNS,
  findPath,
  hasLineOfSight,
  isSolidWorld,
  lerpAngle,
  moveCircle,
  worldToTile,
} from "./world.js";
import { createBullet, createEnemy, createPlayer } from "./actors.js";
import {
  clearShockwaves,
  disposeTank,
  particles,
  spawnShockwave,
  updateShockwaves,
} from "./effects.js";
import { scene } from "./world.js";
import { showEvent } from "./interface.js";

const Y_AXIS = new THREE.Vector3(0, 1, 0);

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
const _shotPosition = new THREE.Vector3();

export class Simulation {
  constructor(sound, onFinish) {
    this.sound = sound;
    this.onFinish = onFinish;
    this.player = null;
    this.enemies = [];
    this.bullets = [];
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
  }

  clear() {
    if (this.player) disposeTank(this.player);
    this.enemies.forEach((enemy) => disposeTank(enemy));
    this.player = null;
    this.enemies = [];
    this.bullets.forEach((bullet) => scene.remove(bullet.mesh));
    this.bullets = [];
    clearShockwaves();
    particles.clear();
  }

  reset() {
    this.clear();
    this.player = createPlayer();
    this.enemies = ENEMY_SPAWNS.map((spawn, index) => createEnemy(spawn, index));
    this.elapsed = 0;
    this.score = 0;
    this.kills = 0;
    this.shots = 0;
    this.hits = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = 0;
    this.lastCountdownSecond = 6;
    this.active = true;
  }

  getRemaining() {
    return Math.max(0, GAME_DURATION - this.elapsed);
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
    const direction = _direction.set(
      Math.sin(player.heading),
      0,
      Math.cos(player.heading),
    ).applyAxisAngle(Y_AXIS, (Math.random() - 0.5) * 0.018);
    const position = _shotPosition.copy(player.group.position).addScaledVector(direction, 1.48);
    position.y = 0.94;
    this.bullets.push(createBullet("player", position, direction, 24, 20));
    player.fireCooldown = 0.21;
    player.recoil = 0.13;
    this.shots += 1;
    particles.spawn(position, 0x8dffff, 4, 1.4);
    this.shake = Math.max(this.shake, 0.055);
    this.sound.shoot();
  }

  fireEnemy(enemy) {
    const player = this.player;
    if (!player?.alive) return;
    const from = enemy.group.position;
    const distance = from.distanceTo(player.group.position);
    const target = _shotTarget.copy(player.group.position).addScaledVector(player.velocity, 0.22);
    const direction = target.sub(from).setY(0).normalize();
    const spread = 0.035 + distance * 0.0035;
    direction.applyAxisAngle(Y_AXIS, (Math.random() - 0.5) * spread);
    const position = _shotPosition.copy(from).addScaledVector(direction, 1.42);
    position.y = 0.92;
    this.bullets.push(createBullet("enemy", position, direction, 10.8, 11));
    particles.spawn(position, enemy.color, 3, 0.9);
    this.sound.enemyShoot();
  }

  destroyEnemy(enemy) {
    if (!enemy.alive) return;
    enemy.alive = false;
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
    showEvent(`Hostil 0${enemy.index + 1} neutralizado · +${numberFormat.format(points)}`);
    if (this.kills === ENEMY_TOTAL) this.finish("victory");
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
    player.health = Math.max(0, player.health - amount);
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
          if (dx * dx + dz * dz < 0.82 * 0.82) {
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
        if (dx * dx + dz * dz < 0.76 * 0.76) {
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

  updatePlayer(dt, time, input) {
    const player = this.player;
    if (!player?.alive) return;
    player.fireCooldown -= dt;
    player.invulnerable -= dt;
    player.flash = Math.max(0, player.flash - dt);
    player.recoil = THREE.MathUtils.damp(player.recoil, 0, 15, dt);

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
    player.velocity.x = THREE.MathUtils.lerp(player.velocity.x, moveX * 6.4, responsiveness);
    player.velocity.z = THREE.MathUtils.lerp(player.velocity.z, moveZ * 6.4, responsiveness);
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

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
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
      if (distance >= 17) {
        enemy.los = false;
      } else if (enemy.losTimer <= 0) {
        enemy.los = hasLineOfSight(position, playerPosition);
        enemy.losTimer = 0.12 + Math.random() * 0.05;
      }
      _desired.set(0, 0, 0);

      if (enemy.los && distance < 15) {
        const radial = distance > 8 ? 1 : distance < 4.6 ? -0.8 : 0;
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
        if (separation > 0.001 && separation < 1.65) {
          _desired.addScaledVector(_away.multiplyScalar(1 / separation), (1.65 - separation) * 0.8);
        }
      }

      if (_desired.lengthSq() > 0.01) {
        _desired.normalize();
        const collided = moveCircle(
          position,
          _desired.x * enemy.speed * dt,
          _desired.z * enemy.speed * dt,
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

      if (enemy.los && distance < 14 && enemy.fireCooldown <= 0 && player.alive) {
        this.fireEnemy(enemy);
        enemy.fireCooldown = 1.7 + Math.random() * 1.15 + (distance > 10 ? 0.35 : 0);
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
    updateShockwaves(dt);
    particles.update(dt);
  }
}
// The simulation: the skiff, the drones, the bullets, the cores, the waves and
// the score. Pure logic — no canvas, no window — so it runs the same in a browser
// and in a headless test. The renderer only paints what is here.
import {
  COMBO_MAX_MULTIPLIER, COMBO_STEP, COMBO_WINDOW, CORE_LIFETIME, CORE_SCORE,
  CORES_PER_BOMB, DARING_RADIUS, DARING_SCORE, ENEMY_BULLET_RADIUS, FLOATER_MAX,
  PARTICLE_MAX, PLAY_BOTTOM, PLAY_LEFT, PLAY_RIGHT, PLAY_TOP, PLAYER_BULLET_RADIUS,
  PLAYER_BULLET_SPEED, PLAYER_FIRE_INTERVAL, PLAYER_INVULN_SECONDS, PLAYER_MAX_BOMBS,
  PLAYER_RADIUS, PLAYER_SPEED, PLAYER_START_LIVES, POWERUP_DROP_CHANCE,
  POWERUP_FALL_SPEED, STEP, VIEW_H, VIEW_W, waveBanner, wavePlan,
} from './config.js';
import { createEnemy, formationX, updateEnemy } from './enemies.js';
import { chance, createRng, intRange, pick, range } from './random.js';

export const EVENT_SHOOT = 1;
export const EVENT_KILL = 2;
export const EVENT_HIT = 4;
export const EVENT_PICKUP = 8;
export const EVENT_BOMB = 16;
export const EVENT_WAVE = 32;
export const EVENT_OVER = 64;
export const EVENT_POWERUP = 128;
export const EVENT_CLEAR = 256;

const POWERUP_KINDS = ['spread', 'rapid', 'aegis'];
export const POWERUP_NAMES = { spread: 'TRIPLE SHOT', rapid: 'OVERDRIVE', aegis: 'AEGIS RING' };
const POWERUP_COLORS = { spread: '#4dd8ff', rapid: '#ffe14d', aegis: '#7dff8a' };

export function multiplier(combo) {
  return 1 + Math.min(Math.floor(combo / COMBO_STEP), COMBO_MAX_MULTIPLIER - 1);
}

export function createWorld(seed) {
  const world = { seed, rng: createRng(seed) };
  resetWorld(world);
  return world;
}

export function resetWorld(world) {
  const rng = createRng(world.seed);
  world.rng = rng;
  world.time = 0;
  world.score = 0;
  world.wave = 0;
  world.kills = 0;
  world.over = false;
  world.shake = 0;
  world.banner = '';
  world.bannerTimer = 0;
  world.waveState = 'banner';
  world.spawnQueue = [];
  world.spawnTimer = 0;
  world.plan = null;
  world.enemies = [];
  world.bullets = [];
  world.shots = [];
  world.cores = [];
  world.powerups = [];
  world.particles = [];
  world.floaters = [];
  world.player = {
    x: VIEW_W / 2,
    y: PLAY_BOTTOM - 60,
    lives: PLAYER_START_LIVES,
    invuln: 0,
    fireTimer: 0.3,
    bombs: 1,
    cores: 0,
    combo: 0,
    comboTimer: 0,
    spreadTimer: 0,
    rapidTimer: 0,
    aegis: false,
    thrust: 0,
  };
  world.stars = [];
  for (let index = 0; index < 110; index += 1) {
    world.stars.push({
      x: range(rng, 0, VIEW_W),
      y: range(rng, 0, VIEW_H),
      layer: intRange(rng, 1, 3),
      size: range(rng, 0.6, 2.2),
      phase: range(rng, 0, Math.PI * 2),
    });
  }
  world.nebulae = [];
  const nebulaColors = ['#1b2a6b', '#4b1b6b', '#0d4b4b', '#5b1b2e'];
  for (let index = 0; index < 5; index += 1) {
    world.nebulae.push({
      x: range(rng, 0, VIEW_W),
      y: range(rng, 0, VIEW_H),
      r: range(rng, 180, 380),
      color: nebulaColors[index % nebulaColors.length],
      alpha: range(rng, 0.1, 0.2),
    });
  }
  startWave(world, 1);
}

function startWave(world, wave) {
  const plan = wavePlan(wave);
  world.wave = wave;
  world.plan = plan;
  world.waveState = 'banner';
  world.banner = waveBanner(wave);
  world.bannerTimer = 2.2;
  world.spawnTimer = 0;
  world.spawnQueue = [];
  const kinds = [];
  for (let index = 0; index < plan.mites; index += 1) kinds.push('mite');
  for (let index = 0; index < plan.weavers; index += 1) kinds.push('weaver');
  for (let index = 0; index < plan.rams; index += 1) kinds.push('ram');
  // Weavers and rams arrive after the first mites, so the wave reads in stages.
  kinds.sort((a, b) => (a === 'mite' ? 0 : 1) - (b === 'mite' ? 0 : 1));
  kinds.forEach((kind, index) => {
    world.spawnQueue.push({
      kind,
      x: formationX(world.rng, index % 8, Math.min(8, plan.total)),
      y: -30 - Math.floor(index / 8) * 52 - range(world.rng, 0, 30),
    });
  });
}

function burst(world, x, y, color, count, speed) {
  for (let index = 0; index < count; index += 1) {
    if (world.particles.length >= PARTICLE_MAX) return;
    const angle = world.rng() * Math.PI * 2;
    const velocity = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      t: 0,
      life: range(world.rng, 0.35, 0.8),
      color,
      size: range(world.rng, 2, 5),
    });
  }
}

function addFloater(world, x, y, text, color) {
  if (world.floaters.length >= FLOATER_MAX) world.floaters.shift();
  world.floaters.push({ x, y, text, color, t: 0, life: 1.1 });
}

function killEnemy(world, enemy, index) {
  const player = world.player;
  const mult = multiplier(player.combo);
  const points = enemy.score * mult;
  world.score += points;
  world.kills += 1;
  player.combo += 1;
  player.comboTimer = COMBO_WINDOW;
  addFloater(world, enemy.x, enemy.y, `+${points}`, mult > 1 ? '#ffe14d' : '#eaf6ff');
  burst(world, enemy.x, enemy.y, enemy.color, 16, 260);
  burst(world, enemy.x, enemy.y, enemy.coreColor, 8, 160);
  world.shake = Math.min(world.shake + 3, 9);
  if (chance(world.rng, 0.6)) {
    world.cores.push({ x: enemy.x, y: enemy.y, vx: range(world.rng, -20, 20), vy: 70, t: 0, life: CORE_LIFETIME });
  } else if (chance(world.rng, POWERUP_DROP_CHANCE)) {
    world.powerups.push({ x: enemy.x, y: enemy.y, kind: pick(world.rng, POWERUP_KINDS), t: 0 });
  }
  world.enemies.splice(index, 1);
}

function hitPlayer(world) {
  const player = world.player;
  if (player.invuln > 0 || world.over) return 0;
  if (player.aegis) {
    player.aegis = false;
    player.invuln = 1;
    burst(world, player.x, player.y, '#7dff8a', 18, 240);
    return EVENT_HIT;
  }
  player.lives -= 1;
  player.combo = 0;
  player.comboTimer = 0;
  player.invuln = PLAYER_INVULN_SECONDS;
  player.spreadTimer = 0;
  player.rapidTimer = 0;
  world.shake = 14;
  burst(world, player.x, player.y, '#7df9ff', 30, 340);
  burst(world, player.x, player.y, '#ff5f6d', 16, 220);
  if (player.lives <= 0) {
    world.over = true;
    return EVENT_HIT | EVENT_OVER;
  }
  return EVENT_HIT;
}

function firePlayerBullet(world) {
  const player = world.player;
  const spread = player.spreadTimer > 0;
  const angles = spread ? [-0.14, 0, 0.14] : [0];
  for (const angle of angles) {
    world.bullets.push({
      x: player.x,
      y: player.y - PLAYER_RADIUS - 4,
      vx: Math.sin(angle) * PLAYER_BULLET_SPEED,
      vy: -Math.cos(angle) * PLAYER_BULLET_SPEED,
      r: PLAYER_BULLET_RADIUS,
    });
  }
  player.fireTimer = player.rapidTimer > 0 ? PLAYER_FIRE_INTERVAL / 2 : PLAYER_FIRE_INTERVAL;
  return EVENT_SHOOT;
}

/**
 * One fixed step of the game. `ctrl` is { mx, my, bomb, px, py, pointerFresh }:
 * keyboard direction, a bomb press, and the pointer target for mouse steering.
 * Returns a bitmask of the events that happened, for sounds and announcements.
 */
export function stepWorld(world, dt, ctrl) {
  const player = world.player;
  let events = 0;
  if (world.over) {
    updateFx(world, dt);
    return events;
  }
  world.time += dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 26 * dt);
  if (player.comboTimer > 0) {
    player.comboTimer -= dt;
    if (player.comboTimer <= 0) player.combo = 0;
  }
  if (player.invuln > 0) player.invuln -= dt;
  if (player.spreadTimer > 0) player.spreadTimer -= dt;
  if (player.rapidTimer > 0) player.rapidTimer -= dt;

  // Wave flow: banner, then the queue feeds drones in, then a clear bonus.
  if (world.waveState === 'banner') {
    world.bannerTimer -= dt;
    if (world.bannerTimer <= 0) {
      world.waveState = 'fight';
      world.banner = '';
      events |= EVENT_WAVE;
    }
  } else if (world.waveState === 'fight') {
    if (world.spawnQueue.length > 0) {
      world.spawnTimer -= dt;
      if (world.spawnTimer <= 0) {
        world.spawnTimer = world.plan.spawnInterval;
        const spawn = world.spawnQueue.shift();
        world.enemies.push(createEnemy(world.rng, spawn.kind, spawn.x, spawn.y, world.plan.speedScale, world.wave));
      }
    } else if (world.enemies.length === 0) {
      const bonus = 100 * world.wave;
      world.score += bonus;
      addFloater(world, VIEW_W / 2, 300, `WAVE ${world.wave} CLEAR  +${bonus}`, '#7dff8a');
      events |= EVENT_CLEAR;
      startWave(world, world.wave + 1);
    }
  }

  // The skiff: keyboard steers, otherwise a fresh pointer pulls it along.
  let mx = ctrl.mx;
  let my = ctrl.my;
  if (mx === 0 && my === 0 && ctrl.pointerFresh && ctrl.px !== undefined) {
    const dx = ctrl.px - player.x;
    const dy = ctrl.py - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 8) {
      mx = dx / distance;
      my = dy / distance;
    }
  }
  player.x = Math.max(PLAY_LEFT + PLAYER_RADIUS, Math.min(PLAY_RIGHT - PLAYER_RADIUS, player.x + mx * PLAYER_SPEED * dt));
  player.y = Math.max(PLAY_TOP + PLAYER_RADIUS + 8, Math.min(PLAY_BOTTOM - PLAYER_RADIUS, player.y + my * PLAYER_SPEED * dt));
  player.thrust = mx !== 0 || my !== 0 ? 1 : 0;

  // Auto-fire: the skiff always shoots, so the game is one rule to learn.
  player.fireTimer -= dt;
  if (player.fireTimer <= 0) events |= firePlayerBullet(world);

  // The nova bomb: clears every enemy shot and wounds every drone.
  if (ctrl.bomb && player.bombs > 0) {
    player.bombs -= 1;
    world.shots.length = 0;
    world.shake = 16;
    burst(world, player.x, player.y, '#bfe9ff', 40, 520);
    for (let index = world.enemies.length - 1; index >= 0; index -= 1) {
      const enemy = world.enemies[index];
      enemy.hp -= 2;
      enemy.flash = 0.25;
      if (enemy.hp <= 0) killEnemy(world, enemy, index);
    }
    events |= EVENT_BOMB;
  }

  // Drones move and shoot; any drone that drifts off the bottom has escaped,
  // so it leaves the wave instead of holding it open forever.
  const ctx = { player, rng: world.rng, shots: world.shots, bulletSpeed: world.plan.bulletSpeed, wave: world.wave };
  for (const enemy of world.enemies) updateEnemy(enemy, ctx, dt);
  for (let index = world.enemies.length - 1; index >= 0; index -= 1) {
    if (world.enemies[index].y > VIEW_H + 60) world.enemies.splice(index, 1);
  }

  // Skiff bullets: fly, and burst drones they touch.
  for (let index = world.bullets.length - 1; index >= 0; index -= 1) {
    const bullet = world.bullets[index];
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    let spent = bullet.y < PLAY_TOP - 20 || bullet.x < 0 || bullet.x > VIEW_W;
    if (!spent) {
      for (let enemyIndex = world.enemies.length - 1; enemyIndex >= 0; enemyIndex -= 1) {
        const enemy = world.enemies[enemyIndex];
        const distance = Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y);
        if (distance < enemy.radius + bullet.r) {
          enemy.hp -= 1;
          enemy.flash = 0.12;
          burst(world, bullet.x, bullet.y, '#ffffff', 3, 120);
          spent = true;
          if (enemy.hp <= 0) {
            killEnemy(world, enemy, enemyIndex);
            events |= EVENT_KILL;
          }
          break;
        }
      }
    }
    if (spent) world.bullets.splice(index, 1);
  }

  // Drone shots: fly, and end the skiff's run when they land.
  for (let index = world.shots.length - 1; index >= 0; index -= 1) {
    const shot = world.shots[index];
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    shot.t += dt;
    let spent = shot.y > VIEW_H + 20 || shot.y < -20 || shot.x < -20 || shot.x > VIEW_W + 20;
    if (!spent && player.invuln <= 0) {
      const distance = Math.hypot(shot.x - player.x, shot.y - player.y);
      if (distance < PLAYER_RADIUS + ENEMY_BULLET_RADIUS - 2) {
        spent = true;
        events |= hitPlayer(world);
      }
    }
    if (spent) world.shots.splice(index, 1);
  }

  // Drones that ram the skiff itself.
  if (player.invuln <= 0) {
    for (let index = world.enemies.length - 1; index >= 0; index -= 1) {
      const enemy = world.enemies[index];
      const distance = Math.hypot(enemy.x - player.x, enemy.y - player.y);
      if (distance < enemy.radius + PLAYER_RADIUS - 2) {
        killEnemy(world, enemy, index);
        events |= EVENT_KILL | hitPlayer(world);
        break;
      }
    }
  }

  // Cores: drift down, tug toward the skiff when near, pay on pickup.
  for (let index = world.cores.length - 1; index >= 0; index -= 1) {
    const core = world.cores[index];
    core.t += dt;
    core.life -= dt;
    const dx = player.x - core.x;
    const dy = player.y - core.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 130 && distance > 1) {
      core.vx += (dx / distance) * 520 * dt;
      core.vy += (dy / distance) * 520 * dt;
    }
    core.x += core.vx * dt;
    core.y += core.vy * dt;
    core.vy = Math.min(core.vy, 260);
    let taken = core.life <= 0 || core.y > VIEW_H + 20;
    if (!taken && distance < PLAYER_RADIUS + 16) {
      taken = true;
      player.cores += 1;
      let points = CORE_SCORE;
      let daring = false;
      for (const enemy of world.enemies) {
        if (Math.hypot(enemy.x - core.x, enemy.y - core.y) < DARING_RADIUS) {
          daring = true;
          break;
        }
      }
      if (daring) {
        points += DARING_SCORE;
        addFloater(world, core.x, core.y - 18, 'DARING!', '#ff9d4d');
      }
      world.score += points;
      addFloater(world, core.x, core.y, `+${points}`, '#7dff8a');
      burst(world, core.x, core.y, '#7dff8a', 6, 140);
      if (player.cores >= CORES_PER_BOMB) {
        player.cores -= CORES_PER_BOMB;
        if (player.bombs < PLAYER_MAX_BOMBS) {
          player.bombs += 1;
          addFloater(world, player.x, player.y - 30, 'NOVA +1', '#bfe9ff');
        }
      }
      events |= EVENT_PICKUP;
    }
    if (taken) world.cores.splice(index, 1);
  }

  // Power-ups: fall, and arm the skiff on pickup.
  for (let index = world.powerups.length - 1; index >= 0; index -= 1) {
    const powerup = world.powerups[index];
    powerup.t += dt;
    powerup.y += POWERUP_FALL_SPEED * dt;
    let taken = powerup.y > VIEW_H + 20;
    if (!taken && Math.hypot(powerup.x - player.x, powerup.y - player.y) < PLAYER_RADIUS + 18) {
      taken = true;
      if (powerup.kind === 'spread') player.spreadTimer = 12;
      if (powerup.kind === 'rapid') player.rapidTimer = 10;
      if (powerup.kind === 'aegis') player.aegis = true;
      addFloater(world, player.x, player.y - 30, POWERUP_NAMES[powerup.kind], '#4dd8ff');
      burst(world, powerup.x, powerup.y, '#4dd8ff', 10, 180);
      events |= EVENT_POWERUP;
    }
    if (taken) world.powerups.splice(index, 1);
  }

  updateFx(world, dt);
  return events;
}

/** Particles, floaters and the starfield keep moving even after game over. */
export function updateFx(world, dt) {
  for (let index = world.particles.length - 1; index >= 0; index -= 1) {
    const particle = world.particles[index];
    particle.t += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 1 - 1.6 * dt;
    particle.vy *= 1 - 1.6 * dt;
    if (particle.t >= particle.life) world.particles.splice(index, 1);
  }
  for (let index = world.floaters.length - 1; index >= 0; index -= 1) {
    const floater = world.floaters[index];
    floater.t += dt;
    floater.y -= 34 * dt;
    if (floater.t >= floater.life) world.floaters.splice(index, 1);
  }
  for (const star of world.stars) {
    star.y += star.layer * 12 * dt;
    if (star.y > VIEW_H) {
      star.y -= VIEW_H;
      star.x = (star.x + 137) % VIEW_W;
    }
  }
}

export { STEP };

// The scrap-drones: three kinds, each with its own way of moving and shooting.
// A drone is a plain object; updateEnemy moves it and fires its shots into the
// world's shot list, and the world owns the rest (hits, deaths, drops).
import {
  ENEMY_KINDS, MITE_SHOT_INTERVAL, MITE_SHOT_WAVE, PLAY_LEFT, PLAY_RIGHT, PLAY_TOP,
  RAM_DASH_SPEED, RAM_TELEGRAPH, VIEW_H, WEAVER_SHOT_INTERVAL,
} from './config.js';
import { chance, range } from './random.js';

export function createEnemy(rng, kind, x, y, speedScale, wave) {
  const spec = ENEMY_KINDS[kind];
  return {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: spec.hp,
    maxHp: spec.hp,
    radius: spec.radius,
    score: spec.score,
    color: spec.color,
    coreColor: spec.core,
    speed: spec.speed * speedScale,
    t: 0,
    phase: rng() * Math.PI * 2,
    laneY: range(rng, 110, 280),
    state: 'enter',
    stateT: 0,
    shotTimer: range(rng, 1.2, 2.6),
    // Only some mites ever shoot, so the early waves read as a swarm, not a firing squad.
    shooter: kind !== 'mite' || rng() < 0.3,
    flash: 0,
    dashX: 0,
    dashY: 0,
    wave,
  };
}

/** Where a wave's drones arrive: a staggered line across the top of the playfield. */
export function formationX(rng, index, count) {
  const slot = (PLAY_RIGHT - PLAY_LEFT) / Math.max(count, 1);
  return PLAY_LEFT + slot * (index + 0.5) + range(rng, -slot * 0.28, slot * 0.28);
}

function aimAt(enemy, player, speed, spread, rng) {
  const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x) + range(rng, -spread, spread);
  return { x: enemy.x, y: enemy.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
}

function fire(enemy, ctx) {
  const shot = aimAt(enemy, ctx.player, ctx.bulletSpeed, 0.1, ctx.rng);
  ctx.shots.push({ ...shot, r: 5, t: 0 });
}

/**
 * Move one drone for a step. `ctx` carries the player, the world's rng and shot
 * list, the wave's bullet speed, and whether mites may shoot yet.
 */
export function updateEnemy(enemy, ctx, dt) {
  const { player, rng } = ctx;
  enemy.t += dt;
  enemy.stateT += dt;
  if (enemy.flash > 0) enemy.flash -= dt;

  if (enemy.kind === 'mite') {
    if (enemy.state === 'enter') {
      enemy.y += enemy.speed * 1.6 * dt;
      if (enemy.y >= enemy.laneY) enemy.state = 'fight';
    } else {
      enemy.y += enemy.speed * 0.35 * dt;
      enemy.x += Math.sin(enemy.t * 1.4 + enemy.phase) * 42 * dt;
      enemy.x = Math.max(PLAY_LEFT + enemy.radius, Math.min(PLAY_RIGHT - enemy.radius, enemy.x));
    }
    if (ctx.wave >= MITE_SHOT_WAVE && enemy.shooter) {
      enemy.shotTimer -= dt;
      if (enemy.shotTimer <= 0 && enemy.y < player.y - 60) {
        enemy.shotTimer = MITE_SHOT_INTERVAL * range(rng, 0.85, 1.25);
        fire(enemy, ctx);
      }
    }
    return;
  }

  if (enemy.kind === 'weaver') {
    if (enemy.state === 'enter') {
      enemy.y += enemy.speed * 1.7 * dt;
      if (enemy.y >= enemy.laneY) enemy.state = 'fight';
    } else {
      enemy.y += enemy.speed * 0.22 * dt;
      enemy.x += Math.cos(enemy.t * 1.9 + enemy.phase) * 150 * dt;
      if (enemy.x < PLAY_LEFT + enemy.radius || enemy.x > PLAY_RIGHT - enemy.radius) {
        enemy.phase += Math.PI;
        enemy.x = Math.max(PLAY_LEFT + enemy.radius, Math.min(PLAY_RIGHT - enemy.radius, enemy.x));
      }
      enemy.shotTimer -= dt;
      if (enemy.shotTimer <= 0 && enemy.y < player.y - 40) {
        enemy.shotTimer = WEAVER_SHOT_INTERVAL * range(rng, 0.8, 1.3);
        fire(enemy, ctx);
        if (chance(rng, 0.3)) fire(enemy, ctx);
      }
    }
    return;
  }

  // ram: hover, flash a warning, then dash straight at where the skiff was.
  if (enemy.state === 'enter') {
    enemy.y += enemy.speed * 1.5 * dt;
    if (enemy.y >= enemy.laneY) {
      enemy.state = 'hover';
      enemy.stateT = 0;
      enemy.hoverFor = range(rng, 0.9, 1.7);
    }
  } else if (enemy.state === 'hover') {
    enemy.y += Math.sin(enemy.t * 2 + enemy.phase) * 24 * dt;
    enemy.x += Math.sin(enemy.t * 0.9 + enemy.phase) * 30 * dt;
    if (enemy.stateT > enemy.hoverFor) {
      enemy.state = 'telegraph';
      enemy.stateT = 0;
      enemy.dashX = player.x;
      enemy.dashY = player.y;
    }
  } else if (enemy.state === 'telegraph') {
    if (enemy.stateT >= RAM_TELEGRAPH) {
      enemy.state = 'dash';
      enemy.stateT = 0;
      const angle = Math.atan2(enemy.dashY - enemy.y, enemy.dashX - enemy.x);
      enemy.vx = Math.cos(angle) * RAM_DASH_SPEED;
      enemy.vy = Math.sin(angle) * RAM_DASH_SPEED;
    }
  } else if (enemy.state === 'dash') {
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    if (enemy.stateT > 0.7 || enemy.y > VIEW_H + 40 || enemy.x < -40 || enemy.x > 1320) {
      enemy.state = 'recover';
      enemy.stateT = 0;
    }
  } else {
    // recover: climb back above the fray and hover again.
    enemy.y -= enemy.speed * 1.4 * dt;
    enemy.x += (640 - enemy.x) * 0.4 * dt;
    if (enemy.y <= enemy.laneY) {
      enemy.state = 'hover';
      enemy.stateT = 0;
      enemy.hoverFor = range(rng, 0.9, 1.7);
    }
  }
  if (enemy.y < PLAY_TOP + enemy.radius && enemy.state !== 'enter') {
    enemy.y = PLAY_TOP + enemy.radius;
  }
}

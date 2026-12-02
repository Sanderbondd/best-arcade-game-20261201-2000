// The screenshot scenes behind ?shot=start|play|swarm|end. Each one plays the real
// rules forward from a fresh world for a fixed time, steered by a simple autopilot
// (chase the nearest drone, sidestep incoming shots, grab cores, bomb a crowd),
// so the frame is what a short game really looks like and the same seed always
// gives the same frame.
import { STEP } from './config.js';
import { resetWorld, stepWorld } from './world.js';

const IDLE = { mx: 0, my: 0, bomb: false, pointerFresh: false };

/** The autopilot's one decision per step. `brave` fights; a frightened pilot stands still. */
export function autopilot(world, brave, bombs = true) {
  const player = world.player;
  const ctrl = { mx: 0, my: 0, bomb: false, pointerFresh: false };
  if (!brave) return ctrl;

  // A ram flashing its warning is about to dash at where the skiff is now:
  // step sideways and the dash goes wide.
  for (const enemy of world.enemies) {
    if (enemy.kind === 'ram' && enemy.state === 'telegraph') {
      ctrl.mx = player.x < enemy.x ? -1 : 1;
      if (Math.abs(enemy.x - player.x) < 120 && player.bombs > 0 && player.lives === 1) ctrl.bomb = true;
      return ctrl;
    }
  }

  // Sidestep a shot falling on the skiff's head.
  for (const shot of world.shots) {
    if (shot.y < player.y && shot.y > player.y - 170 && Math.abs(shot.x - player.x) < 60) {
      ctrl.mx = player.x < shot.x ? -1 : 1;
      if (player.y < 720) ctrl.my = 0.5;
      return ctrl;
    }
  }

  // Grab a nearby power-up when nothing is falling on us.
  let nearestPowerup = null;
  let nearestPowerupDistance = 320;
  for (const powerup of world.powerups) {
    const distance = Math.hypot(powerup.x - player.x, powerup.y - player.y);
    if (distance < nearestPowerupDistance) {
      nearestPowerup = powerup;
      nearestPowerupDistance = distance;
    }
  }
  if (nearestPowerup) {
    const dx = nearestPowerup.x - player.x;
    const dy = nearestPowerup.y - player.y;
    const distance = Math.hypot(dx, dy) || 1;
    ctrl.mx = dx / distance;
    ctrl.my = dy / distance;
    return ctrl;
  }

  // Grab a nearby core when nothing is falling on us.
  let nearestCore = null;
  let nearestCoreDistance = 240;
  for (const core of world.cores) {
    const distance = Math.hypot(core.x - player.x, core.y - player.y);
    if (distance < nearestCoreDistance) {
      nearestCore = core;
      nearestCoreDistance = distance;
    }
  }
  if (nearestCore) {
    const dx = nearestCore.x - player.x;
    const dy = nearestCore.y - player.y;
    const distance = Math.hypot(dx, dy) || 1;
    ctrl.mx = dx / distance;
    ctrl.my = dy / distance;
    return ctrl;
  }

  // Otherwise get under the nearest drone so the auto-fire finds it — rams count
  // double, since standing under one is how a run ends.
  let nearest = null;
  let nearestDistance = Infinity;
  for (const enemy of world.enemies) {
    const weight = enemy.kind === 'ram' ? 2 : 1;
    const distance = (Math.abs(enemy.x - player.x) + Math.abs(enemy.y - player.y) * 0.4) * weight;
    if (distance < nearestDistance) {
      nearest = enemy;
      nearestDistance = distance;
    }
  }
  if (nearest) {
    const dx = nearest.x - player.x;
    ctrl.mx = Math.abs(dx) > 12 ? Math.sign(dx) : 0;
    if (player.y < 660) ctrl.my = 0.6;
    else if (player.y > 730) ctrl.my = -0.6;
  }
  if (world.enemies.length >= 12 && player.bombs > 0 && bombs) ctrl.bomb = true;
  return ctrl;
}

function simulate(world, seconds, brave, bombs = true) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    if (world.over) break;
    stepWorld(world, STEP, autopilot(world, brave, bombs));
  }
}

/**
 * Set `world` to the named scene (start, play, swarm or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name !== 'play' && name !== 'swarm' && name !== 'end') {
    // Title: a live drift behind the title — drones wander in as the skiff idles.
    simulate(world, 10, true);
    world.floaters.length = 0;
    return { screen: 'title', best: 8450 };
  }

  if (name === 'play') {
    // Wave 2 at its busiest: the spawn still feeding in, weavers on screen.
    let waited = 0;
    while (waited < 70 && (world.wave < 2 || world.enemies.length < 7 || world.bullets.length < 2)) {
      stepWorld(world, STEP, autopilot(world, true));
      waited += STEP;
      if (world.over) break;
    }
    simulate(world, 0.8, true);
    return { screen: 'play', best: 8450 };
  }

  if (name === 'swarm') {
    // A later wave at its thickest: a dozen drones, shots everywhere. The pilot
    // holds the bomb here, so the frame keeps its crowd.
    let waited = 0;
    while (waited < 150 && (world.wave < 4 || world.enemies.length < 10)) {
      stepWorld(world, STEP, autopilot(world, true, false));
      waited += STEP;
      if (world.over) break;
    }
    simulate(world, 1.5, true, false);
    return { screen: 'play', best: 8450 };
  }

  // End: a pilot who never moves and never bombs, caught out as the waves close in.
  let waited = 0;
  while (waited < 240 && !world.over) {
    stepWorld(world, STEP, IDLE);
    waited += STEP;
  }
  if (!world.over) {
    // The drift never finished the job: one last drone shot, straight down the
    // skiff's nose — a real shot, a real hit, a real game over.
    world.player.invuln = 0;
    world.player.lives = 1;
    world.player.aegis = false;
    world.shots.push({ x: world.player.x, y: world.player.y - 80, vx: 0, vy: 320, r: 5, t: 0 });
    for (let index = 0; index < 3 / STEP && !world.over; index += 1) {
      stepWorld(world, STEP, IDLE);
    }
  }
  return { screen: world.over ? 'over' : 'play', best: world.score };
}

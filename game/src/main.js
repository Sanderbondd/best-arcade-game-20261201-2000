// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between four
// screens: title, play, paused and game over.
//
// ?seed=N fixes the drift. ?shot=start|play|swarm|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { STEP } from './config.js';
import { createWorld, EVENT_BOMB, EVENT_CLEAR, EVENT_HIT, EVENT_KILL, EVENT_OVER, EVENT_PICKUP, EVENT_POWERUP, EVENT_SHOOT, EVENT_WAVE, resetWorld, stepWorld } from './world.js';
import { ACTION_BOMB, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { playBomb, playExplosion, playGameOver, playHurt, playPickup, playPowerup, playShoot, playWaveClear, toggleMute, unlockAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;
const BEST_KEY = 'nova-salvage-best-score';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      document.documentElement.setAttribute('data-shot-ready', 'true');
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  window.addEventListener('keydown', unlockAudio);
  window.addEventListener('mousedown', unlockAudio);

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Blast the drones, harvest the cores.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${world.score}, wave ${world.wave}.`);
    playGameOver();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    const click = input.takeClick();
    const [mx, my] = input.direction();
    const pointer = input.pointer();
    const target = renderer.canvasToWorld(pointer.x, pointer.y);

    if (actions & ACTION_MUTE) {
      const muted = toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }

    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM || click) startGame();
    } else if (screen === SCREEN_PAUSED) {
      if (actions & ACTION_PAUSE || actions & ACTION_CONFIRM) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
    }

    if (screen === SCREEN_PLAY) {
      const ctrl = {
        mx,
        my,
        bomb: Boolean(actions & ACTION_BOMB),
        px: target.x,
        py: target.y,
        pointerFresh: pointer.fresh,
      };
      let firstStep = true;
      while (accumulator >= STEP) {
        const events = stepWorld(world, STEP, ctrl);
        accumulator -= STEP;
        // One-shot inputs fire once per frame, not once per caught-up step.
        if (firstStep) {
          ctrl.bomb = false;
          firstStep = false;
        }
        if (events & EVENT_SHOOT) playShoot();
        if (events & EVENT_KILL) playExplosion(false);
        if (events & EVENT_PICKUP) playPickup();
        if (events & EVENT_POWERUP) playPowerup();
        if (events & EVENT_BOMB) playBomb();
        if (events & EVENT_HIT) playHurt();
        if (events & EVENT_WAVE) announce(`Wave ${world.wave}.`);
        if (events & EVENT_CLEAR) playWaveClear();
        if (events & EVENT_OVER) endGame();
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }

    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting drones hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Nova Salvage. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

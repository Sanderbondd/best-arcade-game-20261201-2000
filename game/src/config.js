// Tunables for NOVA SALVAGE: one place holds every number the game balances on,
// so a wave, a speed or a score is a line here, never a magic number in the sim.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const STEP = 1 / 60;
export const PLAY_TOP = 76;
export const PLAY_BOTTOM = 780;
export const PLAY_LEFT = 24;
export const PLAY_RIGHT = 1256;

export const PLAYER_RADIUS = 14;
export const PLAYER_SPEED = 430;
export const PLAYER_FIRE_INTERVAL = 0.15;
export const PLAYER_BULLET_SPEED = 760;
export const PLAYER_BULLET_RADIUS = 4;
export const PLAYER_START_LIVES = 3;
export const PLAYER_INVULN_SECONDS = 2.5;
export const PLAYER_MAX_BOMBS = 3;
export const CORES_PER_BOMB = 6;

export const COMBO_WINDOW = 3;
export const COMBO_STEP = 2;
export const COMBO_MAX_MULTIPLIER = 8;
export const CORE_SCORE = 25;
export const DARING_SCORE = 50;
export const DARING_RADIUS = 140;
export const CORE_LIFETIME = 6;
export const POWERUP_DROP_CHANCE = 0.05;
export const POWERUP_FALL_SPEED = 90;

/** Points, health and shape of each scrap-drone kind. */
export const ENEMY_KINDS = {
  mite: { hp: 1, radius: 16, speed: 78, score: 50, color: '#ffcf4d', core: '#ffb02e' },
  weaver: { hp: 2, radius: 18, speed: 112, score: 100, color: '#ff5fd0', core: '#c93df0' },
  ram: { hp: 3, radius: 17, speed: 96, score: 150, color: '#ff6a3d', core: '#ff2e63' },
};

export const ENEMY_BULLET_SPEED = 230;
export const ENEMY_BULLET_RADIUS = 5;
export const ENEMY_BULLET_WAVE_SPEED = 10;
export const WEAVER_SHOT_INTERVAL = 3.1;
export const MITE_SHOT_WAVE = 4;
export const MITE_SHOT_INTERVAL = 4.2;
export const RAM_TELEGRAPH = 0.75;
export const RAM_DASH_SPEED = 500;

export const PARTICLE_MAX = 420;
export const FLOATER_MAX = 24;
export const SHAKE_DECAY = 26;

/** How a wave is built: how many drones, of which kinds, how fast they arrive. */
export function wavePlan(wave) {
  const mites = 6 + wave * 2;
  const weavers = wave >= 2 ? wave : 0;
  const rams = wave >= 3 ? wave - 1 : 0;
  return {
    mites,
    weavers,
    rams,
    total: mites + weavers + rams,
    spawnInterval: Math.max(0.32, 0.85 - wave * 0.05),
    speedScale: 1 + (wave - 1) * 0.045,
    bulletSpeed: ENEMY_BULLET_SPEED + wave * ENEMY_BULLET_WAVE_SPEED,
  };
}

/** The banner line a wave opens with. */
export function waveBanner(wave) {
  if (wave >= 5 && wave % 5 === 0) return 'SURGE — THE SCRAP FLEET';
  if (wave === 2) return 'WEAVERS INBOUND';
  if (wave === 3) return 'RAMS INBOUND — WATCH THE FLASH';
  if (wave === 4) return 'THE DRIFT THICKENS';
  return 'WAVE ' + wave;
}

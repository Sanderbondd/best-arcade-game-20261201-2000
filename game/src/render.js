// Everything the eye sees: the starfield, the drones, the skiff, the particles,
// and the HUD — score at the top, lives in a corner, the wave number, the game
// over with its final score. One canvas, one logical playfield of 1280x800,
// scaled to fit whatever window it opens in.
import { PLAY_TOP, VIEW_H, VIEW_W } from './config.js';
import { multiplier } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const MONO = '"Cascadia Code", "Courier New", monospace';

function formatScore(score) {
  return String(Math.floor(score)).padStart(6, '0');
}

function shipPath(ctx, size) {
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.85, size * 0.8);
  ctx.lineTo(0, size * 0.35);
  ctx.lineTo(-size * 0.85, size * 0.8);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = canvas.clientWidth || VIEW_W;
    canvas.height = canvas.clientHeight || VIEW_H;
  }
  resize();
  window.addEventListener('resize', resize);

  /** The scale and offset that map the logical 1280x800 field onto the canvas. */
  function view() {
    const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    return { scale, ox: (canvas.width - VIEW_W * scale) / 2, oy: (canvas.height - VIEW_H * scale) / 2 };
  }

  function canvasToWorld(cssX, cssY) {
    const v = view();
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(rect.width, 1);
    const scaleY = canvas.height / Math.max(rect.height, 1);
    return { x: (cssX * scaleX - v.ox) / v.scale, y: (cssY * scaleY - v.oy) / v.scale };
  }

  function drawShip(x, y, size, color, glow) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = glow;
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    shipPath(ctx, size);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eafcff';
    ctx.beginPath();
    ctx.arc(0, -size * 0.25, size * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMite(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.t * 1.2);
    ctx.shadowColor = enemy.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = enemy.flash > 0 ? '#ffffff' : enemy.color;
    ctx.beginPath();
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2;
      const px = Math.cos(angle) * enemy.radius;
      const py = Math.sin(angle) * enemy.radius;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = enemy.coreColor;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawWeaver(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    const pulse = 1 + Math.sin(enemy.t * 6) * 0.08;
    ctx.scale(pulse, pulse);
    ctx.shadowColor = enemy.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = enemy.flash > 0 ? '#ffffff' : enemy.color;
    ctx.beginPath();
    ctx.moveTo(0, -enemy.radius);
    ctx.lineTo(enemy.radius * 0.7, 0);
    ctx.lineTo(0, enemy.radius);
    ctx.lineTo(-enemy.radius * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = enemy.coreColor;
    ctx.beginPath();
    ctx.moveTo(-enemy.radius * 1.25, 0);
    ctx.lineTo(-enemy.radius * 0.55, -5);
    ctx.lineTo(-enemy.radius * 0.55, 5);
    ctx.closePath();
    ctx.moveTo(enemy.radius * 1.25, 0);
    ctx.lineTo(enemy.radius * 0.55, -5);
    ctx.lineTo(enemy.radius * 0.55, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawRam(enemy) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    const angle = enemy.state === 'dash' ? Math.atan2(enemy.vy, enemy.vx) + Math.PI / 2 : Math.PI;
    ctx.rotate(angle);
    if (enemy.state === 'telegraph') {
      const blink = Math.sin(enemy.t * 30) > 0;
      ctx.strokeStyle = blink ? '#ffffff' : '#ff2e63';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.shadowColor = enemy.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = enemy.flash > 0 ? '#ffffff' : enemy.color;
    ctx.beginPath();
    ctx.moveTo(0, enemy.radius * 1.15);
    ctx.lineTo(enemy.radius, -enemy.radius * 0.7);
    ctx.lineTo(0, -enemy.radius * 0.25);
    ctx.lineTo(-enemy.radius, -enemy.radius * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath();
    ctx.arc(0, enemy.radius * 0.2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawHud(world, best) {
    const player = world.player;
    ctx.save();
    // Top strip.
    ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, 64);
    ctx.fillStyle = 'rgba(125, 249, 255, 0.35)';
    ctx.fillRect(0, 64, VIEW_W, 2);

    // Lives, top left: a label and one little skiff per life.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#8fa8c8';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('LIVES', 24, 26);
    for (let index = 0; index < 3; index += 1) {
      const x = 96 + index * 30;
      if (index < player.lives) drawShip(x, 40, 11, '#7df9ff', '#7df9ff');
      else {
        ctx.strokeStyle = 'rgba(143, 168, 200, 0.4)';
        ctx.lineWidth = 1.5;
        ctx.save();
        ctx.translate(x, 40);
        shipPath(ctx, 11);
        ctx.stroke();
        ctx.restore();
      }
    }
    // Nova bombs and cores, under the lives.
    ctx.fillStyle = '#8fa8c8';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('NOVA', 24, 52);
    for (let index = 0; index < 3; index += 1) {
      ctx.beginPath();
      ctx.arc(96 + index * 22, 48, 6, 0, Math.PI * 2);
      if (index < player.bombs) {
        ctx.fillStyle = '#bfe9ff';
        ctx.shadowColor = '#bfe9ff';
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        ctx.strokeStyle = 'rgba(143, 168, 200, 0.4)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#7dff8a';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(`CORES ${player.cores}/6`, 176, 52);

    // Score, top centre, big.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fa8c8';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('S C O R E', VIEW_W / 2, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 34px ${MONO}`;
    ctx.shadowColor = '#7df9ff';
    ctx.shadowBlur = 12;
    ctx.fillText(formatScore(world.score), VIEW_W / 2, 56);
    ctx.shadowBlur = 0;

    // Wave and combo, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8fa8c8';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('WAVE', VIEW_W - 24, 24);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 34px ${MONO}`;
    ctx.fillText(String(world.wave), VIEW_W - 24, 56);
    const mult = multiplier(player.combo);
    if (mult > 1) {
      ctx.fillStyle = '#ffe14d';
      ctx.font = `700 16px ${FONT}`;
      ctx.fillText(`COMBO x${mult}`, VIEW_W - 100, 52);
    }
    if (best > 0) {
      ctx.fillStyle = '#8fa8c8';
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText(`BEST ${formatScore(best)}`, VIEW_W / 2, 80);
    }
    ctx.restore();
  }

  function drawBanner(world) {
    if (!world.banner || world.bannerTimer <= 0) return;
    const alpha = Math.min(1, world.bannerTimer / 0.6, (2.2 - world.bannerTimer) / 0.4 + 0.2);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 54px ${FONT}`;
    ctx.shadowColor = '#7df9ff';
    ctx.shadowBlur = 24;
    ctx.fillText(world.banner, VIEW_W / 2, 330);
    ctx.restore();
  }

  function centerText(text, y, size, color, glow) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = `800 ${size}px ${FONT}`;
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 26;
    }
    ctx.fillText(text, VIEW_W / 2, y);
    ctx.restore();
  }

  function drawTitle(world, best) {
    ctx.fillStyle = 'rgba(3, 5, 14, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    centerText('NOVA SALVAGE', 250, 84, '#ffffff', '#7df9ff');
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#bfe9ff';
    ctx.font = `400 22px ${FONT}`;
    ctx.fillText('Blast the scrap-drones. Harvest their cores. Don\u2019t get scrapped.', VIEW_W / 2, 300);
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d7e6f7';
    ctx.font = `400 19px ${FONT}`;
    ctx.fillText('MOVE  —  WASD / arrows, or steer with the mouse', VIEW_W / 2, 392);
    ctx.fillText('FIRE  —  automatic, always on', VIEW_W / 2, 424);
    ctx.fillText('NOVA BOMB  —  SPACE or CLICK, charged by 6 cores', VIEW_W / 2, 456);
    ctx.fillText('PAUSE  —  P        MUTE  —  M', VIEW_W / 2, 488);
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dff8a';
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText('Daring pickups — cores grabbed beside a live drone — pay double.', VIEW_W / 2, 540);
    ctx.restore();
    const blink = Math.sin(world.time * 4) > -0.4;
    if (blink) centerText('PRESS SPACE OR CLICK TO START', 620, 30, '#ffe14d', '#ffe14d');
    if (best > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8fa8c8';
      ctx.font = `700 16px ${FONT}`;
      ctx.fillText(`BEST  ${formatScore(best)}`, VIEW_W / 2, 668);
      ctx.restore();
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(3, 5, 14, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    centerText('PAUSED', 360, 64, '#ffffff', '#7df9ff');
    centerText('P OR SPACE TO RESUME', 430, 24, '#bfe9ff', null);
  }

  function drawOver(world, best) {
    const player = world.player;
    ctx.fillStyle = 'rgba(3, 5, 14, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    centerText('GAME OVER', 250, 84, '#ff5f6d', '#ff2e63');
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fa8c8';
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText('F I N A L   S C O R E', VIEW_W / 2, 330);
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 72px ${MONO}`;
    ctx.shadowColor = '#7df9ff';
    ctx.shadowBlur = 22;
    ctx.fillText(formatScore(world.score), VIEW_W / 2, 410);
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d7e6f7';
    ctx.font = `400 22px ${FONT}`;
    ctx.fillText(`Wave reached ${world.wave}  ·  Drones scrapped ${world.kills}`, VIEW_W / 2, 470);
    ctx.restore();
    if (world.score > 0 && world.score >= best) {
      centerText('NEW BEST!', 520, 30, '#ffe14d', '#ffe14d');
    } else if (best > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8fa8c8';
      ctx.font = `700 16px ${FONT}`;
      ctx.fillText(`BEST  ${formatScore(best)}`, VIEW_W / 2, 520);
      ctx.restore();
    }
    const blink = Math.sin(world.time * 4) > -0.4;
    if (blink) centerText('PRESS SPACE OR CLICK TO FLY AGAIN', 600, 26, '#7dff8a', '#7dff8a');
  }

  function draw(world, screen, best) {
    const v = view();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05060f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(v.scale, 0, 0, v.scale, v.ox, v.oy);
    const shakeX = world.shake > 0 ? (Math.sin(world.time * 91) * world.shake * 0.5) : 0;
    const shakeY = world.shake > 0 ? (Math.cos(world.time * 113) * world.shake * 0.5) : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Nebulae, then the starfield.
    for (const nebula of world.nebulae) {
      const gradient = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      gradient.addColorStop(0, nebula.color + Math.round(nebula.alpha * 255).toString(16).padStart(2, '0'));
      gradient.addColorStop(1, nebula.color + '00');
      ctx.fillStyle = gradient;
      ctx.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of world.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(world.time * 2 + star.phase);
      ctx.globalAlpha = twinkle * (0.35 + star.layer * 0.2);
      ctx.fillStyle = '#dfeaff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;

    // Cores and power-ups.
    for (const core of world.cores) {
      const blink = core.life < 1.5 ? (Math.sin(core.t * 18) > 0 ? 1 : 0.25) : 1;
      ctx.save();
      ctx.globalAlpha = blink;
      ctx.translate(core.x, core.y + Math.sin(core.t * 5) * 2);
      ctx.rotate(Math.PI / 4);
      ctx.shadowColor = '#7dff8a';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#7dff8a';
      ctx.fillRect(-6, -6, 12, 12);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#eaffea';
      ctx.fillRect(-2.5, -2.5, 5, 5);
      ctx.restore();
    }
    for (const powerup of world.powerups) {
      const colors = { spread: '#4dd8ff', rapid: '#ffe14d', aegis: '#7dff8a' };
      const letters = { spread: 'S', rapid: 'R', aegis: 'A' };
      ctx.save();
      ctx.translate(powerup.x, powerup.y);
      ctx.shadowColor = colors[powerup.kind];
      ctx.shadowBlur = 14;
      ctx.fillStyle = 'rgba(5, 10, 24, 0.9)';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = colors[powerup.kind];
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = colors[powerup.kind];
      ctx.font = `800 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(letters[powerup.kind], 0, 1);
      ctx.restore();
    }

    // Drones.
    for (const enemy of world.enemies) {
      if (enemy.kind === 'mite') drawMite(enemy);
      else if (enemy.kind === 'weaver') drawWeaver(enemy);
      else drawRam(enemy);
      if (enemy.maxHp > 1 && enemy.hp < enemy.maxHp) {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(enemy.x - 16, enemy.y - enemy.radius - 10, 32, 4);
        ctx.fillStyle = '#ff5f6d';
        ctx.fillRect(enemy.x - 16, enemy.y - enemy.radius - 10, 32 * (enemy.hp / enemy.maxHp), 4);
      }
    }

    // Skiff bullets and drone shots.
    ctx.save();
    ctx.shadowColor = '#7df9ff';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#aef6ff';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const bullet of world.bullets) {
      ctx.beginPath();
      ctx.moveTo(bullet.x - bullet.vx * 0.022, bullet.y - bullet.vy * 0.022);
      ctx.lineTo(bullet.x, bullet.y);
      ctx.stroke();
    }
    ctx.restore();
    for (const shot of world.shots) {
      const pulse = 1 + Math.sin(shot.t * 14) * 0.2;
      ctx.save();
      ctx.shadowColor = '#ff5f6d';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ff8a5f';
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, shot.r * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // The skiff, blinking while invulnerable, ringed while aegis holds.
    const player = world.player;
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      const blink = player.invuln > 0 && Math.sin(world.time * 24) > 0;
      if (!blink && !world.over) {
        if (player.thrust) {
          const flicker = 10 + Math.sin(world.time * 40) * 4;
          ctx.save();
          ctx.translate(player.x, player.y + 14);
          ctx.fillStyle = '#ff9d4d';
          ctx.beginPath();
          ctx.moveTo(-6, 0);
          ctx.lineTo(0, flicker + 8);
          ctx.lineTo(6, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        drawShip(player.x, player.y, 16, '#7df9ff', '#7df9ff');
        if (player.aegis) {
          ctx.save();
          ctx.strokeStyle = 'rgba(125, 255, 138, 0.85)';
          ctx.lineWidth = 2.5;
          ctx.shadowColor = '#7dff8a';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(player.x, player.y, 26 + Math.sin(world.time * 5) * 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Particles and floating score text.
    for (const particle of world.particles) {
      ctx.globalAlpha = Math.max(0, 1 - particle.t / particle.life);
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const floater of world.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - floater.t / floater.life);
      ctx.fillStyle = floater.color;
      ctx.font = `700 18px ${FONT}`;
      ctx.fillText(floater.text, floater.x, floater.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // HUD on every gameplay screen; banners over play.
    if (screen !== SCREEN_TITLE) drawHud(world, best);
    if (screen === SCREEN_PLAY) drawBanner(world);

    // The playfield's lower edge and the hint line.
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 249, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, PLAY_TOP);
    ctx.lineTo(VIEW_W, PLAY_TOP);
    ctx.stroke();
    ctx.restore();

    if (screen === SCREEN_TITLE) drawTitle(world, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(world, best);
  }

  return { draw, canvasToWorld, view };
}

// Synthesised sound effects through WebAudio: no audio files, no network, just
// oscillators and filtered noise, unlocked by the first key or click.
let context = null;
let muted = false;
let noiseBuffer = null;

function audioContext() {
  if (!context) {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
    const length = Math.floor(context.sampleRate * 0.4);
    noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

export function unlockAudio() {
  audioContext();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone({ frequency, endFrequency, duration, type, volume, delay = 0 }) {
  if (muted) return;
  const ctx = audioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency !== undefined) oscillator.frequency.exponentialRampToValueAtTime(Math.max(endFrequency, 1), start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function noise({ duration, volume, frequency, delay = 0 }) {
  if (muted) return;
  const ctx = audioContext();
  if (!ctx || !noiseBuffer) return;
  const start = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = frequency;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
  source.stop(start + duration + 0.02);
}

/** A short laser zip when the skiff fires. */
export function playShoot() {
  tone({ frequency: 880, endFrequency: 220, duration: 0.09, type: 'square', volume: 0.05 });
}

/** A drone breaking apart: noise burst plus a falling tone. */
export function playExplosion(big = false) {
  noise({ duration: big ? 0.5 : 0.28, volume: big ? 0.3 : 0.18, frequency: big ? 900 : 1400 });
  tone({ frequency: big ? 220 : 320, endFrequency: 40, duration: big ? 0.45 : 0.25, type: 'sawtooth', volume: 0.12 });
}

/** A core picked up: two rising blips. */
export function playPickup() {
  tone({ frequency: 660, duration: 0.07, type: 'sine', volume: 0.12 });
  tone({ frequency: 990, duration: 0.1, type: 'sine', volume: 0.12, delay: 0.06 });
}

/** A power-up caught: a bright little arpeggio. */
export function playPowerup() {
  tone({ frequency: 523, duration: 0.08, type: 'triangle', volume: 0.14 });
  tone({ frequency: 659, duration: 0.08, type: 'triangle', volume: 0.14, delay: 0.07 });
  tone({ frequency: 784, duration: 0.14, type: 'triangle', volume: 0.14, delay: 0.14 });
}

/** The nova bomb: a deep sweep and a wash of noise. */
export function playBomb() {
  tone({ frequency: 140, endFrequency: 1200, duration: 0.5, type: 'sawtooth', volume: 0.14 });
  noise({ duration: 0.6, volume: 0.2, frequency: 2400 });
}

/** The skiff taking a hit: a harsh crunch. */
export function playHurt() {
  noise({ duration: 0.35, volume: 0.28, frequency: 700 });
  tone({ frequency: 160, endFrequency: 50, duration: 0.35, type: 'square', volume: 0.16 });
}

/** A wave cleared: a rising chime. */
export function playWaveClear() {
  tone({ frequency: 392, duration: 0.1, type: 'triangle', volume: 0.12 });
  tone({ frequency: 523, duration: 0.1, type: 'triangle', volume: 0.12, delay: 0.09 });
  tone({ frequency: 659, duration: 0.18, type: 'triangle', volume: 0.12, delay: 0.18 });
}

/** Game over: three slow falling notes. */
export function playGameOver() {
  tone({ frequency: 330, duration: 0.3, type: 'triangle', volume: 0.16 });
  tone({ frequency: 262, duration: 0.3, type: 'triangle', volume: 0.16, delay: 0.28 });
  tone({ frequency: 196, duration: 0.55, type: 'triangle', volume: 0.16, delay: 0.56 });
}

// Keyboard and mouse, read once a frame: held keys give a move direction, and
// one-shot actions (bomb, confirm, pause, mute) are taken, not polled, so a press
// fires once no matter how many fixed steps the frame catches up on.
export const ACTION_CONFIRM = 1;
export const ACTION_BOMB = 2;
export const ACTION_PAUSE = 4;
export const ACTION_MUTE = 8;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let mouseX = 0;
  let mouseY = 0;
  let mouseActive = false;
  let mouseSeenAt = -Infinity;

  function keyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM | ACTION_BOMB;
      event.preventDefault();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
  }

  function keyUp(event) {
    keys.delete(event.code);
  }

  function pointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseActive = true;
    mouseSeenAt = performance.now();
  }

  function pointerDown(event) {
    pointerMove(event);
    click = { x: mouseX, y: mouseY };
    actions |= ACTION_CONFIRM | ACTION_BOMB;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerdown', pointerDown);
  window.addEventListener('blur', () => keys.clear());

  return {
    /** The held-keys move direction, normalised. */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const move = MOVE_KEYS[code];
        if (move) {
          x += move[0];
          y += move[1];
        }
      }
      const length = Math.hypot(x, y);
      return length > 0 ? [x / length, y / length] : [0, 0];
    },

    /** The pointer in canvas pixels, and whether it moved in the last second. */
    pointer() {
      return { x: mouseX, y: mouseY, fresh: mouseActive && performance.now() - mouseSeenAt < 1000 };
    },

    /** One-shot actions since the last take, then cleared. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },

    /** The last click since the last take, then cleared. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}

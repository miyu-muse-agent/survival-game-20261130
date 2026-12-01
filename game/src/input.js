// Keyboard and mouse, read once a frame. WASD or arrow keys move; clicking the ground sets a
// walk target, clicking a tree, rock, bush or wolf within reach uses it; E gathers, Space swings
// the axe, Q eats a berry, 1/2/3 craft, P or Esc pauses, Enter or click starts and restarts.
import { CRAFT } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_GATHER = 8;
export const ACTION_ATTACK = 16;
export const ACTION_CRAFT_FIRE = 32;
export const ACTION_CRAFT_HUT = 64;
export const ACTION_CRAFT_TORCH = 128;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  q: ACTION_EAT,
  Q: ACTION_EAT,
  e: ACTION_GATHER,
  E: ACTION_GATHER,
  '1': ACTION_CRAFT_FIRE,
  '2': ACTION_CRAFT_HUT,
  '3': ACTION_CRAFT_TORCH,
};

/** A point the player walks toward after clicking the ground; null when none. */
export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let clickUsed = false;

  function canvasPoint(event) {
    // The canvas paints a fixed 1280x720 logical view, scaled by the renderer; clicks are read
    // back into that same logical space whatever the screen's pixel density.
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    const action = KEY_ACTIONS[event.key] ?? KEY_ACTIONS[event.key.toLowerCase()];
    if (action !== undefined) {
      actions |= action;
      event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  });
  canvas.addEventListener('mousedown', (event) => {
    click = canvasPoint(event);
    clickUsed = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) x += 1;
    if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('s') || keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  return {
    direction,
    /** One-shot actions pressed since the last read, plus the latest mouse click. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The latest click in canvas pixels, once; later reads return null until a new click. */
    takeClick() {
      if (click === null || clickUsed) return null;
      clickUsed = true;
      return click;
    },
    /** True while the player holds Space: a held swing. */
    get swingHeld() {
      return keys.has(' ');
    },
    craftName(action) {
      if (action & ACTION_CRAFT_FIRE) return 'campfire';
      if (action & ACTION_CRAFT_HUT) return 'hut';
      if (action & ACTION_CRAFT_TORCH) return 'torch';
      return null;
    },
  };
}

export { CRAFT };

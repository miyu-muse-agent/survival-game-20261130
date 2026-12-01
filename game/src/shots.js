// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward from
// a fresh world for a fixed number of steps, steered by a simple autopilot, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
//
// - start: a quiet dawn, the title over the forest.
// - play: the pilot gathers wood and stone, builds a campfire and a torch, picks berries, then
//   stands by the fire at nightfall while a wolf circles — the full game in one frame.
// - end: a careless pilot that never gathers or eats, caught by the night — the game-over screen.
import { STEP } from './config.js';
import { phaseOf } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_LIMIT_SECONDS = 130;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearest(state, kinds, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const r of state.resources) {
    if (!kinds.includes(r.kind) || r.hits <= 0) continue;
    if (r.kind === 'bush' && r.berries <= 0) continue;
    if (r.kind === 'mushroom' && r.count <= 0) continue;
    const d = dist(x, y, r.x, r.y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

function toward(state, tx, ty) {
  const p = state.player;
  const d = dist(p.x, p.y, tx, ty);
  if (d < 6) return { dx: 0, dy: 0 };
  return { dx: (tx - p.x) / d, dy: (ty - p.y) / d };
}

/** The play scene's pilot: gather, build, eat, then hold by the fire as night falls. */
function playPilot(state) {
  const p = state.player;
  const inv = state.inventory;
  const input = { dx: 0, dy: 0, click: null, gather: false, attack: false, craft: null, eat: false, swingHeld: false };
  const fire = state.buildings.find((b) => b.kind === 'campfire');
  const wolf = state.wolves.find((w) => w.hp > 0 && dist(p.x, p.y, w.x, w.y) < 170);
  if (wolf) {
    const move = toward(state, wolf.x, wolf.y);
    input.dx = move.dx;
    input.dy = move.dy;
    input.attack = true;
    return input;
  }
  if (!fire) {
    if (inv.wood < 5) {
      const tree = nearest(state, ['tree'], p.x, p.y);
      if (tree) {
        if (dist(p.x, p.y, tree.x, tree.y) < 80) input.gather = true;
        else {
          const move = toward(state, tree.x, tree.y);
          input.dx = move.dx;
          input.dy = move.dy;
        }
      }
      return input;
    }
    if (inv.stone < 3) {
      const rock = nearest(state, ['rock'], p.x, p.y);
      if (rock) {
        if (dist(p.x, p.y, rock.x, rock.y) < 80) input.gather = true;
        else {
          const move = toward(state, rock.x, rock.y);
          input.dx = move.dx;
          input.dy = move.dy;
        }
      }
      return input;
    }
    input.craft = 'campfire';
    return input;
  }
  if (!state.torch && inv.wood >= 2) {
    input.craft = 'torch';
    return input;
  }
  if (inv.berry < 3) {
    const bush = nearest(state, ['bush'], p.x, p.y);
    if (bush) {
      if (dist(p.x, p.y, bush.x, bush.y) < 80) input.gather = true;
      else {
        const move = toward(state, bush.x, bush.y);
        input.dx = move.dx;
        input.dy = move.dy;
      }
      return input;
    }
  }
  if (state.hunger < 65 && inv.berry > 0) {
    input.eat = true;
    return input;
  }
  // Hold by the fire and watch the dark.
  const move = toward(state, fire.x, fire.y - 60);
  input.dx = move.dx;
  input.dy = move.dy;
  return input;
}

/** The end scene's pilot: wanders, gathers nothing, eats nothing. */
function endPilot(state, t) {
  const angle = Math.sin(t * 0.23) * 2.1 + Math.sin(t * 0.071) * 1.3;
  return { dx: Math.cos(angle), dy: Math.sin(angle), click: null, gather: false, attack: false, craft: null, eat: false, swingHeld: false };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) {
      world.step(SAMPLE, { dx: 0, dy: 0, click: null, gather: false, attack: false, craft: null, eat: false, swingHeld: false });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    let t = 0;
    while (t < PLAY_LIMIT_SECONDS) {
      world.step(SAMPLE, playPilot(state));
      t += SAMPLE;
      const phase = phaseOf(state.time);
      // Wait until a wolf has closed in on the firelight, so the threat is on screen.
      const wolfClose = state.wolves.some((w) => w.hp > 0 && dist(state.player.x, state.player.y, w.x, w.y) < 250);
      const fire = state.buildings.find((b) => b.kind === 'campfire');
      const byFire = fire && dist(state.player.x, state.player.y, fire.x, fire.y) < 130;
      if (phase === 'night' && wolfClose && byFire) break;
    }
    return { screen: SCREEN_PLAY, best: state.day };
  }
  let t = 0;
  while (t < END_LIMIT_SECONDS) {
    if (world.step(SAMPLE, endPilot(state, t)) & 2) break;
    t += SAMPLE;
  }
  return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.day };
}

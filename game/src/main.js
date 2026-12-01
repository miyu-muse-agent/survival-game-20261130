// Boot and the one loop: input is read once a frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the world. ?shot=start|play|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createWorld, EVENT_CRAFT, EVENT_EAT, EVENT_HURT, EVENT_OVER, EVENT_PICKUP } from './world.js';
import { ACTION_CONFIRM, ACTION_CRAFT_FIRE, ACTION_CRAFT_HUT, ACTION_CRAFT_TORCH, ACTION_EAT, ACTION_GATHER, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, screenToWorld } from './render.js';
import { ensureAudio, playClick, playCraft, playEat, playGameOver, playHurt, playPickup } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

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
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 3.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let pendingActions = 0;
  let pendingClick = null;
  // A handle for play-testing and screenshots; the game itself never reads it.
  window.__wildroot = world;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    ensureAudio();
    playClick();
    announce('Day 1. Gather wood, stone and berries before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.day > best) {
      best = world.state.day;
      saveBest(best);
    }
    playGameOver();
    announce(`Game over. You survived ${world.state.day} day${world.state.day === 1 ? '' : 's'}. Score ${world.state.score}.`);
  }

  /** Screen changes from one frame's actions and click; returns true when the game started. */
  function handleScreens(actions, click) {
    if (actions & ACTION_CONFIRM || click) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        ensureAudio();
        startGame();
        return true;
      }
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return false;
  }

  function step(actions, click) {
    if (screen === SCREEN_TITLE) {
      // The forest idles behind the title.
      world.step(STEP, { dx: 0, dy: 0, click: null, gather: false, attack: false, craft: null, eat: false, swingHeld: false });
      return;
    }
    const dir = input.direction();
    const craft = input.craftName(actions);
    const worldInput = {
      dx: dir.x,
      dy: dir.y,
      click: click ? screenToWorld(world.state, click.x, click.y) : null,
      gather: Boolean(actions & ACTION_GATHER),
      attack: false,
      craft,
      eat: Boolean(actions & ACTION_EAT),
      swingHeld: input.swingHeld && screen === SCREEN_PLAY,
    };
    if (actions & (ACTION_CRAFT_FIRE | ACTION_CRAFT_HUT | ACTION_CRAFT_TORCH)) ensureAudio();
    if (click) ensureAudio();
    const events = world.step(STEP, worldInput);
    if (events & EVENT_PICKUP) playPickup();
    if (events & EVENT_CRAFT) playCraft();
    if (events & EVENT_EAT) playEat();
    if (events & EVENT_HURT) playHurt();
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // One-shot actions are stashed until a world step runs: on a fast display several frames
    // can pass between steps, and a press read on a step-less frame must not vanish.
    pendingActions |= input.takeActions();
    if (pendingClick === null) pendingClick = input.takeClick();
    const actions = pendingActions;
    const click = pendingClick;
    handleScreens(actions, click);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      // One-shot actions and the click belong to the first step only; later catch-up steps
      // replay movement alone, so a single press never gathers twice.
      let firstStep = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(firstStep ? actions : 0, firstStep ? click : null);
        firstStep = false;
        accumulator -= STEP;
      }
      if (!firstStep) {
        pendingActions = 0;
        pendingClick = null;
      }
    } else {
      accumulator = 0;
      pendingActions = 0;
      pendingClick = null;
    }
    renderer.draw(world.state, screen, best, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wildroot. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

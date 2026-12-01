// Every sound is a small synthesized tone or noise burst through WebAudio: no audio files,
// no network, nothing to load. The context is created on the first click or keypress, since
// browsers only allow sound after a gesture.
let ctx = null;
let master = null;

export function ensureAudio() {
  try {
    if (!ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    // Sound is a garnish: a game without it still plays.
  }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || !master) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  } catch {
    // Ignore audio errors.
  }
}

function noise(dur, vol, lowpass) {
  if (!ctx || !master) return;
  try {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  } catch {
    // Ignore audio errors.
  }
}

/** A woody thunk: the axe biting into a tree or rock. */
export function playChop() {
  noise(0.09, 0.5, 900);
  tone(140, 0.08, 'triangle', 0.35, 70);
}

/** A bright pop when something is picked up. */
export function playPickup() {
  tone(660, 0.09, 'sine', 0.4, 990);
}

/** A warm little chord when something is built. */
export function playCraft() {
  tone(392, 0.16, 'triangle', 0.35);
  setTimeout(() => tone(523, 0.2, 'triangle', 0.35), 70);
  setTimeout(() => tone(659, 0.24, 'triangle', 0.3), 140);
}

/** A soft munch. */
export function playEat() {
  noise(0.07, 0.3, 1400);
  setTimeout(() => noise(0.06, 0.25, 1200), 90);
}

/** A low thud when the player is hurt. */
export function playHurt() {
  tone(110, 0.25, 'sawtooth', 0.4, 55);
  noise(0.12, 0.35, 500);
}

/** A long, lonely howl when a wolf appears. */
export function playHowl() {
  tone(420, 0.9, 'sine', 0.25, 640);
  setTimeout(() => tone(620, 0.7, 'sine', 0.18, 380), 500);
}

/** A short click for buttons and menus. */
export function playClick() {
  tone(520, 0.05, 'square', 0.15);
}

/** A sad descending line for the end of a run. */
export function playGameOver() {
  tone(392, 0.3, 'triangle', 0.3, 370);
  setTimeout(() => tone(311, 0.3, 'triangle', 0.3, 294), 220);
  setTimeout(() => tone(233, 0.55, 'triangle', 0.3, 220), 440);
}

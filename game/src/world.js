// The world: a forest clearing with a pond, trees, rocks, berry bushes and mushrooms, a day and
// night cycle, wolves that hunt after dusk, and the gathering, crafting and eating that keep the
// forager Wren alive. Everything random comes from the seeded generator, so one seed always
// builds the same world.
import { CRAFT, DAY_LENGTH, EAT, PHASES, PLAYER, RESOURCE, SCORE, WOLF, WORLD } from './config.js';
import { createRandom, randomPick } from './random.js';

export const EVENT_HURT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_CRAFT = 8;
export const EVENT_EAT = 16;
export const EVENT_BUILD = 32;
export const EVENT_DAY = 64;

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_MUSHROOM = 'mushroom';

export function phaseOf(time) {
  const t = time % DAY_LENGTH;
  if (t < PHASES.dawn) return 'dawn';
  if (t < PHASES.dawn + PHASES.day) return 'day';
  if (t < PHASES.dawn + PHASES.day + PHASES.dusk) return 'dusk';
  return 'night';
}

/** 0 = deep night, 1 = bright noon: how much light the sky gives. */
export function daylight(time) {
  const phase = phaseOf(time);
  const t = time % DAY_LENGTH;
  if (phase === 'dawn') return 0.35 + 0.65 * (t / PHASES.dawn);
  if (phase === 'day') return 1;
  if (phase === 'dusk') return 1 - 0.75 * ((t - PHASES.dawn - PHASES.day) / PHASES.dusk);
  const nightT = (t - PHASES.dawn - PHASES.day - PHASES.dusk) / PHASES.night;
  return 0.25 + 0.1 * Math.sin(nightT * Math.PI);
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function scatter(random, count, margin, avoid) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 40) {
    guard += 1;
    const x = margin + random() * (WORLD.width - margin * 2);
    const y = margin + random() * (WORLD.height - margin * 2);
    if (avoid && avoid.some((a) => distance(x, y, a.x, a.y) < a.r)) continue;
    points.push({ x, y });
  }
  return points;
}

export function createWorld(seed) {
  let random = createRandom(seed);
  const state = {
    seed,
    time: 0,
    day: 1,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    score: 0,
    gathered: 0,
    craftedCount: 0,
    wolvesBeaten: 0,
    over: false,
    overReason: '',
    player: { x: WORLD.width / 2, y: WORLD.height / 2, facing: 1, moving: false, swing: 0, hurt: 0, attackCd: 0 },
    walkTarget: null,
    inventory: { wood: 0, stone: 0, berry: 0, mushroom: 0 },
    torch: false,
    resources: [],
    buildings: [],
    wolves: [],
    particles: [],
    messages: [],
    pond: { x: 0, y: 0, r: 130 },
    flowers: [],
    tufts: [],
    rain: { on: false, timer: 30, drops: [] },
    spawnTimer: 0,
    lastPhase: 'dawn',
  };

  function reset() {
    random = createRandom(seed);
    state.time = 0;
    state.day = 1;
    state.health = PLAYER.maxHealth;
    state.hunger = PLAYER.maxHunger;
    state.score = 0;
    state.gathered = 0;
    state.craftedCount = 0;
    state.wolvesBeaten = 0;
    state.over = false;
    state.overReason = '';
    state.player = { x: WORLD.width / 2, y: WORLD.height / 2, facing: 1, moving: false, swing: 0, hurt: 0, attackCd: 0 };
    state.walkTarget = null;
    state.inventory = { wood: 0, stone: 0, berry: 0, mushroom: 0 };
    state.torch = false;
    state.resources = [];
    state.buildings = [];
    state.wolves = [];
    state.particles = [];
    state.messages = [];
    state.rain = { on: false, timer: 25 + random() * 30, drops: [] };
    state.spawnTimer = 6;
    state.lastPhase = 'dawn';

    const centre = { x: WORLD.width / 2, y: WORLD.height / 2, r: 180 };
    state.pond = { x: 320 + random() * 300, y: 300 + random() * 240, r: 110 + random() * 50 };
    const avoid = [centre, { x: state.pond.x, y: state.pond.y, r: state.pond.r + 60 }];

    for (const p of scatter(random, 46, 90, avoid)) {
      state.resources.push({ kind: KIND_TREE, x: p.x, y: p.y, hits: RESOURCE.treeHits, maxHits: RESOURCE.treeHits, size: 0.85 + random() * 0.5, autumn: random() < 0.25, sway: random() * Math.PI * 2 });
    }
    for (const p of scatter(random, 20, 90, avoid)) {
      state.resources.push({ kind: KIND_ROCK, x: p.x, y: p.y, hits: RESOURCE.rockHits, maxHits: RESOURCE.rockHits, size: 0.8 + random() * 0.6 });
    }
    for (const p of scatter(random, 14, 90, avoid)) {
      state.resources.push({ kind: KIND_BUSH, x: p.x, y: p.y, hits: 1, maxHits: 1, berries: RESOURCE.berriesPerBush, regrow: 0, size: 0.9 + random() * 0.4 });
    }
    for (const p of scatter(random, 10, 90, avoid)) {
      state.resources.push({ kind: KIND_MUSHROOM, x: p.x, y: p.y, hits: 1, maxHits: 1, count: RESOURCE.mushroomsPerPatch, regrow: 0, size: 0.9 + random() * 0.3 });
    }
    for (const p of scatter(random, 60, 60, avoid)) {
      state.flowers.push({ x: p.x, y: p.y, color: randomPick(random, ['#e8a0b4', '#f2d06b', '#b48ae0', '#f4f4f4']) });
    }
    for (const p of scatter(random, 120, 40, avoid)) {
      state.tufts.push({ x: p.x, y: p.y, size: 4 + random() * 5 });
    }
    say('Day 1 — gather wood, stone and berries before dark.');
  }

  function say(text) {
    state.messages.push({ text, ttl: 4 });
    if (state.messages.length > 3) state.messages.shift();
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.5 + Math.random() * 0.4, ttl: 0.9, color, size: 2 + Math.random() * 3 });
    }
    if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
  }

  function nearestResource(x, y, maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const r of state.resources) {
      if (r.hits <= 0) continue;
      if (r.kind === KIND_BUSH && r.berries <= 0) continue;
      if (r.kind === KIND_MUSHROOM && r.count <= 0) continue;
      const d = distance(x, y, r.x, r.y);
      if (d < bestDist) {
        bestDist = d;
        best = r;
      }
    }
    return best;
  }

  function gather(resource) {
    const p = state.player;
    p.swing = PLAYER.swingTime;
    p.facing = resource.x >= p.x ? 1 : -1;
    let event = EVENT_PICKUP;
    if (resource.kind === KIND_TREE) {
      resource.hits -= 1;
      state.inventory.wood += RESOURCE.woodPerHit;
      burst(resource.x, resource.y - 30, '#7fae5a', 8, 90);
      say(`+1 Wood  (${state.inventory.wood} in your pack)`);
      if (resource.hits <= 0) say('The tree is down — a stump is left.');
    } else if (resource.kind === KIND_ROCK) {
      resource.hits -= 1;
      state.inventory.stone += RESOURCE.stonePerHit;
      burst(resource.x, resource.y - 8, '#b9b9c0', 8, 90);
      say(`+1 Stone  (${state.inventory.stone} in your pack)`);
      if (resource.hits <= 0) say('The rock crumbles away.');
    } else if (resource.kind === KIND_BUSH) {
      resource.berries -= 1;
      state.inventory.berry += 1;
      burst(resource.x, resource.y - 12, '#c94f6d', 6, 70);
      say(`+1 Berry  (${state.inventory.berry} in your pack)`);
      if (resource.berries <= 0) {
        resource.hits = 0;
        resource.regrow = RESOURCE.bushRegrow;
        say('Bush picked clean — berries grow back.');
      }
    } else if (resource.kind === KIND_MUSHROOM) {
      resource.count -= 1;
      state.inventory.mushroom += 1;
      burst(resource.x, resource.y - 6, '#e8e0d0', 6, 70);
      say(`+1 Mushroom  (${state.inventory.mushroom} in your pack)`);
      if (resource.count <= 0) {
        resource.hits = 0;
        resource.regrow = RESOURCE.bushRegrow;
        say('Mushrooms picked — more will sprout.');
      }
    }
    state.gathered += 1;
    state.score += SCORE.perGather;
    return event;
  }

  function attack() {
    const p = state.player;
    if (p.attackCd > 0) return 0;
    p.attackCd = PLAYER.attackCooldown;
    p.swing = PLAYER.swingTime;
    let hitSomething = false;
    for (const wolf of state.wolves) {
      if (wolf.hp <= 0) continue;
      const d = distance(p.x, p.y, wolf.x, wolf.y);
      if (d < PLAYER.attackRange + WOLF.radius) {
        wolf.hp -= PLAYER.attackDamage;
        wolf.x += ((wolf.x - p.x) / (d || 1)) * 46;
        wolf.y += ((wolf.y - p.y) / (d || 1)) * 46;
        burst(wolf.x, wolf.y, '#cfd2da', 10, 120);
        hitSomething = true;
        if (wolf.hp <= 0) {
          state.wolvesBeaten += 1;
          state.score += SCORE.perWolf;
          say('Wolf driven off! +25');
          burst(wolf.x, wolf.y, '#9aa0ad', 16, 140);
        }
      }
    }
    if (!hitSomething) {
      // A swing at nothing still stirs the air; the axe can also fell a tree up close.
      const near = nearestResource(p.x, p.y, PLAYER.gatherRange);
      if (near && (near.kind === KIND_TREE || near.kind === KIND_ROCK)) return gather(near);
    }
    return hitSomething ? EVENT_PICKUP : 0;
  }

  function tryCraft(kind) {
    const recipe = CRAFT[kind];
    if (!recipe) return 0;
    if (kind === 'torch' && state.torch) {
      say('You already carry a torch.');
      return 0;
    }
    if (state.inventory.wood < recipe.wood || state.inventory.stone < recipe.stone) {
      say(`Need ${recipe.wood} wood and ${recipe.stone} stone for a ${recipe.label}.`);
      return 0;
    }
    state.inventory.wood -= recipe.wood;
    state.inventory.stone -= recipe.stone;
    if (kind === 'torch') {
      state.torch = true;
      say('Torch lit — its light follows you.');
    } else {
      const p = state.player;
      const bx = p.x + p.facing * 52;
      const by = p.y + 30;
      state.buildings.push({ kind, x: Math.max(70, Math.min(WORLD.width - 70, bx)), y: Math.max(70, Math.min(WORLD.height - 70, by)), lit: true });
      burst(bx, by, '#ffd23c', 18, 110);
      say(kind === 'campfire' ? 'Campfire built! Wolves keep their distance.' : 'Hut built! Rest here to heal.');
    }
    state.craftedCount += 1;
    state.score += SCORE.perCraft;
    return EVENT_CRAFT | EVENT_BUILD;
  }

  function eat() {
    if (state.inventory.berry > 0) {
      state.inventory.berry -= 1;
      state.hunger = Math.min(PLAYER.maxHunger, state.hunger + EAT.berryHunger);
      state.health = Math.min(PLAYER.maxHealth, state.health + EAT.berryHealth);
      say('Ate a berry. Tasty!');
      return EVENT_EAT;
    }
    if (state.inventory.mushroom > 0) {
      state.inventory.mushroom -= 1;
      state.hunger = Math.min(PLAYER.maxHunger, state.hunger + EAT.mushroomHunger);
      say('Ate a mushroom. Filling enough.');
      return EVENT_EAT;
    }
    say('Nothing to eat — pick berries or mushrooms.');
    return 0;
  }

  function sheltered() {
    const p = state.player;
    for (const b of state.buildings) {
      if (b.kind === 'hut' && distance(p.x, p.y, b.x, b.y) < 74) return true;
    }
    return false;
  }

  function nearFire() {
    const p = state.player;
    for (const b of state.buildings) {
      if (b.kind === 'campfire' && b.lit && distance(p.x, p.y, b.x, b.y) < 130) return true;
    }
    return false;
  }

  function spawnWolf(random) {
    const p = state.player;
    const angle = random() * Math.PI * 2;
    const d = WOLF.spawnDistance + random() * 120;
    const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(angle) * d));
    const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(angle) * d));
    state.wolves.push({ x, y, hp: WOLF.maxHealth, biteCd: 0, wander: random() * Math.PI * 2, howled: false });
    say('A howl in the dark… a wolf is near!');
  }

  /** Advance the world one fixed step. `input` carries movement, clicks and one-shot actions. */
  function step(dt, input) {
    if (state.over) return 0;
    let events = 0;
    const p = state.player;
    state.time += dt;
    const phase = phaseOf(state.time);
    if (phase !== state.lastPhase) {
      state.lastPhase = phase;
      if (phase === 'dusk') say('Dusk falls — wolves will hunt tonight.');
      if (phase === 'night') say('Night. Stay near your fire.');
      if (phase === 'dawn') {
        state.day += 1;
        state.score += SCORE.perDay;
        say(`Day ${state.day} — you survived the night! +50`);
        events |= EVENT_DAY;
      }
    }

    // --- movement: keys first, else the clicked walk target ---
    let mx = input.dx || 0;
    let my = input.dy || 0;
    if (mx === 0 && my === 0 && state.walkTarget) {
      const dx = state.walkTarget.x - p.x;
      const dy = state.walkTarget.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 8) state.walkTarget = null;
      else {
        mx = dx / d;
        my = dy / d;
      }
    }
    if (mx !== 0 || my !== 0) {
      state.walkTarget = null;
      p.moving = true;
      if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
      p.x = Math.max(40, Math.min(WORLD.width - 40, p.x + mx * PLAYER.speed * dt));
      p.y = Math.max(40, Math.min(WORLD.height - 40, p.y + my * PLAYER.speed * dt));
    } else {
      p.moving = false;
    }
    // Gentle push-out from solid things so the player walks around them.
    for (const r of state.resources) {
      if (r.hits <= 0) continue;
      const solid = r.kind === KIND_TREE ? 20 : r.kind === KIND_ROCK ? 22 : 0;
      if (!solid) continue;
      const d = distance(p.x, p.y, r.x, r.y);
      if (d < solid + PLAYER.radius && d > 0.01) {
        p.x += ((p.x - r.x) / d) * (solid + PLAYER.radius - d);
        p.y += ((p.y - r.y) / d) * (solid + PLAYER.radius - d);
      }
    }
    for (const b of state.buildings) {
      // The fire's stones keep you out; the hut's doorway lets you step inside to rest.
      if (b.kind !== 'campfire') continue;
      const d = distance(p.x, p.y, b.x, b.y);
      if (d < 18 + PLAYER.radius && d > 0.01) {
        p.x += ((p.x - b.x) / d) * (18 + PLAYER.radius - d);
        p.y += ((p.y - b.y) / d) * (18 + PLAYER.radius - d);
      }
    }

    // --- mouse click: use what is near the click, else walk there ---
    if (input.click) {
      const c = input.click;
      const wolf = state.wolves.find((w) => w.hp > 0 && distance(c.x, c.y, w.x, w.y) < WOLF.radius + 26);
      const resource = nearestResource(c.x, c.y, 60);
      if (wolf && distance(p.x, p.y, wolf.x, wolf.y) < PLAYER.attackRange + 40) {
        events |= attack();
      } else if (resource && distance(p.x, p.y, resource.x, resource.y) < PLAYER.gatherRange + 30) {
        events |= gather(resource);
      } else if (wolf || resource) {
        state.walkTarget = { x: c.x, y: c.y };
      } else {
        state.walkTarget = { x: c.x, y: c.y };
      }
    }
    if (input.gather) {
      const near = nearestResource(p.x, p.y, PLAYER.gatherRange);
      if (near) events |= gather(near);
    }
    if (input.attack || input.swingHeld) events |= attack();
    if (input.craft) events |= tryCraft(input.craft);
    if (input.eat) events |= eat();

    // --- hunger, health, rest ---
    const night = phase === 'night' || phase === 'dusk';
    state.hunger -= (night ? PLAYER.hungerDrainNight : PLAYER.hungerDrain) * dt;
    if (state.hunger <= 0) {
      state.hunger = 0;
      state.health -= PLAYER.starveDrain * dt;
      if (random() < dt * 0.5) say('You are starving — eat something!');
    }
    if (nearFire() || sheltered()) {
      state.health = Math.min(PLAYER.maxHealth, state.health + PLAYER.restHeal * dt);
    }
    if (p.swing > 0) p.swing -= dt;
    if (p.attackCd > 0) p.attackCd -= dt;
    if (p.hurt > 0) p.hurt -= dt;

    // --- regrowth ---
    for (const r of state.resources) {
      if (r.hits <= 0 && r.regrow > 0) {
        r.regrow -= dt;
        if (r.regrow <= 0) {
          r.hits = r.maxHits;
          if (r.kind === KIND_BUSH) r.berries = RESOURCE.berriesPerBush;
          if (r.kind === KIND_MUSHROOM) r.count = RESOURCE.mushroomsPerPatch;
        }
      }
    }

    // --- wolves ---
    const wolvesWanted = phase === 'night' ? Math.min(WOLF.maxWolves, 1 + Math.floor(state.day / 2)) : phase === 'dusk' ? 1 : 0;
    state.spawnTimer -= dt;
    if (state.wolves.filter((w) => w.hp > 0).length < wolvesWanted && state.spawnTimer <= 0) {
      spawnWolf(random);
      state.spawnTimer = 9 + random() * 8;
    }
    for (const wolf of state.wolves) {
      if (wolf.hp <= 0) continue;
      const d = distance(wolf.x, wolf.y, p.x, p.y);
      const speed = phase === 'night' ? WOLF.speedNight : WOLF.speed;
      // A lit campfire holds them off; a hut's walls do too.
      let blocked = false;
      for (const b of state.buildings) {
        if (b.kind === 'campfire' && b.lit && distance(wolf.x, wolf.y, b.x, b.y) < WOLF.fireKeepOut) blocked = true;
      }
      const playerSheltered = sheltered();
      if (playerSheltered && d < 90) blocked = true;
      if (wolf.biteCd > 0) wolf.biteCd -= dt;
      if (blocked) {
        // Circle the fire, snarling, waiting for an opening.
        wolf.wander += dt * 1.4;
        const fire = state.buildings.find((b) => b.kind === 'campfire' && b.lit);
        const cx = fire ? fire.x : p.x;
        const cy = fire ? fire.y : p.y;
        const ang = Math.atan2(wolf.y - cy, wolf.x - cx) + dt * 0.5;
        const keep = WOLF.fireKeepOut + 24;
        wolf.x = cx + Math.cos(ang) * keep;
        wolf.y = cy + Math.sin(ang) * keep;
      } else if (d > 34) {
        wolf.x += ((p.x - wolf.x) / d) * speed * dt;
        wolf.y += ((p.y - wolf.y) / d) * speed * dt;
      } else if (wolf.biteCd <= 0) {
        wolf.biteCd = WOLF.biteCooldown;
        state.health -= WOLF.biteDamage;
        p.hurt = 0.5;
        events |= EVENT_HURT;
        burst(p.x, p.y, '#ff6b5e', 8, 100);
        say('Ouch! A wolf bit you!');
      }
      if (!wolf.howled && phase === 'night' && random() < dt * 0.1) {
        wolf.howled = true;
        say('A wolf howls nearby…');
      }
    }
    state.wolves = state.wolves.filter((w) => w.hp > 0);

    // --- weather: rain comes and goes ---
    state.rain.timer -= dt;
    if (state.rain.timer <= 0) {
      state.rain.on = !state.rain.on;
      state.rain.timer = state.rain.on ? 10 + random() * 12 : 30 + random() * 40;
      if (state.rain.on) say('Rain starts pattering on the leaves.');
    }
    if (state.rain.on) {
      for (let i = 0; i < 3; i += 1) {
        state.rain.drops.push({ x: p.x + (random() - 0.5) * 900, y: p.y - 420, vy: 640 + random() * 160, life: 0.8 });
      }
    }
    for (const drop of state.rain.drops) drop.y += drop.vy * dt;
    state.rain.drops = state.rain.drops.filter((d) => d.y < p.y + 420);

    // --- particles and messages age ---
    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 160 * dt;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const m of state.messages) m.ttl -= dt;
    state.messages = state.messages.filter((m) => m.ttl > 0);

    // --- game over ---
    if (state.health <= 0) {
      state.health = 0;
      state.over = true;
      state.overReason = state.hunger <= 0 ? 'Wren grew too hungry to go on.' : 'The wolves of the Hollow Wood caught Wren.';
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, say };
}

// Every tuning number and colour in one place. The camera shows a 1280x720 logical view of a
// larger world; the renderer scales it to the window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2200, height: 1500 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: dawn, day, dusk, then night. Wolves only hunt after dusk. */
export const DAY_LENGTH = 120;
export const PHASES = { dawn: 12, day: 62, dusk: 16, night: 30 };

export const PLAYER = {
  radius: 16,
  speed: 210,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second; faster at night, when the body burns more to stay warm. */
  hungerDrain: 0.55,
  hungerDrainNight: 0.8,
  /** Health lost per second while starving. */
  starveDrain: 2.2,
  /** Health regained per second while resting beside a lit campfire or inside a hut. */
  restHeal: 2.5,
  gatherRange: 86,
  attackRange: 96,
  attackCooldown: 0.45,
  attackDamage: 34,
  swingTime: 0.22,
};

export const RESOURCE = {
  treeHits: 3,
  rockHits: 3,
  woodPerHit: 1,
  stonePerHit: 1,
  berriesPerBush: 3,
  mushroomsPerPatch: 2,
  bushRegrow: 45,
};

/** What each building costs, and what it gives back. */
export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1', hint: 'keeps wolves back, heals you' },
  hut: { wood: 8, stone: 4, label: 'Hut', key: '2', hint: 'sleep safe, heal fast' },
  torch: { wood: 2, stone: 0, label: 'Torch', key: '3', hint: 'light that follows you' },
};

export const WOLF = {
  radius: 15,
  speed: 150,
  speedNight: 175,
  maxHealth: 60,
  biteDamage: 9,
  biteCooldown: 1.1,
  /** Wolves will not step inside a lit campfire's glow. */
  fireKeepOut: 150,
  spawnDistance: 520,
  maxWolves: 4,
};

export const EAT = { berryHunger: 22, berryHealth: 4, mushroomHunger: 12 };

export const SCORE = { perGather: 2, perCraft: 15, perWolf: 25, perDay: 50 };

export const PALETTE = {
  grass: '#5d8a4a',
  grassDark: '#4c7440',
  grassLight: '#6f9c57',
  dirt: '#8a6b48',
  water: '#4f8fa8',
  waterDeep: '#3a728c',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f6b34',
  treeLeafLight: '#4a8a3f',
  treeLeafAutumn: '#c98a3d',
  rock: '#8d8d94',
  rockDark: '#6e6e76',
  berry: '#c94f6d',
  mushroom: '#e8e0d0',
  playerCloak: '#3f6fb5',
  playerHood: '#2c4f86',
  playerSkin: '#f2c9a0',
  wolf: '#7a7d88',
  wolfDark: '#565863',
  fire: '#ff9a3c',
  fireCore: '#ffd23c',
  hutWood: '#8a5a33',
  hutRoof: '#5d7a45',
  panel: 'rgba(20, 28, 20, 0.82)',
  panelEdge: '#d8c98a',
  text: '#f4efe2',
  muted: '#c9c2a8',
  danger: '#ff6b5e',
  gold: '#ffd23c',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'wildroot.best-days';

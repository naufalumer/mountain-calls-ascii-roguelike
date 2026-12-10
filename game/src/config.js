// Every tuning number, name and colour in one place. The map is a fixed ASCII grid;
// the renderer scales it to the window, so no rule below depends on the screen size.
//
// The mountain is nine regions in a 3x3 grid. Region numbers run left to right, top to
// bottom: 1 2 3 / 4 5 6 / 7 8 9. The adventurer starts in region 1 and must reach the
// quest's target region, then walk back home while the pass behind them has changed.

export const COLS = 76;
export const ROWS = 34;

/** Cells across and down inside one region (regions are separated by 1-cell walls). */
export const REGION = { cols: 24, rows: 10 };

/** Region number (1-9) of the cell's column/row, or 0 for a wall between regions. */
export function regionAt(cx, cy) {
  if (cx <= 0 || cy <= 0 || cx >= COLS - 1 || cy >= ROWS - 1) return 0;
  const lx = cx % (REGION.cols + 1);
  const ly = cy % (REGION.rows + 1);
  if (lx === 0 || ly === 0) return 0;
  const rx = Math.floor(cx / (REGION.cols + 1));
  const ry = Math.floor(cy / (REGION.rows + 1));
  if (rx > 2 || ry > 2) return 0;
  return ry * 3 + rx + 1;
}

export const REGIONS = [
  null,
  { name: 'Pinewood Trail', short: 'Pinewood', theme: 'forest' },
  { name: 'Misty Hollow', short: 'Misty Hollow', theme: 'mist' },
  { name: 'Frozen Falls', short: 'Frozen Falls', theme: 'ice' },
  { name: 'Ember Caves', short: 'Ember Caves', theme: 'dark' },
  { name: 'Howling Ridge', short: 'Howling Ridge', theme: 'ridge' },
  { name: 'Old Quarry', short: 'Old Quarry', theme: 'quarry' },
  { name: 'Sunken Chapel', short: 'Sunken Chapel', theme: 'dark' },
  { name: 'The Thaw', short: 'The Thaw', theme: 'water' },
  { name: 'Summit Shrine', short: 'Summit Shrine', theme: 'summit' },
];

/** The three quests. A seed picks exactly one; the clue names its region and its gear. */
export const QUESTS = {
  relic: {
    id: 'relic',
    verb: 'Recover the relic',
    target: 'the Sunken Bell',
    region: 7,
    gear: 'torch',
    gearName: 'a torch',
    objective: 'Carry the Sunken Bell out of the Sunken Chapel and back to the Pinewood Trail.',
    clue: 'The bell sleeps beneath the chapel floor. The dark below bites — carry a torch.',
  },
  curse: {
    id: 'curse',
    verb: 'Break the curse',
    target: 'the Hollow Idol',
    region: 5,
    gear: 'ward',
    gearName: 'a ward charm',
    objective: 'Shatter the Hollow Idol on Howling Ridge and return to the Pinewood Trail.',
    clue: 'The idol hums on Howling Ridge. Its curse drains the unwary — carry a ward charm.',
  },
  beast: {
    id: 'beast',
    verb: 'Drive out the beast',
    target: 'the Mountain Beast',
    region: 9,
    gear: 'picks',
    gearName: 'ice picks',
    objective: 'Drive the Mountain Beast from the Summit Shrine and return to the Pinewood Trail.',
    clue: 'The beast dens at the Summit Shrine. The frozen falls bar the way — carry ice picks.',
  },
};

/** Gear: what it is, where it is found, and what danger it opens the way past. */
export const GEAR = {
  torch: { name: 'Torch', glyph: 'i', blurb: 'lights the dark; the caves stop biting' },
  picks: { name: 'Ice picks', glyph: 'Y', blurb: 'grip the frozen falls; the ice stops sliding you' },
  rope: { name: 'Rope', glyph: 'o', blurb: 'descends the quarry chasm' },
  ward: { name: 'Ward charm', glyph: 'o', blurb: 'turns the idol’s curse aside' },
  rations: { name: 'Rations', glyph: '%', blurb: 'eat to mend 6 HP' },
  smoke: { name: 'Smoke bomb', glyph: '*', blurb: 'throw to scatter adjacent beasts' },
};

/** Where each quest's gear waits: the region that holds it, and a second cache of supplies. */
export const GEAR_PLACEMENT = {
  torch: 4,
  picks: 3,
  ward: 6,
  rope: 6,
};

export const PLAYER = { hp: 20, attack: 3, glyph: '@' };

/** Enemy kinds: glyph, hit points, damage, and how often they step (1 = every turn). */
export const FOES = {
  wolf: { name: 'grey wolf', glyph: 'w', hp: 5, dmg: 2, step: 1 },
  crow: { name: 'ash crow', glyph: 'c', hp: 3, dmg: 1, step: 1 },
  wraith: { name: 'rock wraith', glyph: 'W', hp: 8, dmg: 3, step: 2 },
  beast: { name: 'Mountain Beast', glyph: 'B', hp: 12, dmg: 3, step: 1 },
};

/** Terrain modifiers for a fight on that tile: attack bonus for the adventurer. */
export const TERRAIN_BONUS = { high: 1, water: -1, flat: 0 };

export const PALETTE = {
  backdrop: '#0d0f14',
  panel: '#161a23',
  panelEdge: '#2c3342',
  text: '#e8e4d8',
  muted: '#8b93a3',
  dim: '#5a6272',
  gold: '#f2c94c',
  green: '#7dc98a',
  red: '#e5534b',
  blue: '#6fb3e8',
  violet: '#b48ce8',
  orange: '#e8965a',
  ice: '#9fd8e8',
  tree: '#5d8a5a',
  rock: '#8a8378',
  water: '#4a7d9e',
  dark: '#3a3f4d',
  high: '#c9b458',
};

/** Monospace stack for the ASCII grid; the canvas measures one cell from this font. */
export const FONT = '"IBM Plex Mono", "JetBrains Mono", Menlo, Consolas, monospace';

/** Where the best (fewest-turns) victory is kept between visits (this browser only). */
export const BEST_KEY = 'mountain-calls.best-turns';

/** The seed the screenshots stage from, so every capture repeats exactly. */
export const SHOT_SEED = 7;

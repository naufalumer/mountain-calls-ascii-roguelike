// The game's rules and state, with no drawing and no browser in it: the seeded mountain
// of nine regions, the quest and its true clue, gear that gates danger, turn-based
// encounters, and the pass that changes behind you once the quest is done. action()
// advances one keyboard turn and returns what happened as bit flags.
import { COLS, FOES, GEAR_PLACEMENT, PLAYER, QUESTS, REGIONS, REGION, regionAt, ROWS } from './config.js';
import { createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_PICKUP = 4;
export const EVENT_QUEST = 8;
export const EVENT_PASS = 16;
export const EVENT_OVER = 32;
export const EVENT_WIN = 64;

const BLOCKING = new Set(['#', 'T', '^']);
const HAZARD_DARK = ',';
const HAZARD_ICE = '=';
const CHASM = 'X';

function regionBounds(n) {
  const rx = (n - 1) % 3;
  const ry = Math.floor((n - 1) / 3);
  return {
    x0: 1 + rx * (REGION.cols + 1),
    y0: 1 + ry * (REGION.rows + 1),
    x1: rx * (REGION.cols + 1) + REGION.cols,
    y1: ry * (REGION.rows + 1) + REGION.rows,
  };
}

export function createWorld(seedNumber) {
  // The rng is re-made from the seed on every reset, so one seed is always the
  // same mountain — the title screen and the game you start play the same pass.
  let random = createRandom(seedNumber);
  const questId = ['relic', 'curse', 'beast'][seedNumber % 3];
  const quest = QUESTS[questId];
  const state = {
    seed: seedNumber,
    quest,
    grid: [],
    player: { x: 4, y: 5, hp: PLAYER.hp, maxHp: PLAYER.hp },
    foes: [],
    items: [],
    gear: { torch: false, picks: false, rope: false, ward: false, rations: 0, smoke: 0 },
    turns: 0,
    kills: 0,
    visited: new Set([1]),
    questDone: false,
    passChanged: false,
    over: false,
    won: false,
    cause: '',
    log: [],
    home: { x: 3, y: 5 },
    target: { x: 0, y: 0 },
    cairn: { x: 7, y: 5 },
    trail: { x: 0, y: 0 },
    entryDoor: null,
    lastDoor: null,
    banner: null,
  };

  function log(message) {
    state.log.push(message);
    if (state.log.length > 6) state.log.shift();
  }

  function tile(x, y) {
    return state.grid[y][x];
  }

  function setTile(x, y, ch) {
    state.grid[y][x] = ch;
  }

  function freeFloor(region, tries = 200) {
    const b = regionBounds(region);
    for (let i = 0; i < tries; i += 1) {
      const x = b.x0 + Math.floor(random() * (b.x1 - b.x0 + 1));
      const y = b.y0 + Math.floor(random() * (b.y1 - b.y0 + 1));
      if (tile(x, y) === '.' && !(x === state.player.x && y === state.player.y)) return { x, y };
    }
    return null;
  }

  function scatter(region, ch, count, avoidSpawn) {
    const b = regionBounds(region);
    let placed = 0;
    for (let i = 0; i < count * 4 && placed < count; i += 1) {
      const x = b.x0 + Math.floor(random() * (b.x1 - b.x0 + 1));
      const y = b.y0 + Math.floor(random() * (b.y1 - b.y0 + 1));
      if (tile(x, y) !== '.') continue;
      if (avoidSpawn && Math.abs(x - state.player.x) + Math.abs(y - state.player.y) < 5) continue;
      setTile(x, y, ch);
      placed += 1;
    }
  }

  function generate() {
    // Bare mountain: floor, an outer wall, and the walls between the nine regions.
    state.grid = Array.from({ length: ROWS }, () => Array(COLS).fill('.'));
    for (let x = 0; x < COLS; x += 1) {
      setTile(x, 0, '#');
      setTile(x, ROWS - 1, '#');
    }
    for (let y = 0; y < ROWS; y += 1) {
      setTile(0, y, '#');
      setTile(COLS - 1, y, '#');
    }
    for (const wx of [REGION.cols + 1, 2 * (REGION.cols + 1)]) {
      for (let y = 1; y < ROWS - 1; y += 1) setTile(wx, y, '#');
    }
    for (const wy of [REGION.rows + 1, 2 * (REGION.rows + 1)]) {
      for (let x = 1; x < COLS - 1; x += 1) setTile(x, wy, '#');
    }
    // Doors: one gap in every shared wall, so all nine regions connect.
    for (const wx of [REGION.cols + 1, 2 * (REGION.cols + 1)]) {
      for (let r = 0; r < 3; r += 1) {
        const y0 = 1 + r * (REGION.rows + 1);
        setTile(wx, y0 + Math.floor(random() * REGION.rows), '.');
      }
    }
    for (const wy of [REGION.rows + 1, 2 * (REGION.rows + 1)]) {
      for (let c = 0; c < 3; c += 1) {
        const x0 = 1 + c * (REGION.cols + 1);
        setTile(x0 + Math.floor(random() * REGION.cols), wy, '.');
      }
    }
    // Terrain by region theme.
    scatter(1, 'T', 14, true);
    scatter(1, '▲', 2, true);
    scatter(2, 'T', 6, false);
    scatter(2, '~', 5, false);
    scatter(3, '=', 16, false);
    scatter(3, '^', 6, false);
    scatter(4, ',', 18, false);
    scatter(4, '^', 5, false);
    scatter(5, '▲', 5, false);
    scatter(5, '^', 8, false);
    scatter(6, '^', 7, false);
    scatter(7, ',', 18, false);
    scatter(7, 'T', 3, false);
    scatter(8, '~', 8, false);
    scatter(8, 'T', 4, false);
    scatter(9, '▲', 5, false);
    scatter(9, '^', 8, false);
    // The quarry chasm: a band with a way around it, crossable outright with rope.
    const qb = regionBounds(6);
    const chasmX = qb.x0 + 12;
    for (let y = qb.y0 + 1; y < qb.y1; y += 1) setTile(chasmX, y, CHASM);
    // Home marker and the cairn that carries the true clue, both in region 1.
    setTile(state.home.x, state.home.y, '>');
    setTile(state.cairn.x, state.cairn.y, 'C');
    // The quest's target.
    if (questId === 'relic') {
      const spot = freeFloor(7);
      state.target = spot;
      setTile(spot.x, spot.y, '♦');
    } else if (questId === 'curse') {
      const b = regionBounds(5);
      state.target = { x: b.x0 + 12, y: b.y0 + 5 };
      setTile(state.target.x, state.target.y, '◉');
    } else {
      const b = regionBounds(9);
      state.target = { x: b.x0 + 12, y: b.y0 + 5 };
    }
    // The hidden goat trail: an interior wall cell on the quest region's border,
    // opened when the quest is done. Never the outer border (a dead end).
    const tb = regionBounds(quest.region);
    const trailChoices = [];
    for (let x = tb.x0; x <= tb.x1; x += 1) {
      if (tb.y0 - 1 > 0 && tile(x, tb.y0 - 1) === '#') trailChoices.push({ x, y: tb.y0 - 1 });
    }
    for (let y = tb.y0; y <= tb.y1; y += 1) {
      if (tb.x1 + 1 < COLS - 1 && tile(tb.x1 + 1, y) === '#') trailChoices.push({ x: tb.x1 + 1, y });
    }
    state.trail = trailChoices[Math.floor(random() * trailChoices.length)];
    // Gear: the quest's gear on the way, rope in the quarry, and supplies to find.
    placeGear(quest.gear, GEAR_PLACEMENT[quest.gear]);
    placeGear('rope', GEAR_PLACEMENT.rope);
    placeGear('rations', 2);
    placeGear('rations', 8);
    placeGear('smoke', 2);
    placeGear('smoke', 8);
    // Foes.
    placeFoe('wolf', 1);
    placeFoe('wolf', 2);
    placeFoe('wolf', 2);
    placeFoe('wolf', 5);
    placeFoe('wolf', 5);
    placeFoe('crow', 2);
    placeFoe('crow', 8);
    placeFoe('crow', 8);
    placeFoe('wraith', 4);
    placeFoe('wraith', 6);
    placeFoe('wraith', 7);
    if (questId === 'beast') {
      state.foes.push({ kind: 'beast', x: state.target.x, y: state.target.y, hp: FOES.beast.hp, cool: 0 });
    } else {
      placeFoe('wraith', 9);
    }
    log(`Seed ${seedNumber}. ${quest.verb}: ${quest.target}.`);
    log(`Clue — ${quest.clue}`);
  }

  function placeGear(kind, region) {
    const spot = freeFloor(region);
    if (!spot) return;
    state.items.push({ kind, x: spot.x, y: spot.y });
  }

  function placeFoe(kind, region) {
    const spot = freeFloor(region);
    if (!spot) return;
    state.foes.push({ kind, x: spot.x, y: spot.y, hp: FOES[kind].hp, cool: 0 });
  }

  function foeAt(x, y) {
    return state.foes.find((f) => f.hp > 0 && f.x === x && f.y === y) ?? null;
  }

  function itemAt(x, y) {
    return state.items.find((it) => it.x === x && it.y === y) ?? null;
  }

  function walkable(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
    const ch = tile(x, y);
    if (BLOCKING.has(ch)) return false;
    if (ch === CHASM && !state.gear.rope) return false;
    return true;
  }

  function inCurseAura(x, y) {
    if (questId !== 'curse' || state.questDone) return false;
    return Math.max(Math.abs(x - state.target.x), Math.abs(y - state.target.y)) <= 2;
  }

  function hazardCost(x, y) {
    const ch = tile(x, y);
    if (ch === HAZARD_DARK && !state.gear.torch) return { dmg: 1, why: 'the dark bites' };
    if (ch === HAZARD_ICE && !state.gear.picks) return { dmg: 1, why: 'you slip on the ice' };
    return null;
  }

  function terrainBonus(x, y) {
    const ch = tile(x, y);
    if (ch === '▲') return 1;
    if (ch === '~') return -1;
    return 0;
  }

  function hurt(dmg, why) {
    state.player.hp -= dmg;
    log(`- ${dmg} HP: ${why}.`);
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      state.over = true;
      state.won = false;
      state.cause = why;
      log(`You fall. The mountain keeps you.`);
      return EVENT_OVER;
    }
    return EVENT_HIT;
  }

  /** A door of the quest region, for the pass change when no entry door was recorded. */
  function questRegionDoor() {
    const b = regionBounds(quest.region);
    for (let x = b.x0; x <= b.x1; x += 1) {
      if (b.y0 - 1 > 0 && tile(x, b.y0 - 1) === '.') return { x, y: b.y0 - 1 };
    }
    for (let y = b.y0; y <= b.y1; y += 1) {
      if (b.x1 + 1 < COLS - 1 && tile(b.x1 + 1, y) === '.') return { x: b.x1 + 1, y };
    }
    return null;
  }

  function completeQuest() {
    state.questDone = true;
    // The pass changes behind you: the door you came through falls shut in rockfall,
    // and a goat trail opens on another wall of this region.
    const door = state.entryDoor ?? questRegionDoor();
    if (door) setTile(door.x, door.y, '#');
    setTile(state.trail.x, state.trail.y, '.');
    state.passChanged = true;
    log('The mountain answers — the pass has changed behind you!');
    log('Rockfall seals the way you came. A goat trail has opened elsewhere.');
    return EVENT_QUEST | EVENT_PASS;
  }

  function attackFoe(foe) {
    const bonus = terrainBonus(state.player.x, state.player.y);
    const dmg = Math.max(1, PLAYER.attack + bonus);
    foe.hp -= dmg;
    let events = 0;
    if (foe.hp <= 0) {
      state.kills += 1;
      log(`You slay the ${FOES[foe.kind].name} (${dmg}).`);
      events |= EVENT_KILL;
      if (foe.kind === 'beast') {
        log('The Mountain Beast is driven out!');
        events |= completeQuest();
      }
    } else {
      log(`You hit the ${FOES[foe.kind].name} for ${dmg} (${foe.hp} left).`);
    }
    return events;
  }

  function enemyTurns() {
    let events = EVENT_NONE;
    for (const foe of state.foes) {
      if (foe.hp <= 0 || state.over) continue;
      if (foe.cool > 0) {
        foe.cool -= 1;
        continue;
      }
      if (FOES[foe.kind].step === 2 && state.turns % 2 === 1) continue;
      const dx = state.player.x - foe.x;
      const dy = state.player.y - foe.y;
      const dist = Math.abs(dx) + Math.abs(dy);
      if (dist === 1) {
        events |= hurt(FOES[foe.kind].dmg, `the ${FOES[foe.kind].name} strikes you`);
        continue;
      }
      if (dist > 7) {
        // Wander: a short random step on open ground.
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const [mx, my] = dirs[Math.floor(random() * dirs.length)];
        if (walkable(foe.x + mx, foe.y + my) && !foeAt(foe.x + mx, foe.y + my)) {
          foe.x += mx;
          foe.y += my;
        }
        continue;
      }
      // Close in: the step that gets nearest, never onto the player or another foe.
      const options = [];
      for (const [mx, my] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = foe.x + mx;
        const ny = foe.y + my;
        if (!walkable(nx, ny) || foeAt(nx, ny)) continue;
        if (nx === state.player.x && ny === state.player.y) continue;
        options.push({ nx, ny, d: Math.abs(state.player.x - nx) + Math.abs(state.player.y - ny) });
      }
      options.sort((a, b) => a.d - b.d);
      if (options.length > 0 && options[0].d < dist) {
        foe.x = options[0].nx;
        foe.y = options[0].ny;
      }
    }
    return events;
  }

  function endTurn(events) {
    // Standing in the curse's aura without a ward drains you every turn.
    if (inCurseAura(state.player.x, state.player.y) && !state.gear.ward) {
      events |= hurt(1, 'the curse drains you');
    }
    // The choice banner: an adjacent foe means a real decision, shown on screen.
    const adjacent = state.foes.some((f) => f.hp > 0 && Math.abs(f.x - state.player.x) + Math.abs(f.y - state.player.y) === 1);
    if (!adjacent) {
      state.banner = null;
    } else {
      const options = ['bump to fight'];
      if (state.gear.smoke > 0) options.push('U smoke bomb to scatter it');
      if (terrainBonus(state.player.x, state.player.y) > 0) options.push('high ground: +1 attack');
      options.push('. hold your ground');
      state.banner = `A foe bars the pass — ${options.join(', ')}`;
    }
    return events;
  }

  function move(dx, dy) {
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    const foe = foeAt(nx, ny);
    if (foe) {
      state.turns += 1;
      let events = attackFoe(foe);
      events |= enemyTurns();
      return endTurn(events);
    }
    if (!walkable(nx, ny)) return EVENT_NONE;
    const fromRegion = regionAt(state.player.x, state.player.y);
    const targetRegion = regionAt(nx, ny);
    if (targetRegion === 0 && tile(nx, ny) === '.') state.lastDoor = { x: nx, y: ny };
    state.player.x = nx;
    state.player.y = ny;
    state.turns += 1;
    const region = targetRegion;
    if (region !== 0) {
      if (region === quest.region && fromRegion !== quest.region && state.lastDoor) {
        state.entryDoor = state.lastDoor;
      }
      if (!state.visited.has(region)) {
        state.visited.add(region);
        log(`Region ${region} of 9 — ${REGIONS[region].name}.`);
      }
    }
    let events = EVENT_NONE;
    const hazard = hazardCost(nx, ny);
    if (hazard) events |= hurt(hazard.dmg, hazard.why);
    const item = itemAt(nx, ny);
    if (item) {
      state.items = state.items.filter((it) => it !== item);
      if (item.kind === 'rations') {
        state.gear.rations += 1;
        log('Found rations. Press H to eat and mend 6 HP.');
      } else if (item.kind === 'smoke') {
        state.gear.smoke += 1;
        log('Found a smoke bomb. Press U to scatter adjacent foes.');
      } else {
        state.gear[item.kind] = true;
        log(`Found ${item.kind === 'torch' ? 'a torch' : item.kind === 'picks' ? 'ice picks' : item.kind === 'rope' ? 'a rope' : 'a ward charm'} — ${item.kind === 'torch' ? 'the dark stops biting' : item.kind === 'picks' ? 'the ice stops sliding you' : item.kind === 'rope' ? 'the chasm can be crossed' : 'the curse turns aside'}.`);
      }
      events |= EVENT_PICKUP;
    }
    if (tile(nx, ny) === '♦' && !state.questDone) {
      log('You lift the Sunken Bell. It is cold, and it is yours.');
      setTile(nx, ny, '.');
      events |= completeQuest();
    }
    if (nx === state.home.x && ny === state.home.y && state.questDone && !state.over) {
      state.over = true;
      state.won = true;
      state.cause = 'victory';
      log(
        questId === 'relic'
          ? 'You walk out of the pass, the bell safe in your pack.'
          : questId === 'curse'
            ? 'You walk out of the pass, the curse broken behind you.'
            : 'You walk out of the pass, the beast driven out behind you.',
      );
      return EVENT_WIN | EVENT_OVER;
    }
    if (!state.over) events |= enemyTurns();
    return endTurn(events);
  }

  function interact() {
    state.turns += 1;
    let events = EVENT_NONE;
    if (questId === 'curse' && !state.questDone) {
      const near = Math.max(Math.abs(state.player.x - state.target.x), Math.abs(state.player.y - state.target.y)) <= 1;
      if (near) {
        if (!state.gear.ward) {
          log('The idol’s curse repels your bare hands — you need a ward charm.');
        } else {
          log('You raise the ward charm. The Hollow Idol cracks, and the curse breaks.');
          setTile(state.target.x, state.target.y, '.');
          events |= completeQuest();
        }
      }
    }
    const cairnNear = Math.abs(state.player.x - state.cairn.x) + Math.abs(state.player.y - state.cairn.y) <= 1;
    if (cairnNear) log(`The cairn reads: ${quest.clue}`);
    if (!state.over) events |= enemyTurns();
    return endTurn(events);
  }

  function useRation() {
    if (state.gear.rations <= 0) {
      log('No rations left.');
      return EVENT_NONE;
    }
    if (state.player.hp >= state.player.maxHp) {
      log('Already at full health.');
      return EVENT_NONE;
    }
    state.gear.rations -= 1;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 6);
    log(`You eat. HP ${state.player.hp}/${state.player.maxHp}.`);
    state.turns += 1;
    let events = enemyTurns();
    return endTurn(events);
  }

  function useSmoke() {
    if (state.gear.smoke <= 0) {
      log('No smoke bombs left.');
      return EVENT_NONE;
    }
    const near = state.foes.filter((f) => f.hp > 0 && Math.abs(f.x - state.player.x) + Math.abs(f.y - state.player.y) <= 2);
    if (near.length === 0) {
      log('Nothing close enough to scatter.');
      return EVENT_NONE;
    }
    state.gear.smoke -= 1;
    for (const foe of near) {
      // Scattered: shoved three cells away from you, onto open ground.
      for (let tries = 0; tries < 12; tries += 1) {
        const sx = Math.sign(foe.x - state.player.x) || (random() < 0.5 ? -1 : 1);
        const sy = Math.sign(foe.y - state.player.y) || (random() < 0.5 ? -1 : 1);
        const nx = foe.x + sx * 3;
        const ny = foe.y + sy * 3;
        if (walkable(nx, ny) && !foeAt(nx, ny) && !(nx === state.player.x && ny === state.player.y)) {
          foe.x = nx;
          foe.y = ny;
          break;
        }
      }
      foe.cool = 2;
    }
    log('Smoke! The beasts scatter, coughing, into the dark.');
    state.turns += 1;
    let events = enemyTurns();
    return endTurn(events);
  }

  /**
   * One keyboard turn. `act` is up, down, left, right, wait, interact, ration or smoke.
   * A move into a wall or a useless item use costs no turn; everything else does.
   */
  function action(act) {
    if (state.over) return EVENT_NONE;
    if (act === 'up') return move(0, -1);
    if (act === 'down') return move(0, 1);
    if (act === 'left') return move(-1, 0);
    if (act === 'right') return move(1, 0);
    if (act === 'wait') {
      state.turns += 1;
      const events = enemyTurns();
      return endTurn(events);
    }
    if (act === 'interact') return interact();
    if (act === 'ration') return useRation();
    if (act === 'smoke') return useSmoke();
    return EVENT_NONE;
  }

  function reset() {
    random = createRandom(seedNumber);
    state.player = { x: 4, y: 5, hp: PLAYER.hp, maxHp: PLAYER.hp };
    state.foes = [];
    state.items = [];
    state.gear = { torch: false, picks: false, rope: false, ward: false, rations: 0, smoke: 0 };
    state.turns = 0;
    state.kills = 0;
    state.visited = new Set([1]);
    state.questDone = false;
    state.passChanged = false;
    state.over = false;
    state.won = false;
    state.cause = '';
    state.log = [];
    state.entryDoor = null;
    state.lastDoor = null;
    state.banner = null;
    generate();
  }

  generate();
  return { state, reset, action, walkable, regionAt };
}

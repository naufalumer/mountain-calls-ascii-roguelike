// The autopilot: plays the real game by its own rules, one keyboard turn at a time.
// Screenshots stage from it, and so does the win-rate test (node test/pilot-test.mjs):
// if the pilot can finish a seed, a human can too. It never touches the world's
// internals beyond what a player can see: tiles, foes, items, gear and hit points.
import { COLS, FOES, ROWS } from './config.js';
import { regionAt } from './config.js';

const DIRS = [
  { act: 'up', dx: 0, dy: -1 },
  { act: 'down', dx: 0, dy: 1 },
  { act: 'left', dx: -1, dy: 0 },
  { act: 'right', dx: 1, dy: 0 },
];

/** Can the player stand on this tile right now (gear as it is)? */
function standable(world, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
  const ch = world.state.grid[y][x];
  if (ch === '#' || ch === 'T' || ch === '^') return false;
  if (ch === 'X' && !world.state.gear.rope) return false;
  if (world.state.foes.some((f) => f.hp > 0 && f.x === x && f.y === y)) return false;
  return true;
}

/** Step cost: open ground is cheap, hazards the pilot has no gear for are dear. */
function stepCost(world, x, y) {
  const ch = world.state.grid[y][x];
  if (ch === ',' && !world.state.gear.torch) return 5;
  if (ch === '=' && !world.state.gear.picks) return 5;
  if (world.state.quest.id === 'curse' && !world.state.gear.ward) {
    const t = world.state.target;
    if (Math.max(Math.abs(x - t.x), Math.abs(y - t.y)) <= 2) return 5;
  }
  return 1;
}

/**
 * Cheapest first step from the player toward any of `goals` (tiles the player may
 * stand on, or stand beside when `adjacent` is set). Returns the action, or null.
 */
function firstStep(world, goals, adjacent = false) {
  const start = world.state.player;
  const dist = new Map();
  const prev = new Map();
  const key = (x, y) => `${x},${y}`;
  const open = [{ x: start.x, y: start.y, cost: 0 }];
  dist.set(key(start.x, start.y), 0);
  const goalKeys = new Set(goals.map((g) => key(g.x, g.y)));
  let found = null;
  while (open.length > 0) {
    open.sort((a, b) => a.cost - b.cost);
    const cur = open.shift();
    if (cur.cost !== dist.get(key(cur.x, cur.y))) continue;
    const isGoal = adjacent
      ? goals.some((g) => Math.abs(g.x - cur.x) + Math.abs(g.y - cur.y) === 1)
      : goalKeys.has(key(cur.x, cur.y));
    if (isGoal && !(cur.x === start.x && cur.y === start.y)) {
      found = cur;
      break;
    }
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (!standable(world, nx, ny)) continue;
      const nc = cur.cost + stepCost(world, nx, ny);
      if (nc < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nc);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        open.push({ x: nx, y: ny, cost: nc });
      }
    }
  }
  if (!found) return null;
  // Walk the chain back to the step after the player.
  let cur = key(found.x, found.y);
  let step = cur;
  while (prev.get(cur) && prev.get(cur) !== key(start.x, start.y)) {
    step = cur;
    cur = prev.get(cur);
  }
  if (prev.get(cur) === key(start.x, start.y)) step = cur;
  const [sx, sy] = step.split(',').map(Number);
  return DIRS.find((d) => start.x + d.dx === sx && start.y + d.dy === sy)?.act ?? null;
}

function adjacentFoe(world) {
  const p = world.state.player;
  const near = world.state.foes.filter(
    (f) => f.hp > 0 && Math.abs(f.x - p.x) + Math.abs(f.y - p.y) === 1,
  );
  near.sort((a, b) => a.hp - b.hp);
  return near[0] ?? null;
}

/** One keyboard turn: the pilot's next move, given the world as a player sees it. */
export function autoAction(world) {
  const s = world.state;
  if (s.over) return null;
  const p = s.player;
  // Hurt and holding rations: eat first — but only when a hit could end the run,
  // so rations are not wasted at the first scratch.
  if (p.hp <= 5 && s.gear.rations > 0) return 'ration';
  // A foe in reach: fight the weakest — unless hurt and outnumbered, then scatter.
  const foe = adjacentFoe(world);
  if (foe) {
    const count = s.foes.filter((f) => f.hp > 0 && Math.abs(f.x - p.x) + Math.abs(f.y - p.y) === 1).length;
    if (count >= 2 && p.hp < 12 && s.gear.smoke > 0) return 'smoke';
    if (p.hp <= 5 && s.gear.smoke > 0 && foe.kind !== 'beast') return 'smoke';
    // High ground is worth a step: +1 attack beats standing in the open.
    if (world.state.grid[p.y][p.x] !== '▲') {
      const hg = DIRS.find((d) => {
        const nx = p.x + d.dx;
        const ny = p.y + d.dy;
        return standable(world, nx, ny) && world.state.grid[ny][nx] === '▲';
      });
      if (hg) return hg.act;
    }
    const dir = DIRS.find((d) => p.x + d.dx === foe.x && p.y + d.dy === foe.y);
    if (dir) return dir.act;
  }
  // The curse is shattered up close, with the ward charm in hand.
  if (s.quest.id === 'curse' && !s.questDone) {
    const t = s.target;
    if (Math.max(Math.abs(p.x - t.x), Math.abs(p.y - t.y)) <= 1 && s.gear.ward) return 'interact';
  }
  // The goal, in order: the gear the quest needs, supplies for the road,
  // the quest's target, the way home.
  let goals;
  let adjacent = false;
  const needGear = !s.questDone && !s.gear[s.quest.gear];
  if (needGear) {
    goals = s.items.filter((it) => it.kind === s.quest.gear).map((it) => ({ x: it.x, y: it.y }));
    if (goals.length === 0) goals = null;
  }
  if (!goals && !s.questDone) {
    // Stock up first: a careful climber grabs rations and a smoke bomb on the way.
    const rations = s.items.filter((it) => it.kind === 'rations');
    if (s.gear.rations < 2 && rations.length > 0) {
      goals = rations.map((it) => ({ x: it.x, y: it.y }));
    } else {
      const smokes = s.items.filter((it) => it.kind === 'smoke');
      if (s.gear.smoke < 1 && smokes.length > 0) goals = smokes.map((it) => ({ x: it.x, y: it.y }));
    }
  }
  if (!goals && !s.questDone) {
    if (s.quest.id === 'beast') {
      const beast = s.foes.find((f) => f.kind === 'beast' && f.hp > 0);
      goals = beast ? [{ x: beast.x, y: beast.y }] : null;
      adjacent = true;
    } else if (s.quest.id === 'curse') {
      goals = [{ x: s.target.x, y: s.target.y }];
      adjacent = true;
    } else {
      goals = [{ x: s.target.x, y: s.target.y }];
    }
  }
  if (!goals && s.questDone) {
    goals = [{ x: s.home.x, y: s.home.y }];
  }
  if (!goals) return 'wait';
  const step = firstStep(world, goals, adjacent);
  if (!step) {
    // No road the pilot can see: wait a turn and let the foes move.
    return 'wait';
  }
  return step;
}

/** Play the world to its end (or a turn cap) and report how it went. */
export function playOut(world, maxTurns = 1200) {
  let actions = 0;
  while (!world.state.over && actions < maxTurns) {
    const act = autoAction(world);
    if (!act) break;
    world.action(act);
    actions += 1;
  }
  const s = world.state;
  return {
    won: s.won,
    over: s.over,
    turns: s.turns,
    kills: s.kills,
    hp: s.player.hp,
    regions: s.visited.size,
    questDone: s.questDone,
    cause: s.cause,
    actions,
  };
}

export { regionAt, FOES };

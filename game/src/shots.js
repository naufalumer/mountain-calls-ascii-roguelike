// The screenshot scenes behind ?shot=start|encounter|return|end. Each one plays the real
// rules forward from a fresh world of the shot seed, steered by the autopilot, so the
// frame is what a real game looks like and the same seed always gives the same frame.
import { autoAction, playOut } from './pilot.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_TURNS = 0;
const RETURN_TURNS = 20;
const CAP_TURNS = 1200;

/** Run the pilot until `stop` says so, or the turn cap. Returns the turns played. */
function drive(world, stop) {
  let turns = 0;
  while (!world.state.over && turns < CAP_TURNS) {
    if (stop(world)) break;
    const act = autoAction(world);
    if (!act) break;
    world.action(act);
    turns += 1;
  }
  return turns;
}

function adjacentFoe(world) {
  const p = world.state.player;
  return world.state.foes.some(
    (f) => f.hp > 0 && Math.abs(f.x - p.x) + Math.abs(f.y - p.y) === 1,
  );
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title over a fresh mountain, a few turns in.
 * encounter: mid-play, a live foe adjacent, the choice banner up.
 * return: the quest done, the pass changed, a few steps toward home.
 * end: the run's end — the victory screen with its outcome and stats.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'encounter') {
    drive(world, (w) => adjacentFoe(w));
    return { screen: SCREEN_PLAY };
  }
  if (name === 'return') {
    drive(world, (w) => w.state.questDone && w.state.passChanged);
    let extra = 0;
    while (!world.state.over && extra < RETURN_TURNS) {
      const act = autoAction(world);
      if (!act) break;
      world.action(act);
      extra += 1;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    playOut(world);
    return { screen: SCREEN_OVER };
  }
  drive(world, (w) => w.state.turns >= START_TURNS);
  return { screen: SCREEN_TITLE };
}

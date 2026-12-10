// Boot and the one loop: the game is turn-based, so a keypress is a turn — the loop
// reads the queued move or action, advances the world one turn, and paints what is
// there. The game moves between four screens: title, play, paused and run over.
//
// ?seed=N fixes the mountain. ?shot=start|encounter|return|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY } from './config.js';
import { hashSeed } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_INTERACT, ACTION_PAUSE, ACTION_RATION, ACTION_RESTART, ACTION_SMOKE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedText = params.get('seed') ?? '';
// A plain number is the seed itself, so ?seed=7 is the seed the tests play;
// any other text is hashed, so a named seed still gives a steady mountain.
const seed = seedText === '' ? Math.floor(Math.random() * 4294967296) : /^\d+$/.test(seedText) ? Number.parseInt(seedText, 10) : hashSeed(seedText);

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
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, readBest());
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

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce(`Playing. Seed ${world.state.seed}. ${world.state.quest.verb}: ${world.state.quest.target}.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.won && (best === 0 || world.state.turns < best)) {
      best = world.state.turns;
      saveBest(best);
    }
    announce(
      world.state.won
        ? `Victory in ${world.state.turns} turns.`
        : `The mountain keeps you. ${world.state.cause}.`,
    );
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) {
      world.reset();
      screen = SCREEN_TITLE;
      announce('A new mountain. Press Space to begin.');
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY || world.state.over) return;
    if (actions & ACTION_INTERACT) world.action('interact');
    else if (actions & ACTION_RATION) world.action('ration');
    else if (actions & ACTION_SMOKE) world.action('smoke');
    if (world.state.over) endGame();
  }

  function handleMove() {
    if (screen !== SCREEN_PLAY || world.state.over) return;
    const move = input.takeMove();
    if (move) {
      world.action(move);
      if (world.state.over) endGame();
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    handleActions();
    handleMove();
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('When the Mountain Calls. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

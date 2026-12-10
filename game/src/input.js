// Keyboard and pointer input for a turn-based game. Movement keys act at once (one
// keypress is one turn); one-shot presses (start, pause, restart, use, interact) are
// queued as bit flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_INTERACT = 8;
export const ACTION_RATION = 16;
export const ACTION_SMOKE = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const INTERACT = new Set(['KeyE']);
const RATION = new Set(['KeyH']);
const SMOKE = new Set(['KeyU']);
const WAIT = new Set(['Period']);

export function createInput(target) {
  let actions = 0;
  let queuedMove = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) queuedMove = 'up';
    else if (DOWN.has(event.code)) queuedMove = 'down';
    else if (LEFT.has(event.code)) queuedMove = 'left';
    else if (RIGHT.has(event.code)) queuedMove = 'right';
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (INTERACT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_INTERACT;
    } else if (RATION.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RATION;
    } else if (SMOKE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SMOKE;
    } else if (WAIT.has(event.code)) {
      if (!event.repeat) queuedMove = 'wait';
    } else return;
    event.preventDefault();
  });
  window.addEventListener('blur', () => {
    queuedMove = null;
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The next queued move (up, down, left, right or wait), or null. */
    takeMove() {
      const move = queuedMove;
      queuedMove = null;
      return move;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

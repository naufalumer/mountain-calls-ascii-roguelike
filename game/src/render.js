// The renderer: paints the ASCII grid and the side panel on a canvas. It knows nothing
// about the rules — it reads the world's state and draws what is there, plus the title,
// pause and run-end screens over it. The playfield is a fixed 1280x720 logical area;
// the canvas scales it to the window.
import { BEST_KEY, COLS, FOES, FONT, GEAR, PALETTE, QUESTS, REGIONS, regionAt, ROWS } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_OVER = 2;
export const SCREEN_PAUSED = 3;

const W = 1280;
const H = 720;
const MAP_X = 16;
const MAP_Y = 48;
const CELL_W = 10;
const CELL_H = 18;
const PANEL_X = 800;
const PANEL_W = 464;

const TILE_COLORS = {
  '#': '#6a7284',
  '.': '#5d6474',
  T: PALETTE.tree,
  '^': PALETTE.rock,
  '~': PALETTE.water,
  '=': PALETTE.ice,
  ',': '#33363f',
  '▲': PALETTE.high,
  X: '#7a3a3a',
  '>': PALETTE.gold,
  C: '#c9c2ae',
  '♦': PALETTE.gold,
  '◉': PALETTE.violet,
};

const FOE_COLORS = { wolf: PALETTE.orange, crow: '#9aa0ab', wraith: PALETTE.violet, beast: PALETTE.red };
const ITEM_COLORS = { torch: PALETTE.orange, picks: PALETTE.ice, rope: '#c9a86a', ward: PALETTE.violet, rations: PALETTE.green, smoke: '#9aa0ab' };
const ITEM_GLYPHS = { torch: 'i', picks: 'Y', rope: 'o', ward: 'o', rations: '%', smoke: '*' };

function wrap(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawMap(state) {
    ctx.font = `15px ${FONT}`;
    ctx.textBaseline = 'top';
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const ch = state.grid[y][x];
        const px = MAP_X + x * CELL_W;
        const py = MAP_Y + y * CELL_H;
        // A faint region number in each region's corner, so the map reads at a glance.
        if (x > 0 && y > 0 && regionAt(x, y) !== 0 && regionAt(x - 1, y) === 0 && regionAt(x, y - 1) === 0) {
          ctx.fillStyle = '#2c3342';
          ctx.fillText(String(regionAt(x, y)), px, py);
          continue;
        }
        ctx.fillStyle = TILE_COLORS[ch] ?? PALETTE.text;
        ctx.fillText(ch, px, py);
      }
    }
    for (const item of state.items) {
      ctx.fillStyle = ITEM_COLORS[item.kind];
      ctx.fillText(ITEM_GLYPHS[item.kind], MAP_X + item.x * CELL_W, MAP_Y + item.y * CELL_H);
    }
    for (const foe of state.foes) {
      if (foe.hp <= 0) continue;
      ctx.fillStyle = FOE_COLORS[foe.kind];
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(FOES[foe.kind].glyph, MAP_X + foe.x * CELL_W, MAP_Y + foe.y * CELL_H);
      ctx.font = `15px ${FONT}`;
    }
    const p = state.player;
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText('@', MAP_X + p.x * CELL_W, MAP_Y + p.y * CELL_H - 1);
    ctx.font = `15px ${FONT}`;
  }

  function drawPanel(state, best) {
    let y = MAP_Y + 4;
    ctx.textBaseline = 'top';
    const label = (text) => {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `bold 12px ${FONT}`;
      ctx.fillText(text, PANEL_X, y);
      y += 18;
    };
    const body = (text, color = PALETTE.text) => {
      ctx.fillStyle = color;
      ctx.font = `14px ${FONT}`;
      for (const line of wrap(ctx, text, PANEL_W - 8)) {
        ctx.fillText(line, PANEL_X, y);
        y += 19;
      }
    };
    const gap = () => {
      y += 8;
    };

    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(PANEL_X - 8, MAP_Y - 4, PANEL_W + 8, 612);

    label('SEED');
    body(`#${state.seed}  ·  turn ${state.turns}`);
    gap();
    const region = regionAt(state.player.x, state.player.y);
    label('REGION');
    body(region === 0 ? 'a pass between regions' : `${region} of 9 — ${REGIONS[region].name}`);
    gap();
    label('QUEST');
    body(`${state.quest.verb}: ${state.quest.target} — region ${state.quest.region}.`);
    body(state.questDone ? 'Done. Walk home to the trailhead > in region 1.' : state.quest.objective, state.questDone ? PALETTE.green : PALETTE.text);
    if (state.passChanged) {
      body('The pass has changed: rockfall seals the way you came — a goat trail has opened.', PALETTE.gold);
    }
    gap();
    label('CLUE — TRUE, FROM THE CAIRN');
    body(state.quest.clue, PALETTE.gold);
    gap();
    label('GEAR');
    const gear = [];
    if (state.gear.torch) gear.push('torch');
    if (state.gear.picks) gear.push('ice picks');
    if (state.gear.rope) gear.push('rope');
    if (state.gear.ward) gear.push('ward charm');
    if (state.gear.rations > 0) gear.push(`rations x${state.gear.rations}`);
    if (state.gear.smoke > 0) gear.push(`smoke x${state.gear.smoke}`);
    body(gear.length > 0 ? gear.join('  ·  ') : 'nothing yet — search the pass');
    gap();
    label('HEALTH');
    const hp = state.player.hp;
    const max = state.player.maxHp;
    ctx.fillStyle = '#2c3342';
    ctx.fillRect(PANEL_X, y, 220, 12);
    ctx.fillStyle = hp > 10 ? PALETTE.green : hp > 5 ? PALETTE.gold : PALETTE.red;
    ctx.fillRect(PANEL_X, y, Math.max(0, Math.round((220 * hp) / max)), 12);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(`${hp}/${max} HP`, PANEL_X + 230, y - 2);
    y += 24;
    gap();
    label('THE RUN');
    body(`kills ${state.kills}  ·  regions ${state.visited.size}/9  ·  best ${best > 0 ? `${best} turns` : '—'}`);
    gap();
    label('THE MOUNTAIN SAYS');
    ctx.font = `14px ${FONT}`;
    const lines = state.log.slice(-4);
    for (const line of lines) {
      ctx.fillStyle = PALETTE.muted;
      for (const wrapped of wrap(ctx, line, PANEL_W - 8)) {
        ctx.fillText(wrapped, PANEL_X, y);
        y += 19;
      }
    }
    y = MAP_Y + 612 - 38;
    ctx.fillStyle = PALETTE.dim;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('ASCII art only — no external assets.', PANEL_X, y);
    ctx.fillText('An original roguelike, built by an AI agent', PANEL_X, y + 16);
    ctx.fillText('for make.fun.', PANEL_X, y + 32);
  }

  // The overlay covers the map only, never the side panel: the HUD stays readable
  // beside the title and the run-end screens.
  function drawOverlay(lines) {
    ctx.fillStyle = 'rgba(8, 9, 13, 0.82)';
    ctx.fillRect(0, 0, PANEL_X - 16, 668);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const cx = (PANEL_X - 16) / 2;
    let y = H / 2 - (lines.length - 1) * 17;
    for (const line of lines) {
      ctx.fillStyle = line.color ?? PALETTE.text;
      ctx.font = line.big ? `bold 34px ${FONT}` : line.mid ? `bold 17px ${FONT}` : `15px ${FONT}`;
      ctx.fillText(line.text, cx, y);
      y += line.big ? 52 : 34;
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  function draw(state, screen, best) {
    canvas.width = W;
    canvas.height = H;
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, W, H);
    // Title bar.
    ctx.textBaseline = 'top';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('WHEN THE MOUNTAIN CALLS', 16, 12);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('an ASCII roguelike  ·  nine regions, one quest, one way home', 330, 16);
    drawMap(state);
    drawPanel(state, best);
    // Bottom bar: the choice banner, or the controls.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 668, W, 52);
    ctx.fillStyle = state.banner ? PALETTE.gold : PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(
      state.banner ?? 'move WASD / arrows  ·  E interact  ·  . wait  ·  H eat rations  ·  U smoke bomb  ·  P pause',
      16,
      686,
    );
    if (screen === SCREEN_TITLE) {
      drawOverlay([
        { text: 'WHEN THE MOUNTAIN CALLS', big: true, color: PALETTE.gold },
        { text: 'an ASCII roguelike in nine seeded regions', mid: true },
        { text: `Seed #${state.seed} — ${state.quest.verb}: ${state.quest.target} (region ${state.quest.region}).`, color: PALETTE.gold },
        { text: 'One @, one keyboard turn at a time. Death ends the run.', color: PALETTE.muted },
        { text: 'Press SPACE or click to begin', mid: true },
      ]);
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay([
        { text: 'PAUSED', big: true },
        { text: 'Press P or SPACE to carry on.', color: PALETTE.muted },
      ]);
    } else if (screen === SCREEN_OVER) {
      const lines = state.won
        ? [
            { text: 'THE MOUNTAIN LETS YOU GO', big: true, color: PALETTE.green },
            { text: `${state.quest.verb} — done. ${state.quest.target} settled.`, mid: true },
            { text: `${state.turns} turns  ·  ${state.kills} kills  ·  ${state.visited.size}/9 regions  ·  best ${best > 0 ? `${best} turns` : '—'}`, color: PALETTE.muted },
            { text: 'Press R for a new mountain.', color: PALETTE.muted },
          ]
        : [
            { text: 'THE MOUNTAIN KEEPS YOU', big: true, color: PALETTE.red },
            { text: `You fall — ${state.cause}.`, mid: true },
            { text: `${state.turns} turns  ·  ${state.kills} kills  ·  ${state.visited.size}/9 regions  ·  quest ${state.questDone ? 'done, but the way home was too far' : 'unfinished'}`, color: PALETTE.muted },
            { text: 'Press R for a new mountain.', color: PALETTE.muted },
          ];
      drawOverlay(lines);
    }
  }

  return { draw };
}

export { BEST_KEY, GEAR, QUESTS };

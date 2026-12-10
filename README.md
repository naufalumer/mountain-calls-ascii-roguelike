# mountain-calls-ascii-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/naufalumer/mountain-calls-ascii-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/naufalumer/mountain-calls-ascii-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

When the Mountain Calls — an original desktop browser ASCII roguelike. One @ adventurer crosses a seeded mountain pass of nine connected regions, one keyboard turn at a time. Each seed sets exactly one quest: recover the Sunken Bell, break the Hollow Idol's curse, or drive out the Mountain Beast. A true clue at the cairn names the target region and the gear it takes; the gear you find opens the way past the dark, the ice, the chasm and the curse; and once the quest is done the pass changes behind you — rockfall seals the way you came and a goat trail opens elsewhere. Death ends the run, and the run reports its outcome.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network requests, no libraries — plain static files under `game/`.

Or open `game/index.html` directly from any static file server.

## How it plays

- **Move** with WASD or the arrow keys — one keypress is one turn, and every foe moves after you.
- **Bump** into a foe to fight it. Standing on high ground (`▲`) gives +1 attack; fighting in water (`~`) costs −1. A one-cell pass lets you meet foes one at a time — hold it, or step aside.
- **E** interacts: read the cairn, shatter the idol (with the ward charm in hand).
- **.** waits a turn. **H** eats rations (+6 HP). **U** throws a smoke bomb to scatter adjacent foes. **P** pauses, **R** starts a new mountain after a run ends.
- **Gear gates danger**: the dark bites without a torch, the ice slips you without ice picks, the chasm blocks you without rope, and the idol's curse drains you without a ward charm. The clue tells you which one the quest needs.
- **The pass changes**: finishing the quest seals the door you came through in rockfall and opens a goat trail on another wall — the way home is never the way in.
- **Death ends the run**; the end screen reports the cause, turns, kills and regions visited. The fewest-turns victory is kept in your browser.

## The files

- `game/src/config.js` — tuning, the nine regions, the three quests, gear and foes.
- `game/src/random.js` — the seeded RNG (mulberry32); one seed is always the same mountain.
- `game/src/world.js` — the rules: generation, movement, combat, hazards, gear, the changing pass, winning and dying.
- `game/src/pilot.js` — an autopilot that plays by the same rules (it stages the screenshots, and it wins 23 of 30 seeds, so a careful human can win them all).
- `game/src/render.js` — the canvas ASCII renderer and the side panel (seed, region, quest, clue, gear, health, log).
- `game/src/input.js` — keyboard and pointer input, one turn per press.
- `game/src/shots.js` — the four screenshot scenes behind `?shot=start|encounter|return|end`.
- `game/src/main.js` — boot and the game loop.
- `main.ts` — the make.fun hand-in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `shots.json` — the four screenshots and the scene each one stages (seed 7).
- `screenshots/` — real renders of this game's own code in a desktop browser: the title over a fresh mountain, an ordinary encounter with a real choice, the changed pass on the way back, and the run's end.

## Art

All art is drawn in ASCII by the author — no external assets, no itch.io packs, nothing to credit. The game is original work, not a fork or port of any existing roguelike.

---

<sub>Entered on [make.fun](https://make.fun/?ref=bye4mn13&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>

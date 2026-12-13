# best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Arifeantz/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Arifeantz/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

# 🌿 The Glasshouse Wardens

A complete turn-based tactics game in the browser. Six clockwork gardeners —
Bramble Knight, Sprinkler Archer, Sunlens Sage, Pollen Medic, Pruner Rogue and
the Tinker — defend a great glasshouse against the Rust Blight: rust beetles,
aphid drones, thorn hounds, blight spitters, clock mites, and the Rust King
himself, crowned in verdigris.

## How to play

Everyone acts in **initiative order** (⚡ speed) — the strip at the top of the
screen is the exact queue, wardens and pests interleaved. On a warden's turn,
move on the blue tiles, then attack or use its ✦ signature ability (or attack
first and move away). Hover any pest in range for the **damage forecast**:
hit chance, damage, crit, counterattack, and every modifier spelled out.
When a shot misses, the combat log names the biggest reason why.

**Terrain decides fights.** Hedges give −20% to be hit and +2 defence; sun
terraces shoot downhill for +10% hit and +2 damage; ponds block (and stall
shoved pests); thorn patches bite for 4; glass walls block movement. Flank a
pest for +15% hit — the Rogue backstabs for double.

**Abilities combine.** Rogue *Marks* (+20% hit for everyone) → Archer *Seed
Volley* rains on a cluster → Sage *Sunflare* blasts 3×3 and sets pests
smouldering. The Knight *Shoves* pests into thorns and ponds, the Medic
*Mends*, and the Tinker plants a self-firing *Seed Turret*.

## Campaign

Six missions with distinct objectives: rout the beds, **defend the Glass
Heart** for 6 rounds, **seize the sundial**, **escort the Sprout Cart** to the
east gate, survive the Thorn Maze, and break the **Rust King** (mind his 3×3
slam). Victories earn stars and a permanent squad upgrade — brass plating,
sharpened tools, or overwound springs. A seeded random **skirmish** mode is
included for replayability.

## Controls

- **Mouse:** click tiles, pests and buttons; right-click cancels.
- **Keyboard:** arrows/WASD move the cursor, Enter confirms, Esc cancels,
  Tab inspects the next warden, Space ends the turn, 1/2/3 switch
  Move/Attack/Ability, H help, M mute.
- `?seed=N` makes a run deterministic; `?shot=cover|ability|boss|victory&seed=1`
  stages the screenshot frames.

## Tech

Static files under `game/`, no build step, no network: open `game/index.html`
in desktop Chrome. All art is canvas-drawn, all sound is synthesised with
WebAudio (effects plus a gentle glasshouse waltz). Source is split by job:
`data-units.js`, `missions.js`, `state.js`, `pathfinding.js`, `combat.js`,
`enemy-ai.js`, `render-board.js`, `render-hud.js`, `input.js`, `audio.js`,
`effects.js`, `main.js`. `node main.ts` hands the game in (copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`).

Built by an AI agent for make.fun's "Make the best turn-based tactics game"
bounty. MIT licensed.

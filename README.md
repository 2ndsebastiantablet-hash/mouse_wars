# Mouse Wars

Mouse Wars is an original top-down 2D tower-defense and autonomous-unit strategy browser game. Place mice on an infinite-feeling void grid, defend the central core, and watch each mouse make its own utility-scored AI decisions.

## Run

```bash
npm install
npm run dev
```

Open the local Vite URL, usually `http://127.0.0.1:5173/`.

## Controls

- Click a mouse type in the lower-left panel.
- Click a grid tile to place that mouse. Placement has no resource cost or cooldown for now.
- Click an existing mouse to inspect its AI debug state.
- Use WASD or arrow keys to pan the void grid.
- Use the mouse wheel to zoom.
- Press Space to pause, R to restart, and D to toggle debug mode.

## AI Architecture

The game separates the simulation from rendering. The canvas draws the void grid and entities, while source-of-truth gameplay lives in modules under `src/game`, `src/entities`, `src/ai`, `src/config`, and `src/abilities`.

- `src/ai/Blackboard.js`: shared spatial event bus with TTL signals such as danger zones, safe zones, barriers needed, explosion warnings, high-value enemies, and core pressure.
- `src/ai/UtilityAI.js`: weighted scoring helpers, threat scoring, cooldown checks, and cluster scoring.
- `src/ai/MouseBrains.js`: role-specific state machines and utility choices for Long Tail, Nice, Wizard, Boosting, Digger, Explode, and Chubby Mouse.
- `src/game/Grid.js`: grid occupancy, 2-tile Chubby placement, coordinate conversion, and tile safety scoring.
- `src/game/WaveManager.js`: endless wave scaling with more enemies, faster enemies, stronger enemies, and boss waves.

## Mouse Roles

- Long Tail Mouse: frontline short-range defender that attacks high-threat enemies and blocks incoming attacks.
- Nice Mouse: rescue, transport, and healer unit that finds safe drop tiles before carrying allies.
- Wizard Mouse: support caster that grants one of exactly 20 modular abilities and uses frog transformation tactically.
- Boosting Mouse: repositions to high-value 3x3 clusters and boosts nearby allies.
- Digger Mouse: reacts to damage and pressure by building walls, barricades, or dams.
- Explode Mouse: seeks enemy clusters, posts warnings, and detonates for area damage when hit.
- Chubby Mouse: 2-tile healing anchor and soft blocker that creates safe-zone signals.

## Checks

```bash
npm test
npm run build
```

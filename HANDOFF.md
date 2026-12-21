# Handoff: level art rework (rooms)

## Goal
Every level should look like the craftpix demo, as clean, hand-built dungeon rooms:
https://img.craftpix.net/2025/03/Free-2D-Top-Down-Pixel-Dungeon-Asset-Pack2.gif

The owner rejected every auto-decorated version: water everywhere, darker banks, floating wall stubs, blocks and pillars standing in open floor. The fix is to redesign each level's **map** as a room by hand, not to add more renderer rules.

## Done (world 1, levels 1-1 to 1-4)
- Maps in `src/levels/w01-05.js` are rooms. The original route is still inside each room, so solutions and lessons are unchanged.
- Renderer: `drawTerrain` in `src/components/Game.js`.
- Goal:
  - If the cell above the goal is a wall face, the goal is a door set into the wall (`public/dungeon/walldoor.png`). The hero walks in and fades out.
  - Otherwise the goal is a treasure chest (`chest.png`), drawn in front of the hero. Gold pops out when it opens.
- Props (`R` cells and lone wall cells) are pairs of single 16x32 items from `props.png`: barrels, vases and crates, at the hero's scale.

## How to design a room map
- `.` floor, `#` wall, `R` crate or barrel (`look()` returns "rock"), `T` trap. Keys, doors and so on as before.
- Put the start and goal so the old solution still works exactly. Extra floor around the route is fine.
- Renderer rules, which you design against:
  - `#` joined to the map's edge is the room's wall. Where floor is below it, it gets a brick face with torches, niches, windows and shields.
  - A `#` region inside the room, one row tall, becomes a water pool with stone edges and foam.
  - A single `#` inside the room becomes a pillar. **Avoid these.**
  - A `#` region inside the room, two or more rows tall, becomes a free-standing wall block. **Avoid these.**
- Room shape comes from walls that **hang down from the top wall** (steps, L-shapes, alcoves). Never leave a wall chunk with floor above it.
- Inside a room, put obstacles along the walls: water pools, props, traps.
- To get a door exit, put the goal in the top row with wall above it. Otherwise it's a chest.
- Keep maps at 18x16 or smaller (the grid is 20x20 with padding).

## Still to do
- One-row corridor levels are now wrapped automatically by `roomy()` in `src/engine/world.js` (wall, water channel, storage strip). Hand-design them only if they need more.
- 1-5, and worlds 2–20 (`w01-05.js`, `w06-10.js`, `w11-15.js`, `w16-20.js`).
  - Many levels are `5x1` corridors or generated corridors (`carve`, `maze` in `src/levels/helpers.js`). Wrap them in rooms.
  - For levels that depend on walls (`isBlocked`, move-until-blocked loops, mazes, step limits), keep the walls next to the path, or the puzzle changes.
- Gates (`G`) in corridors that run left-right look pasted on. Use `public/dungeon/spikegate.png` (5 frames, closed to open, 32x48) instead. It isn't hooked up yet. Front gates are fine when there are walls on both sides.
- Unused assets can be deleted: `exit.png`, `door_side.png`, `gate_side.png`, and maybe `water.png` shores if pools change.

## Check every change
- Run `node scripts/test-levels.mjs`. It plays every reference solution on 8 random versions and must say "all 100 levels pass".
- Run `npx vite build`.
- Look at each level in the browser at `?level=1-3`. In dev, `window.__game` is the Phaser game:
  - `__game.renderer.snapshot(img => ...)` grabs a full-resolution frame.
  - Hide the level intro first with `__game.scene.getScene('transition').sys.setVisible(false)`.
- Pushing to `main` auto-deploys to https://grid-coding-game.vercel.app.
- Art credits are in `ReadMe.md`. The raw craftpix assets may be used but not redistributed as a pack.

# SKB Mining V4 — Complex Mine Layout
Standalone frontend prototype, based on V3.2. No wallet or contract changes.

Install: back up `my-token/web/mining`, replace it with this `mining` folder. Keep `assets` lowercase. Run `npx serve .` from `my-token/web`; open `/mining/` in Chrome/Edge. Use Ctrl+F5.

- WASD / arrow keys: move. Click floor: grid BFS path. Click ore: approach only. E: one mining cycle at nearby wall ore, or collect inside ellipse. Space/click timing track: freeze cursor. ESC or movement: cancel unfinished cycle. Collect button: path to warehouse then deposit. No reward, durability loss or node HP loss on cancellation. No automatic subsequent mining. Timeout = miss, still mines. Tab hidden/window blur cancels.
- Map: 30 × 20 cells, 80px each. Fixed connected rooms/corridors; 18 or fewer randomly selected wall sockets per reset, four provisional ore types, reroll type at depleted socket after 15s when player is away. Cart uses grid path following. Minimap marks player and warehouse. All ore counts remain combined, not a persistent typed inventory.
- Art: existing PNG pack, procedural floor and angular wall tiles, contact shadows and cropped anchors. Not final hand-painted map; directional walk uses side sprites flipped. Cart follows via pathfinding, not full physics.
- Configuration: systems/mining.js; map and wall spawn positions: maps/mine-01.js. No backend, persistence, workers, purchases or wallet authorization in this prototype. Reset/reload loses local progress.
- Test: `node tests/core.mjs` (Node 22). Browser manual acceptance: walk through corridors, click around walls, approach ore and E, Space, check one reward then idle, cancel by movement, return to warehouse E, test full warehouse, check asset alignment. Local browser navigation was blocked in build environment; visual and keyboard integration remain to verify on your machine.

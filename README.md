# College Nightmare — The College Chronicles

A 3D browser game built with **Three.js**: survive a cursed college ruled by witches, pass your tasks, and escape Professor Morrigan.

## Play

- **World 1 — Cursed Academy (no build step):** open `index.html` (or `world1.html`) via any static server. Three.js 0.180 is loaded from CDN through an import map.
- **Full Vite build:** `game.html` is the Vite entry.

```bash
npm install
npm run dev       # http://127.0.0.1:5188
npm run build     # static bundle in dist/ (relative base)
npm run preview   # serves dist/ at http://127.0.0.1:4173
```

`dist/` is ignored by git; all asset paths in source are relative, so the game can be hosted from a sub-path (e.g. GitHub Pages).

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Move |
| Mouse (pointer lock or drag) | Rotate camera |
| `Shift` | Run |
| `E` | Interact / talk |
| `Q` | Light spell (freezes the chaser, 8s cooldown) |
| `Esc` | Pause |

## Structure

- `index.html`, `world1.html`, `css/world1.css`, `js/world1-*.js`, `js/world-*.js`, `js/models.js` — standalone World 1 build (missions, map, Professor Morrigan, GLTF characters and scenery).
- `game.html`, `js/app.js`, `js/ui.js`, `js/data.js`, `js/world/*`, `css/style.css` — Vite game build.
- `assets/` — menu art and 3D models.
- `tests/` — Playwright end-to-end test.

## Credits

Character models: KayKit Adventurers Character Pack by Kay Lousberg. Scenery models: KayKit Halloween Bits by Kay Lousberg. See the `LICENSE.txt` files in `assets/assets/models/`.

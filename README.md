# Cart Blanche

A shopping-cart stunt game for the browser. Blanche is 71, retired from stunt work, and banned from OmniMart for life. She kept the cart.

**[Play it in your browser](https://sindreveum.github.io/cart-blanche/)**

An original game in the launch-and-upgrade genre, with its own characters, art, courses and music. All art is drawn in code on a 2D canvas and all sound is synthesised, so there are no image or audio files.

```sh
npm install
npm run dev       # play at the printed URL
npm run build     # static site in dist/
npm test          # rules, courses, progression
npm run balance -- 0.6 1 [--brief]   # a bot plays a whole career: skill 0..1, seed
```

With the dev server on port 5188, `npx vite-node tools/flow.ts` runs the browser checks and `npx vite-node tools/shots.ts ui maps small` writes screenshots to `.shots/`.

Every push to `main` runs the tests and publishes the game to GitHub Pages.

## Controls

| Key | Does |
| --- | --- |
| → / ← | Push, then rotate in the air |
| Space | Hop in, pop off a lip, bounce as you land, hold in the air to glide |
| J K L, with ↑ or ↓ | Tricks. Let go before landing |
| I, with ↑ or ↓ | Signature tricks at full hype |
| Shift or E | Rocket |
| ↓ | Duck beams, tuck for speed |
| R / Esc | Restart / pause |

WASD with Z X C V also works. Touch devices get on-screen buttons.

## Layout

- `src/game/` is the rules, with no DOM or rendering. `content.ts` holds the maps, bosses, tricks, gear, skills and crew. `run.ts` steps one run and emits events. `profile.ts` is the save, stats, rewards and purchases.
- `src/render/` draws a `Run`. A trick is one entry in `POSES` (`blanche.ts`) plus one in `TRICKS`. Bosses are in `bosses.ts`, worlds in `scenery.ts`.
- `src/ui/` is the flyer-style shop, receipt and HUD. `src/audio.ts` is effects and the step sequencer.

Progress is saved in `localStorage` under `cart-blanche.save`.

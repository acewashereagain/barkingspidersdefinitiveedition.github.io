# Game Site

A static game site: search, category filters, sorting, and fullscreen play.
No framework and no build tools. Games are plain `.html` files in `games/`.

## Add a game

1. Drop `my-game.html` into `games/`.
2. Add a line for it in `games/meta.json` (the key is the file name without `.html`):
   ```json
   "my-game": { "title": "My Game", "category": "Arcade", "tags": ["retro", "2d"] }
   ```
   Without an entry the title comes from the file name and the category is "Other".
   The game's own `<title>` is ignored, so wrappers that all share one title still list correctly.
3. Optional thumbnail: save `games/thumbs/my-game.png` (png, jpg, webp, svg, gif). Without one you get a colored tile.
4. Run `node scripts/build-manifest.js`, then commit and push. Amplify runs it again on every deploy.

Set `"hidden": true` on an entry to keep a file out of the site.
Each game has a shareable link like `https://your-site/#play=my-game`.

## Run locally

```
node scripts/build-manifest.js
npx serve .        # or: python3 -m http.server
```

## Deploy on AWS Amplify

Push to GitHub, then in the Amplify console choose Create new app, GitHub, and your repo.
`amplify.yml` is picked up automatically.

## Notes

- GitHub rejects files over 100 MB and warns above 50 MB. The manifest script prints a warning for any game that large.
- Press `/` on the home screen to jump to search. Esc exits fullscreen.
- To show the game name in the browser tab, set `setTabTitle: true` at the top of `js/app.js`.



- Claude Sonnet 5.5 Medium

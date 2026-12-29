# Chromium Games

Chromium Games is a browser-based arcade, puzzle, and daily-games hub built with HTML, CSS, and vanilla JavaScript. The homepage brings together a catalog of 52 games, with searchable category grids, drag-and-drop custom layouts, online P2P multiplayer, local player progress, a Site-Wide Jukebox, and a customizable Atelier No.5 interface. It is an independent hobby project and is actively evolving.

## What’s in the hub

The homepage is an editorial, neo-brutalist-style game catalog rather than a game launcher template. Browse featured and daily picks, reopen your last-played game, or find something with:

- Search (`/`), category filters, categorized collapsible grids or a drag-and-drop custom grid, and sorting by default order, name, play count, or recency.
- Favorites, recently played games, a Daily Checklist, Smart Recommendations, and a random game picker (`R`).
- Online 2–4P peer-to-peer multiplayer lobbies (via WebRTC / PeerJS) with 4-character invite codes accessible directly from the hub’s **Join Room** modal.
- A player card with a customizable name and avatar, score- and achievement-based XP and levels, profile export/import, and a local Hall of Fame leaderboard.
- A Site-Wide Jukebox (`M`) with unlockable soundtracks across the 10 character `-dle` games, sound effects, gamepad support, and a Personalization Studio (seven backgrounds, preset or custom accent colors, border shapes, spacing density, typography scale, and motion settings).
- A responsive layout, reduced-motion support, and theme-synced links to the privacy policy, terms of service, and disclaimer.

The homepage is [index.html](./index.html). Its game catalog, page layout, and homepage interactions are defined in that file alongside shared runtime modules in [shared/](./shared/); game cards are generated from its JavaScript catalog.

## Game library (52 games)

### Word, daily, trivia, and geography games (26)

Wordle, Boggle, Riddler, Typing Rush, Songless, Box Office, Gauntlet, Linkage, Fact or Bluff, Loldle, Deadlockdle, Overwatchdle, Warframedle, Wuthering Waves, Genshindle, Starraildle, Zenlessdle, Endfieldle, Silver Palacedle, Gamesdle, PanoGuessr, Flagguessr, Earthdle, Earth Trivia, Solar Trivia, and Orbitalion.

### Arcade, action, puzzle, board, and card games (26)

Pac-Man, Snake, Neon Pong, Dino Run, Flappy Bird, Space Invaders, Asteroids, Jet Fighter, Tank Battle, Highway Racer, Parking Mania, Block Puzzle, Blockudoku, Minesweeper, Elemental Sandbox, Chess, Checkers, Tic-Tac-Toe, Battleship, Air Hockey, Pool, Darts, Solitaire, Blackjack, Poker, and UNO.

Game pages and their JavaScript are generally paired by filename in [games/](./games/) and [wordGames/](./wordGames/). The Elemental Sandbox is a full-screen pixel-material simulation with a day/night cycle, pixel-art skies, growing trees, spreading grass, wildflowers, reactions, discoveries, and achievements.

## Run locally

Requirements: Node.js with built-in `fetch` support (Node.js 18 or newer is recommended). The project has no npm dependencies or build step.

```bash
git clone https://github.com/Ajdin2004/chromeGamesProject.git
cd chromeGamesProject
npm start
```

Open [http://localhost:8888](http://localhost:8888). The server serves the static site and provides local proxy routes for the API-backed games by reusing the exact handlers in `netlify/functions/`. To use another port, set the `PORT` environment variable before starting the server. Local API keys can optionally be placed in `netlify/functions/.env`.

There is no `npm test` script. The files in [tests/](./tests/) are standalone verification and development harnesses. For example, the Word Games markup checker accepts JavaScript filenames from the `wordGames` folder:

```bash
node tests/verify-wordgames.js wordle.js boggle.js typingrush.js
```

## API integrations

The local server in [server.js](./server.js) and Netlify Functions in [netlify/functions/](./netlify/functions/) provide these endpoints:

| Endpoint | Purpose |
| --- | --- |
| `/api/itunes-search?term=...` | Search the iTunes API, used by Songless for music previews. |
| `/api/movie-poster?title=...` | Look up a movie poster through iTunes for Box Office. |
| `/api/poster?title=...` | Look up vertical game box art (Steam Store → Wikipedia → optional RAWG fallback when `RAWG_API_KEY` is configured → Steam header). |
| `/api/rawg-games?pages=4` | Fetch cached game metadata & screenshots from RAWG for Gamesdle (requires `RAWG_API_KEY`). |
| `/api/trivia?mode=daily\|endless` | Fetch daily or endless questions from Open Trivia DB. |
| `/api/lyrics?artist=...&title=...` | Look up lyrics through LRCLIB, with lyrics.ovh as a fallback. |
| `/api/mapillary?action=config\|images` | Provide Mapillary configuration and 360° street-view imagery for PanoGuessr (requires `MAPILLARY_ACCESS_TOKEN`). |

Netlify is configured in [netlify.toml](./netlify.toml) to publish the repository root, deploy `netlify/functions/`, and route `/api/*` requests to those functions. The local Node server invokes those same function handlers for full local/production parity.

## Local data and privacy

Player preferences and game progress—such as favorites, play history, scores, profile details, jukebox unlocks, and personalization—are stored in the browser’s local storage on the current device. They are not synced between devices or backed by a project account. Use the **Clear My Data** button on the homepage footer or [privacy policy page](./privacy-policy.html), or clear the site’s data in your browser, to remove locally stored data.

Some games make requests to the external providers listed above for trivia, lyrics, music, street imagery, or artwork, and optional multiplayer rooms use PeerJS/WebRTC signaling. See [privacy-policy.html](./privacy-policy.html) for full privacy details. Feedback links open a pre-filled message in the visitor’s email client.

## Project layout

```text
.
├── assets/
│   ├── favicons/       # Game and site icons
│   └── previews/       # Game-card preview images
├── data/               # JSON datasets for games and generated content
├── games/              # Arcade, action, simulation, puzzle, board, and card games (26)
├── music/              # Audio tracks used by supported games & Site-Wide Jukebox
├── netlify/functions/  # Serverless API proxies and integrations
├── scripts/            # Data-generation utilities
├── shared/             # Shared Atelier No.5 shell, multiplayer (CGMP), gamepad, hub widgets & jukebox
├── tests/              # Standalone checks and development harnesses
├── wordGames/          # Word, daily, trivia, -dle, and geography games (26)
├── disclaimer.html     # Project disclaimer
├── index.html          # Homepage, 52-game catalog, and hub interactions
├── netlify.toml        # Netlify publish, functions, and API routing
├── package.json        # Project metadata and local start command
├── privacy-policy.html # Privacy policy & Clear My Data tool
├── server.js           # Local static server and API routes
├── style.css           # Legacy stylesheet (current pages define their own styles)
└── terms-of-service.html
```

Most standalone games keep their page styles and behavior in their own HTML and JavaScript files while integrating with `shared/cg-shell.js`, `shared/cg-mp.js`, `shared/cg-music.js`, and `shared/cg-gamepad.js`. The Word Games also share layout and audio helpers from `wordGames/atelier-shared.css` and `wordGames/atelier-shell.js`.

## Deployment

The site is configured for Netlify deployment using the repository root as the publish directory. Netlify builds and deploys the functions in `netlify/functions/`. Optionally configure these environment variables in Netlify:

- `RAWG_API_KEY` — enables RAWG game dataset & poster fallback lookups (`/api/rawg-games`, `/api/poster`).
- `MAPILLARY_ACCESS_TOKEN` — enables live 360° Mapillary street-view imagery in PanoGuessr (`/api/mapillary`).

No frontend build command or package installation is required.

For a manual production deployment, install and authenticate the Netlify CLI, then run:

```bash
netlify deploy --prod
```

## Contributing

Contributions and suggestions are welcome. When adding a homepage game card, update the `GAMES` catalog in `index.html` and provide its game page and, where available, a matching preview image in `assets/previews/` and favicon in `assets/favicons/`. For a new game, follow the existing page conventions in the appropriate game folder. Bug reports and suggestions can be submitted through the site or the [GitHub repository](https://github.com/Ajdin2004/chromeGamesProject).

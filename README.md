# Chromium Games

Chromium Games is a browser-based arcade and puzzle hub built with HTML, CSS, and vanilla JavaScript. The homepage brings together a catalog of 40 games, with searchable shelves, local player progress, and a customizable interface. It is an independent hobby project and is actively evolving.

## What’s in the hub

The homepage is an editorial, neo-brutalist-style game catalog rather than a game launcher template. Browse featured and daily picks, reopen your last-played game, or find something with:

- Search, category filters, and sorting by name, play count, or recency.
- Favorites, recently played games, and a random game picker.
- Interactive game previews and category shelves.
- A player card with a customizable name and avatar, score-based XP and levels, and a local leaderboard.
- Sound effects and a Personalization Studio. Choose from seven backgrounds, preset or custom accent colors, border shapes, spacing density, text size, and animation settings.
- A responsive layout, reduced-motion support, and links to the privacy policy, terms, and disclaimer.

The homepage is [index.html](./index.html). Its game catalog, page layout, and homepage interactions are currently defined in that file; game cards are generated from its JavaScript catalog.

## Game library

### Word, daily, and trivia games

Wordle, Riddler, Flagguessr, Earthdle, Loldle, Genshindle, Starraildle, Wuthering Waves, Zenlessdle, Trivia Daily, Trivia Orbs, Songless, TuneTile, Typing Rush, Video Games, Boggle, Box Office, and Gauntlet.

### Arcade, action, puzzle, and strategy games

Neon Pong, Pac-Man, Asteroids, Space Invaders, Darts, Highway Racer, Parking Mania, Flight Simulator, Jet Fighter, Dino Run, Flappy Bird, Snake, Minesweeper, Elemental Sandbox, Block Puzzle, Blockudoku, Chess, Checkers, Tic-Tac-Toe, Solitaire, Poker, and Pool.

Game pages and their JavaScript are generally paired by filename in [games/](./games/) and [wordGames/](./wordGames/). The Elemental Sandbox is a full-screen pixel-material simulation with a day/night cycle, pixel-art skies, growing trees, spreading grass, wildflowers, reactions, discoveries, and achievements.

The repository also includes a standalone [3D Drive page](./games/3ddrive.html) that is not currently included in the homepage’s 40-game catalog.

## Run locally

Requirements: Node.js with built-in `fetch` support (Node.js 18 or newer is recommended). The project has no npm dependencies or build step.

```bash
git clone https://github.com/Ajdin2004/chromeGamesProject.git
cd chromeGamesProject
npm start
```

Open [http://localhost:8888](http://localhost:8888). The server serves the static site and provides local proxy routes for the API-backed games. To use another port, set the `PORT` environment variable before starting the server.

There is no `npm test` script. The files in [tests/](./tests/) are standalone verification and development harnesses. For example, the Word Games markup checker accepts JavaScript filenames from the `wordGames` folder:

```bash
node tests/verify-wordgames.js wordle.js boggle.js typingrush.js
```

## API integrations

The local server in [server.js](./server.js) and Netlify Functions in [netlify/functions/](./netlify/functions/) provide these endpoints:

| Endpoint | Purpose |
| --- | --- |
| `/api/itunes-search?term=...` | Search the iTunes API, used for music previews. |
| `/api/movie-poster?title=...` | Look up a movie poster through iTunes. |
| `/api/poster?title=...` | Look up a game poster through Wikipedia; Netlify can use RAWG first when `RAWG_API_KEY` is configured. |
| `/api/trivia?...` | Fetch daily or practice questions from Open Trivia DB. |
| `/api/lyrics?artist=...&title=...` | Look up lyrics through LRCLIB, with lyrics.ovh as a fallback. |

Netlify is configured in [netlify.toml](./netlify.toml) to publish the repository root, deploy `netlify/functions/`, and route `/api/*` requests to those functions. The local Node server implements the corresponding API paths for development.

## Local data and privacy

Player preferences and game progress—such as favorites, play history, scores, profile details, and personalization—are stored in the browser’s local storage on the current device. They are not synced between devices or backed by a project account. Use the **Clear My Data** button on the [privacy policy page](./privacy-policy.html), or clear the site’s data in your browser, to remove locally stored data.

Some games make requests to the external providers listed above for trivia, lyrics, music, or artwork. See [privacy-policy.html](./privacy-policy.html) for the site’s privacy details. Feedback links open a pre-filled message in the visitor’s email client.

## Project layout

```text
.
├── assets/
│   └── previews/       # Game-card preview images
├── data/               # JSON datasets for games and generated content
├── games/              # Arcade, action, simulation, puzzle, and strategy games
├── music/              # Audio tracks used by supported games
├── netlify/functions/  # Serverless API proxies and integrations
├── scripts/            # Data-generation utilities
├── tests/              # Standalone checks and development harnesses
├── wordGames/          # Word, daily, trivia, and music games
├── disclaimer.html     # Project disclaimer
├── index.html          # Homepage, catalog, and hub interactions
├── netlify.toml        # Netlify publish, functions, and API routing
├── package.json        # Project metadata and local start command
├── privacy-policy.html # Privacy policy
├── server.js           # Local static server and API routes
├── style.css           # Legacy stylesheet (current pages define their own styles)
└── terms-of-service.html
```

Most standalone games keep their page styles and behavior in their own HTML and JavaScript files. The Word Games share layout and audio helpers from `wordGames/atelier-shared.css` and `wordGames/atelier-shell.js`.

## Deployment

The site is configured for Netlify deployment using the repository root as the publish directory. Netlify builds and deploys the functions in `netlify/functions/`; configure `RAWG_API_KEY` in the Netlify environment only if the RAWG game-art lookup is desired. No frontend build command or package installation is required.

For a manual production deployment, install and authenticate the Netlify CLI, then run:

```bash
netlify deploy --prod
```

## Contributing

Contributions and suggestions are welcome. When adding a homepage game card, update the `GAMES` catalog in `index.html` and provide its game page and, where available, a matching preview image in `assets/previews/`. For a new game, follow the existing page conventions in the appropriate game folder. Bug reports and suggestions can be submitted through the site or the [GitHub repository](https://github.com/Ajdin2004/chromeGamesProject).

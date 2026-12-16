# Dots & Boxes — v2.0

A MERN coursework prototype for CSE 4383 (Artificial Intelligence and Expert Systems). Play Dots and Boxes, compare four adversarial-search evaluation functions, and export reproducible experiments.

## Features

- Human vs AI, local human vs human and animated AI vs AI (pause/resume).
- 2×2, 3×3 and 4×4 **boxes** (3×3, 4×4 and 5×5 dots), adjustable minimax depth from 1–4 individual edge moves, selectable first player and AI heuristic.
- Three-column light theme (left settings, center board, right live search tree), blue and teal players, and responsive layouts.
- Real minimax traces for every move, selectable past moves and root branches, node/cutoff counts, and JSON export.
- Correct scoring, including double-box captures and an extra move after scoring.
- Four heuristic functions, one shared minimax/alpha-beta engine, seeded tie-breaking and capture-first move ordering.
- Automated round-robin tournament in a browser Web Worker; progress and cancellation, win/loss/draw totals, ratios, head-to-head table, mean search times/nodes and exports.
- Completed personal human-vs-AI match history, CSV and JSON exports, including detailed moves in JSON.
- Express API and MongoDB storage; standalone browser mode stores results locally without a server.
- Included actual results of a 600-game Node.js tournament, not fabricated human data.

## Run locally (Windows, macOS, Linux)

Install Node.js 22 (20+ supported by this project; 22 recommended) and npm. Extract the ZIP, then open a terminal in the folder containing this README.

```sh
npm install
npm test
npm run dev
```

Open `http://localhost:5173` (Vite prints the actual URL). The API runs on port 5000 by default. You can play immediately without MongoDB; database writes are skipped if the database is unavailable. To activate full MERN persistence, copy `.env.example` to `.env`, then set `MONGODB_URI` to a working local MongoDB or MongoDB Atlas connection string. Restart the server. Do not commit your `.env` file or secrets. The Human results page indicates whether MongoDB is connected at page load.

For a production-style local build:

```sh
npm run build
npm start
```

Open `http://localhost:5000`. The Express server serves the compiled React app and the API from the same origin.

## Publish on GitHub Pages

The included `.github/workflows/main.yml` builds and deploys the **frontend** automatically. GitHub Pages cannot execute a Node.js server or MongoDB. The game and the entire experiment work on Pages with local storage. To deploy the full MERN stack, use the separate backend instructions below.

1. Create an empty GitHub repository, then extract this ZIP. Upload the **contents** of this folder into the repository root, including `.github/workflows/main.yml` (hidden folders can be missed by manual upload). Git is recommended:
   ```sh
   git init
   git add .
   git commit -m "Initial Dots and Boxes AI Lab"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
   git push -u origin main
   ```
2. In the repository, open **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. Open **Actions → Deploy frontend to GitHub Pages → Run workflow** if needed. Wait for GitHub's build and deploy jobs to complete. Open the URL GitHub provides in Settings → Pages.
4. To publish the source ZIP as a release, open **Releases → Draft a new release**, create tag `v2.0.0`, attach the ZIP if desired, and publish.

For an existing repository, overwrite the project files at the root, including `.github/workflows/main.yml`. Keep only one Pages deployment workflow; delete the older `pages.yml` if present to avoid duplicate deployments. Preserve Settings → Pages → GitHub Actions.

If a workflow fails, inspect the build job log first. The deployment job depends on the build and receives the `github-pages` artifact from `upload-pages-artifact`. No prebuilt bundle is included; the workflow installs dependencies and builds it.

## Optional full-stack deployment

Deploy this repository to a Node.js host (e.g. Render or Railway) and provision a MongoDB database (e.g. Atlas). For a same-origin deployment use build command `npm install && npm run build`, start command `npm start`, and set `MONGODB_URI` in the host's environment. The host supplies `PORT`. No `VITE_API_URL` or CORS setting is needed for same-origin deployment.

If using GitHub Pages for frontend and a separate API host:

- Set backend `CORS_ORIGIN` to the Pages origin, e.g. `https://YOUR_USERNAME.github.io` (no repository path).
- In GitHub **Settings → Secrets and variables → Actions → Variables**, add `VITE_API_URL` with the HTTPS backend base URL, no `/api` suffix. Re-run the workflow.
- Test `/api/health` on the backend; it should report `mongodb: true` when connected.

This is a classroom prototype, not a production multi-user service. The database API stores anonymous result records keyed by a random browser identifier, not authenticated users; the browser UI reads its local history and uploads completed records when the database is reachable. The GET API permits retrieving records with the matching identifier. Do not store sensitive information. For public backend deployment add authentication, rate limiting, database quotas and stricter payload validation; the static GitHub Pages option is recommended for a public demo without those changes. Do not treat submitted result data as tamper-proof.

## Assignment workflow

1. Open **AI experiments**, leave board 3×3, search depth 3, games/matchup 100 and seed 4383. Run the tournament. This is a deliberately chosen round-robin interpretation: the assignment asks for 100 games per heuristic but does not specify opponents; 100 games for each of six distinct pairs means 600 total games and 300 appearances per heuristic (50 starts in each pair). This exceeds the minimum and balances starting position.
2. Export the games CSV, summary CSV and JSON. Keep screenshots and note your device and configuration. Timing is measured only around the AI search call, not UI delays or network traffic.
3. Open **Play game**, choose Human vs AI, select H1, play a complete match, then repeat for H2, H3 and H4. For a fairer comparison, play several games for each and alternate who starts; keep board and depth fixed.
4. Open **Human results**, export your actual data. No personal games have been supplied or invented.
5. Analyze the results in your own words; the faculty explicitly requires personal gameplay and warns about AI-generated/similar reports. Use this code as a learning aid, understand and adapt it, and follow your course rules. Do not represent the sample run as your own independently performed experiment.

## Game tree and heuristics

Each state contains a bitmask of claimed edges, box counts, box ownership and current turn. A child represents one legal edge. The search maximizes evaluation for the root AI and minimizes it for the opponent; extra moves are modeled by the current player, not by blindly alternating levels. Depth is measured in individual edge placements. Terminal utility is 0 for draw, otherwise `sign(D)*10000 + 100*D`, where `D` is the root player's box count minus opponent's count.

At nonterminal cutoff states, let `D` be score difference, `s` be +1 if root AI is to move and −1 otherwise, `C` be number of three-sided unclaimed boxes (capture opportunities), `S` be legal edges that do not create a third side or close a box, `T` be number of two-sided boxes, and `L` be the number of undrawn internal edges between two adjacent boxes having at least two and fewer than four sides. `L` is a local chain-exposure proxy, not a full chain decomposition. Define `P = -(5*T+8*L)` if `S=0` and `C=0`, otherwise zero.

| ID | Function | Interpretation |
|---|---|---|
| H1 | `100*D` | Score-only baseline |
| H2 | `100*D+s*40*C` | Adds immediate capture opportunities |
| H3 | `100*D+s*(35*C+2*S+P)` | Safe edges and local chain exposure |
| H4 | `100*D+s*(65*C+S+2*T*(C>0?1:0)+2*P)` | Weighted blend |

These are hand-designed experimental features, not claimed optimal strategies. All four use the same move ordering, depth and terminal utility. Alpha-beta pruning preserves the minimax value. In a fixed seed, randomized root ordering provides reproducible tie selection; paired games reuse seed and swap the heuristic positions. Draws count as half a win for the score rate; win/loss is wins divided by losses (infinite if wins > 0 and no losses). The winner ranking uses score rate, then total box margin, then mean nodes per move.

## Live search tree

Each move generates a minimax trace of the state immediately before the played edge. AI moves use their actual decision search. Human moves are evaluated with the opposing AI's heuristic from the human player's perspective (H4 for Human vs Human). The right panel defaults to the latest move; select earlier moves and root branches to inspect the played edge versus the recommended edge. H and V identify horizontal and vertical edges by one-based row and column. MAX/MIN are defined by the root moving player, not alternating levels; a capture retains the turn. Values marked ≤ or ≥ are alpha-beta bounds. Every legal root move is retained; deeper levels display at most four visited children per recorded node, with omitted/actually pruned sibling counts. The total visited-node count excludes the root, and skipped branches count immediate siblings, not estimated descendant nodes. JSON export contains the retained traces for the current match; save it before starting a new match. The visualization adds tracing overhead, so use the untraced AI tournament for timing comparisons.

## Version 2 correction

The original engine's population-count hexadecimal mask omitted a final F, so its heuristic features and move ordering sometimes undercounted edges. Version 2 corrects the mask and supports 40 edges using an exact JavaScript Number with separate low/high word bit tests. The four evaluation formulas are unchanged. The tournament was rerun with the original protocol; H3 is now the best measured heuristic and the default AI B. The previous files are preserved under `results/legacy-v1/` solely for reference, not as valid v2 experimental evidence. Update any v1 assignment tables, charts, recommendation and code appendix to match v2. Existing local browser match data remain labeled by engine version. The included benchmark is displayed on the experiment page if no local run is saved; run your own tournament and export it for coursework.

## Included measured results

Run performed using Node.js 22.16.0 in the development environment, 3×3 boxes, depth 3, seed 4383, 100 games per matchup. 600 actual games were completed; each heuristic played 300 games. All games on an odd-box board have a winner.

| Heuristic | Wins | Losses | Draws | Win % | W/L |
|---|---:|---:|---:|---:|---:|
| H3 | 177 | 123 | 0 | 59.00 | 1.44 |
| H2 | 159 | 141 | 0 | 53.00 | 1.13 |
| H4 | 146 | 154 | 0 | 48.67 | 0.95 |
| H1 | 118 | 182 | 0 | 39.33 | 0.65 |

H3 leads in this run; this is not proof of general superiority. Search depth, board geometry, starting position and random ties can change rankings. Timing depends on hardware. Re-run under additional seeds or depths for stronger evidence.

Reproduce without npm dependencies (only Node is required for this CLI):

```sh
node scripts/experiment.js 100 3 3 4383
```

Arguments are games per matchup, depth, box-grid size, seed. Results overwrite the three files in `results/`. Timing may differ, but scores and search counts should be reproducible. `npm test` runs engine tests without installing dependencies.

## Project structure

```
client/                  React / Vite application
  src/main.jsx           UI, gameplay controls, result tables
  src/style.css          Responsive light styling
  src/SearchTree.jsx     Real move-by-move search visualization
  src/worker.js          Non-blocking tournament worker
server/index.js          Express / MongoDB API
shared/engine.js         Rules, heuristics, minimax, alpha-beta
shared/experiment.js     Tournament, metrics and CSV serialization
scripts/engine.test.js    Automated engine tests
scripts/experiment.js     Reproducible command-line tournament
results/                  Actual 600-game experiment output
.github/workflows/        GitHub Pages build and deploy workflow
.env.example              Environment configuration template
```

## Verification status

The Node game engine and experiment were executed successfully. JSX was syntax-transpiled using the installed TypeScript parser; JavaScript files were syntax-checked. Full npm installation, Vite production build, browser end-to-end testing, MongoDB connection testing and live deployment could not be performed in the creation environment because npm registry DNS access was unavailable. Run `npm install`, `npm test`, `npm run build` and a browser smoke test before publishing. The project has no npm lockfile yet; a successful `npm install` generates one. Commit that lockfile for more reproducible future builds.

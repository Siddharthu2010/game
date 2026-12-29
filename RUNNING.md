# How to Run — Zero Day: The Signal

A browser game. No backend, no accounts, no database. Everything runs locally.

## Requirements

- **Node.js 20 or newer** (built/tested on Node 26). Check with `node -v`.
- **npm** — comes with Node.

## Quick start (play it)

```bash
cd /Users/siddharthupadhyay/Test/zero-day-the-signal
npm install        # first time only — installs dependencies
npm run dev
```

Then open **http://localhost:5173** in your browser.

- Leave that terminal window open while you play.
- Stop the server with `Ctrl+C`.

## Playing

1. On the start screen, choose an audience (**Kids / Teens / Adults**) — this changes
   the wording of the whole story.
2. Click **Start New Game**.
3. Progress **auto-saves to your browser**. Close the tab anytime; click **Continue**
   on the start screen to resume.
4. Facilitator controls (top bar):
   - **Discussion Pause** — freezes the scene so a group can talk it through.
   - **Settings** — switch audience tier, restart, or export/import your save.

## Production build (optional)

```bash
npm run build      # type-checks + bundles into dist/
npm run preview    # serves the built site at http://localhost:4173
```

## Deploying

`npm run build` produces a static **`dist/`** folder. Upload it to any static host —
Netlify, Vercel, GitHub Pages, S3, or a plain folder on a web server. There is no
server-side code and no environment configuration.

## Troubleshooting

| Problem | Fix |
|---|---|
| Port 5173 already in use | `npm run dev -- --port 3000` (then open http://localhost:3000) |
| Blank or stuck screen | Hard-refresh (`Cmd+Shift+R`), or clear the site's localStorage and reload |
| Dependencies look broken | `rm -rf node_modules package-lock.json && npm install` |
| Want a clean slate | Settings → **Restart game** (clears the save) |

## Scripts cheat-sheet

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload (localhost:5173) |
| `npm run build` | Type-check + production build → `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Lint with oxlint |

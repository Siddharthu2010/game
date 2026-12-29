# Zero Day: The Signal

An interactive detective story that teaches **online security, AI safety, and digital
privacy**. Players protect the *City Youth Innovation Showcase* from a hacker called
**Proxy** across 6 episodes / 3 parts, with three live score meters, branching
consequences, and hands-on mini-games.

Runs entirely in the browser — **no backend, no accounts**. Progress auto-saves to
`localStorage`.

> ✅ **The full game is built and playable** — all 6 episodes, all 11 mini-games, the
> ending + "Proxy's Playbook" recap, audience tiers, and Discussion Pause. Verified
> end-to-end with a clean production build and zero console errors. The original blueprint
> is in **[`PLAN.md`](./PLAN.md)** and the parallel-build plan in
> **[`ORCHESTRATION.md`](./ORCHESTRATION.md)**.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build -> dist/
npm run preview    # serve the built site locally
```

## What's in the box

| Area | Status |
|---|---|
| Shared types / contracts (`src/types`) | ✅ |
| State store (`src/store/gameStore.ts`) | ✅ |
| Pure engine (effects, conditions, endings, graph) | ✅ |
| Utils (storage, score, password strength, format, text) | ✅ |
| Story engine + all 6 episodes | ✅ playable start → finish |
| All 11 mini-games | ✅ |
| Layout / HUD / narrative / scene components | ✅ |
| Shell screens (start / settings / pause / ending / playbook) | ✅ |
| Three live meters + branching consequences + flags | ✅ |
| Audience tiers (kids / teens / adults) + Discussion Pause | ✅ |

## Architecture (short version)

- **One store** (`useGameStore`) is the only place state mutates. Components call actions.
- **Story is data**: `src/content/episode*.ts` export `{ meta, nodes }`; `content/index.ts`
  merges them into a graph the engine walks.
- **Mini-games** are components that receive `MiniGameProps` and call `onComplete(result)`;
  the node's success/partial/fail effects are applied by the store.
- **Consequences** live in `flags`; later scenes and the ending read them.

See [`PLAN.md`](./PLAN.md) §4 for the full diagram and §7 for every file's methods/returns.

## Deploy

`npm run build` emits a static `dist/` (relative `base` is already set). Upload it to any
static host — Netlify, Vercel, GitHub Pages, S3, or a plain folder.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | `tsc -b` + `vite build` |
| `npm run preview` | Preview the production build |
| `npm run lint` | oxlint |

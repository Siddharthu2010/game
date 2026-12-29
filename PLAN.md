# Zero Day: The Signal — Complete Build Plan & Skeleton

> An interactive detective story that teaches online security, AI safety, and digital
> privacy. Players protect the *City Youth Innovation Showcase* from a hacker called
> **Proxy** across 6 episodes / 3 parts, with three live score meters, branching
> consequences, and hands-on mini-games. Runs entirely in the browser — no backend,
> no accounts, progress auto-saves.

This document is the **single source of truth** for building the project. It is written
so a human — or an orchestrating AI driving up to 8 concurrent subagents — can pick up
any work package and build it without guessing. Section 9 defines the parallel work
packages; `ORCHESTRATION.md` contains ready-to-paste dispatch prompts.

---

## 1. Product summary (what we're building)

- **Format:** single-page web app styled like a laptop/phone "hub" screen.
- **Campaign:** 6 episodes in 3 parts (from the proposal):
  - **Part 1 — Online Security & Defense:** Ep1 *The Vault*, Ep2 *The Bait*.
  - **Part 2 — Artificial Intelligence:** Ep3 *Real or Synthetic?*, Ep4 *The Imposter*.
  - **Part 3 — Privacy & Navigating the Internet:** Ep5 *The Trail*, Ep6 *The Gauntlet*.
- **Three live meters:** `security`, `aiSmarts`, `privacy` (0–100 each), animated in real time.
- **Branching + consequences:** choices apply score deltas and set flags; flags gate later
  scenes and feed the personalized recap.
- **Mini-games:** password forge, hover-to-peek URL X-Ray, recovery checklist,
  disinformation desk, AI task sort, bot wall, scammer chat, photo redaction, cookie
  triage, OSINT board, 5-channel gauntlet.
- **Audience tiers:** the same story re-words for `kids` / `teens` / `adults`.
- **Discussion Pause:** a facilitator switch freezes the scene for group discussion.
- **Endings:** `clean-sweep` / `solid-defense` / `scrappy-recovery` / `hard-lesson`, plus
  **Proxy's Playbook** (a timeline of the player's choices).
- **Persistence:** `localStorage`, auto-saved. No server.

---

## 2. Tech stack & why

| Concern | Choice | Why |
|---|---|---|
| Build/dev | **Vite 8** | Instant HMR on localhost; `vite build` emits a static `dist/`. |
| UI | **React 19 + TypeScript 7** | Component model fits many small interactive beats; types keep 8 parallel agents in sync. |
| Styling | **Tailwind CSS 4** (`@tailwindcss/vite`) | Utility classes make the device/HUD look fast to build; no CSS files to juggle. |
| State | **Zustand 5** | One tiny global store for scores/flags/progress; no provider boilerplate. |
| Persistence | **localStorage** | Matches "no accounts, progress saves automatically." |
| Lint | **oxlint** (scaffold default) | Fast; not on the critical path. |

**Why this is easy to test locally AND deployable:** `npm run dev` serves on localhost;
`npm run build` produces `dist/` (a plain static folder) you can drop on Netlify,
Vercel, GitHub Pages, S3, or any static host. `vite.config.ts` sets `base: './'` so the
build works from any subpath.

---

## 3. Run & deploy

```bash
# develop (localhost)
npm install
npm run dev        # http://localhost:5173

# type-check + production build
npm run build      # outputs dist/

# preview the built site locally
npm run preview
```

**Deploy:** upload `dist/` to any static host. For GitHub Pages project sites the
relative `base` already works; for a custom domain use `base: '/'`.

---

## 4. Architecture at a glance

```
                      ┌────────────────────────────────────────────┐
                      │                 App.tsx                     │
                      │  routes: Start / Playing / Ending (+pause)  │
                      └───────────────┬────────────────────────────┘
                                      │ reads
        ┌─────────────────────────────┼─────────────────────────────┐
        │                             │                             │
   ┌────▼─────┐               ┌───────▼────────┐             ┌──────▼───────┐
   │  Layout   │               │  SceneRenderer │             │     HUD      │
   │ Frame/Bar │               │ (node.kind ->  │             │ ScoreBars /  │
   │           │               │  component)    │             │ Progress     │
   └───────────┘               └───────┬────────┘             └──────▲───────┘
                                       │ renders                     │ reads scores
                    ┌──────────────────┼──────────────────┐          │
               ┌────▼────┐        ┌─────▼─────┐     ┌──────▼─────┐   │
               │Narrative│        │MiniGameHost│    │  Choices   │   │
               │components        │ -> registry│    │ (ChoiceList)│  │
               └─────────┘        └─────┬─────┘     └──────▲─────┘   │
                                        │ onComplete       │ choose  │
                                        └────────┬─────────┴─────────┤
                                                 ▼                    │
                                     ┌──────────────────────┐         │
                                     │     useGameStore     │─────────┘
                                     │ (Zustand: scores,    │
                                     │  flags, history,     │
                                     │  currentNodeId, ...) │
                                     └──────────┬───────────┘
                                                │ applyEffects / enterNode / save
                              ┌─────────────────┼─────────────────┐
                        ┌─────▼─────┐     ┌─────▼─────┐     ┌─────▼─────┐
                        │  engine/  │     │ content/  │     │  utils/   │
                        │ effects,  │     │ storyGraph│     │ storage,  │
                        │ conditions│     │ (nodes)   │     │ password, │
                        │ endings,  │     └───────────┘     │ score, ...│
                        │ storyEngine│                      └───────────┘
                        └───────────┘
```

**Golden rules (keep 8 agents from colliding):**
1. Only `store/gameStore.ts` mutates state. Components call actions; they never `set` directly.
2. `types/index.ts` is the contract. No one redefines a shared type.
3. Story lives in `content/` as data; the engine is pure logic. Content never imports React.
4. Mini-games are pure-ish components: they receive `MiniGameProps` and call `onComplete`.
   They never touch the store directly.

---

## 5. The shared contracts (`src/types/index.ts`)

Everything codes against these. Key members:

- `AudienceTier = 'kids' | 'teens' | 'adults'`
- `LocalizedText { default; kids?; teens?; adults? }`, `Text = string | LocalizedText`
- `ScoreKey = 'security' | 'aiSmarts' | 'privacy'`, `Scores`
- `GameFlags` — declared consequence flags + an index signature for ad-hoc flags
- `Effect = {type:'score',key,delta} | {type:'flag',key,value} | {type:'heal',key,to}`
- `Condition` — `flag | scoreAtLeast | scoreAtMost | and | or | not`
- Story nodes: `NarrationNode | DialogueNode | AlertNode | ChoiceNode | MiniGameNode |
  CliffhangerNode | ResolutionNode` (union `StoryNode`), keyed by `NodeKind`
- `MiniGameId` (11 ids), `MiniGameResult { outcome; score01; details? }`,
  `MiniGameProps<TData> { data; timerSeconds?; paused; onComplete }`
- `EndingId`, `Ending`, `ChoiceRecord`, `PlaybookEntry`
- `GameSaveState` + `SAVE_VERSION`, helpers `emptyFlags()`, `defaultScores()`

---

## 6. Directory structure

```
zero-day-the-signal/
├── index.html                     # root HTML, mounts /src/main.tsx
├── vite.config.ts                 # react + tailwind plugins, base './'
├── package.json
├── tsconfig*.json
└── src/
    ├── main.tsx                   # React root
    ├── App.tsx                    # screen router (start/playing/ending)
    ├── index.css                  # Tailwind import + theme tokens/animations
    ├── types/index.ts             # ★ shared contracts (the constitution)
    ├── utils/
    │   ├── storage.ts             # safe localStorage load/save/clear/hasSave
    │   ├── score.ts               # clamp, deltas, totals, colors, labels
    │   ├── format.ts              # countdown / crack-time / clock formatting
    │   ├── id.ts                  # uid()
    │   ├── password.ts            # analyzePassword() strength + crack model
    │   └── text.ts                # resolveText(), TIER_INFO
    ├── engine/
    │   ├── effects.ts             # applyEffects() pure reducer
    │   ├── conditions.ts          # evaluateCondition(), filterChoices()
    │   ├── endings.ts             # ENDINGS, resolveEnding(), getEnding()
    │   └── storyEngine.ts         # getNode, getNextNodeId, buildGraph, validateGraph
    ├── store/
    │   └── gameStore.ts           # ★ Zustand store (the only mutable state)
    ├── content/
    │   ├── cast.ts                # SPEAKERS metadata
    │   ├── vocabulary.ts          # GLOSSARY (tier-aware concept phrasing)
    │   ├── minigameData.ts        # typed mini-game data + registry
    │   ├── episode1.ts … episode6.ts   # story node arrays + meta
    │   └── index.ts               # assembles + validates storyGraph
    ├── hooks/
    │   ├── useStory.ts            # current node + bound actions
    │   ├── useVocabulary.ts       # tier-bound t() resolver
    │   ├── useCountdown.ts        # pausable timer
    │   └── useAutoSave.ts         # beforeunload/visibility save safety net
    ├── components/
    │   ├── layout/                # DeviceFrame, ScreenChrome, TopBar
    │   ├── hud/                   # ScoreBar, ScoreBars, ProgressTrack, EpisodeIndicator
    │   ├── narrative/             # SpeakerTag, DialogueBox, NarrationPanel,
    │   │                          # SecurityAlertBanner, CliffhangerCard,
    │   │                          # ChoiceButton, ChoiceList
    │   ├── scene/SceneRenderer.tsx# node.kind -> component dispatch
    │   └── shell/                 # StartScreen, SettingsPanel,
    │                              # DiscussionPauseOverlay, EndingScreen, ProxyPlaybook
    └── minigames/
        ├── index.ts               # MINIGAME_REGISTRY (id -> component)
        ├── MiniGameHost.tsx       # node -> component bridge
        ├── PasswordForge.tsx      # ★ fully implemented reference
        └── UrlXRay.tsx … GauntletFinale.tsx   # 10 more (stubs -> WP-3/4/5)
```

---

## 7. File-by-file specification

Signatures below match the implemented skeleton. **★ = implemented & working.**
**[WP-x] = owned by work package x (stub or to be fleshed out).**

### 7.1 `src/types/index.ts` ★
Pure type contracts + two factory helpers. No runtime logic besides:
- `emptyFlags(): GameFlags` — returns all declared flags at their neutral values.
- `defaultScores(): Scores` — `{ security: 50, aiSmarts: 50, privacy: 50 }`.

### 7.2 Utilities (`src/utils/`)

**`storage.ts` ★**
- `loadSave(): GameSaveState | null` — read+parse+`migrate`; `null` if absent/corrupt.
- `writeSave(state): boolean` — persist; `false` on quota/private-mode failure.
- `clearSave(): void` — remove the save key (`zd:save`).
- `hasSave(): boolean` — whether a usable save exists (drives the Continue button).

**`score.ts` ★**
- `clamp(n, min=0, max=100): number`
- `applyDelta(current, delta): number` — add + clamp.
- `totalScore(scores): number` — sum of the three (0–300).
- `scoreToFraction(value): number`, `scoreColor(key): string`, `scoreLabel(value): string`
- `SCORE_KEYS: readonly ScoreKey[]`, `SCORE_LABELS: Record<ScoreKey,string>`

**`format.ts` ★**
- `formatCountdown(seconds): string` — `M:SS`.
- `formatCrackTime(seconds): string` — punchy label ("3 minutes", "centuries", "forever").
- `formatClock(timestamp): string`, `truncate(text, max): string`

**`id.ts` ★** — `uid(prefix='id'): string`

**`password.ts` ★**
- `analyzePassword(password): PasswordAnalysis` — returns `{ length, charsetSize,
  entropyBits, crackSeconds, crackLabel, strength, feedback[], reusedPattern }`.
  Dictionary/reuse penalties force the leaked `Oakridge2026!` pattern to "under 3 minutes."
- `looksLikeReusedVariant(password): boolean`
- `type PasswordStrength`, `interface PasswordAnalysis`

**`text.ts` ★**
- `resolveText(text: Text, tier): string` — tier-aware string resolution with fallbacks.
- `TIER_INFO: Record<AudienceTier, { label; blurb }>`

### 7.3 Engine (`src/engine/`) — pure, no React

**`effects.ts` ★**
- `applyEffects(scores, flags, effects?): { scores; flags }` — pure reducer. Handles
  `score` (delta+clamp), `heal` (set), `flag` (set; `flaggedScamEmails` increments).

**`conditions.ts` ★**
- `evaluateCondition(condition, scores, flags): boolean`
- `filterChoices(choices, scores, flags): T[]` — keep choices whose `condition` passes.

**`endings.ts` ★**
- `ENDINGS: readonly Ending[]` — ranked best→worst with `minTotal` thresholds.
- `resolveEnding(scores, flags): EndingId` — total-score rank, downgraded to
  `hard-lesson` on fatal flags (e.g. `readVerificationCode`).
- `getEnding(id): Ending`

**`storyEngine.ts` ★**
- `getNode(graph, id): StoryNode | undefined`
- `getNextNodeId(node): string | null` — successor for linear nodes.
- `isTerminal(node): boolean`
- `getEpisodeMeta(graph, episode)`, `getEpisodeEntry(graph, episode)`
- `validateGraph(graph): string[]` — dev integrity check (broken `next`/`goto`).
- `buildGraph(episodes): StoryGraph` — merges per-episode `{meta, nodes}` into one graph.

### 7.4 Store (`src/store/gameStore.ts`) ★
Zustand store extending `GameSaveState` with a runtime `discussionPaused`. Actions:

| Action | Signature | What it does |
|---|---|---|
| `newGame` | `(tier: AudienceTier) => void` | Clear save, reset state, enter start node. |
| `load` | `() => boolean` | Restore a save; `false` if none. |
| `resetGame` | `() => void` | Clear + return to unstarted. |
| `enterNode` | `(nodeId: string) => void` | Set current node, apply its inline effects, save. |
| `advance` | `() => void` | Move to `next`; `resolution` → `finishGame`. |
| `choose` | `(choiceId: string) => void` | Apply choice effects, record it, `enterNode(goto)`. |
| `completeMiniGame` | `(result: MiniGameResult) => void` | Apply success/partial/fail effects, record, advance. |
| `applyEffectsTo` | `(effects?: Effect[]) => void` | Apply an ad-hoc effect batch. |
| `adjustScore` | `(key: ScoreKey, delta: number) => void` | Direct clamped score edit. |
| `setFlag` | `(key, value) => void` | Direct flag set (counter-aware). |
| `setAudienceTier` | `(tier) => void` | Change wording tier + save. |
| `setDiscussionPaused` | `(paused: boolean) => void` | Toggle facilitator pause (not persisted). |
| `finishGame` | `() => void` | Compute + store the ending, mark completed. |
| `save` / `exportSave` / `importSave` | — | Persistence helpers. |

Selectors/helpers exported: `getCurrentNode()`, `selectTotal(scores)`.

### 7.5 Content (`src/content/`)

- **`cast.ts` ★** — `SPEAKERS: Record<SpeakerId, Speaker>`, `getSpeaker(id)`.
- **`vocabulary.ts` ★** — `GLOSSARY` (tier-aware concept text), `concept(key, tier)`.
- **`minigameData.ts` ★** — typed data shapes (`PasswordForgeData`, `UrlXRayData`, …),
  `MINIGAME_DATA` registry, `getMiniGameData(dataId)`.
- **`episode1.ts` ★** — the reference episode (cold open → alert → password forge →
  sharing dilemma → MFA → cliffhanger). **Copy this pattern for Ep2–6.**
- **`episode2.ts … episode6.ts` [WP-6]** — currently minimal navigable stubs; WP-6
  expands them to the full scripts (all scenes from the proposal).
- **`index.ts` ★** — assembles `EPISODES` → `storyGraph`, runs `validateGraph` in dev.

### 7.6 Hooks (`src/hooks/`)

- **`useStory.ts` ★** → `{ node, episode, advance, choose, completeMiniGame }`.
- **`useVocabulary.ts` ★** → `{ tier, t }` where `t(text)` resolves for the active tier.
- **`useCountdown.ts` ★** → `{ remaining, expired, reset }`; pausable timer.
- **`useAutoSave.ts` ★** — saves on `beforeunload` / tab hide (safety net).

### 7.7 Components

**Layout (`components/layout/`) ★**
- `DeviceFrame({children, variant?})` — device chrome/bezel.
- `ScreenChrome({topBar?, children})` — sticky bar + scroll region.
- `TopBar({onOpenSettings, onTogglePause, paused})` — episode/clock + controls.

**HUD (`components/hud/`) ★**
- `ScoreBar({scoreKey, value})` — one animated meter.
- `ScoreBars()` — all three + total.
- `ProgressTrack()` — 6-dot campaign tracker.
- `EpisodeIndicator()` — "Episode X of 6" + subtitle.

**Narrative (`components/narrative/`) ★**
- `SpeakerTag({speakerId})`, `DialogueBox({lines})`, `NarrationPanel({text,onContinue})`,
  `SecurityAlertBanner({banner,severity?})`, `CliffhangerCard({text,onContinue})`,
  `ChoiceButton({choice,onSelect})`, `ChoiceList({prompt,choices})`.

**Scene (`components/scene/SceneRenderer.tsx`) ★**
- Dispatches `node.kind` → the right component; wires `advance`/`finishGame`.

**Mini-games (`minigames/`)**
- `index.ts` ★ — `MINIGAME_REGISTRY: Record<MiniGameId, ComponentType<MiniGameProps>>`.
- `MiniGameHost.tsx` ★ — resolves data + pause, forwards `onComplete` → `completeMiniGame`.
- `PasswordForge.tsx` ★ — **the reference implementation** (see §8 for the pattern).
- `UrlXRay`, `RecoveryChecklist`, `DisinformationDesk`, `AITaskSort`, `BotWall` **[WP-3/4]**
- `ScammerChat`, `PhotoRedaction`, `CookieTriage`, `OsintBoard`, `GauntletFinale` **[WP-5]**
  — each currently a stub that reports `success`; WP-3/4/5 replace them with the real
  interactions specified below.

**Shell (`components/shell/`)**
- `StartScreen()` [WP-7], `SettingsPanel({onClose})` [WP-7],
  `DiscussionPauseOverlay({onResume})` [WP-7], `EndingScreen()` [WP-7],
  `ProxyPlaybook()` [WP-7].

### 7.8 Target behavior for each mini-game (what WP-3/4/5 must build)

Each component receives `MiniGameProps<TData>` and calls
`onComplete({ outcome, score01, details? })`. Recommended scoring: `success` when the
player demonstrates the skill, `partial` for near-misses, `fail` for the dangerous choice.

| Mini-game | Core interaction | Success signal |
|---|---|---|
| `password-forge` ★ | Build unique 12+ char passphrases; live crack meter | All accounts strong + unique |
| `url-xray` | Hover reveals real URL; flag scams | Correctly flags all 3 scams, spares the real one |
| `recovery-checklist` | Reorder 4 recovery steps | Correct order |
| `disinformation-desk` | Spot visual/audio/source tells in a fake clip | Finds the tells + cites official source |
| `ai-task-sort` | Sort tasks into Safe / Redact / Never | All tasks bucketed correctly |
| `bot-wall` | Distinguish real reCAPTCHA from "run a command" fake | Closes the fake prompt |
| `scammer-chat` | Timed chat; resist giving the 6-digit code | Uses Pause & Verify (out-of-band) |
| `photo-redaction` | Click to blur PII in 3 photos | Blurs all hidden dangers |
| `cookie-triage` | Toggle off trackers/permissions | Keeps only necessary |
| `osint-board` | Drag public clues to connect a profile | Links the key clues |
| `gauntlet-finale` | 90s, 5 simultaneous threats | Handles all 5 correctly |

---

## 8. How a turn works (data flow)

1. `App` renders `SceneRenderer`, which reads `useStory()` → current `node`.
2. For a **choice**, `ChoiceList` renders options; clicking calls `store.choose(id)`.
3. `choose` runs `applyEffects` (score deltas + flags), appends a `ChoiceRecord`, then
   `enterNode(choice.goto)`.
4. For a **mini-game**, `MiniGameHost` renders the component; on finish it calls
   `store.completeMiniGame(result)`, which applies the node's success/partial/fail
   effects and advances.
5. Every mutation calls `save()` → `localStorage`. `useAutoSave` adds unload safety.
6. Reaching the `resolution` node → `finishGame()` → `resolveEnding()` → `EndingScreen`
   renders the rank + `ProxyPlaybook` (built from `history`).

---

## 9. Parallel work packages (for up to 8 subagents)

**Phase 0 — Foundation (do FIRST, one owner; already implemented in this scaffold).**
Files: `types/`, `utils/`, `engine/`, `store/`, `content/index.ts`, `hooks/`,
`components/layout|hud|narrative|scene`, `minigames/index.ts`, `minigames/MiniGameHost.tsx`,
`minigames/PasswordForge.tsx`, `App.tsx`, config. **Do not let parallel agents edit these.**

After Phase 0 is green, the following run **concurrently** with **disjoint file ownership**:

| WP | Owner builds | Files (owned) | Depends on |
|----|--------------|---------------|------------|
| **WP-1** | Security mini-games | `minigames/UrlXRay.tsx`, `RecoveryChecklist.tsx` | Phase 0 |
| **WP-2** | AI mini-games | `minigames/DisinformationDesk.tsx`, `AITaskSort.tsx`, `BotWall.tsx` | Phase 0 |
| **WP-3** | Scam + privacy mini-games | `minigames/ScammerChat.tsx`, `PhotoRedaction.tsx`, `CookieTriage.tsx` | Phase 0 |
| **WP-4** | OSINT + finale mini-games | `minigames/OsintBoard.tsx`, `GauntletFinale.tsx` | Phase 0 |
| **WP-5** | Shell screens | `components/shell/*.tsx` (5 files) | Phase 0 |
| **WP-6** | Story content | `content/episode1..6.ts` (expand), `content/minigameData.ts` (add data) | Phase 0 |
| **WP-7** | Mini-game data + polish | `content/minigameData.ts` data entries, animations, a11y pass | WP-1..6 |
| **WP-8** | QA + deploy | tests, `README`, deploy config, `validateGraph` CI | all |

**Collision rules for the orchestrator:**
- Each subagent writes ONLY its owned files. No two WPs share a file.
- `content/minigameData.ts` is owned by WP-6; other WPs that need data should request it
  or add entries via a clearly-marked append (avoid concurrent edits — sequence WP-6 first
  if data is a blocker).
- All WPs import only from `types/`, `utils/`, `hooks/`, `store/`, `engine/` (read-only).
- Run `npx tsc -b` after each WP; the build must stay green.

**Suggested 8-agent split:** WP-1, WP-2, WP-3, WP-4, WP-5, WP-6 as six concurrent agents;
then WP-7 (integration/polish) and WP-8 (QA/deploy) once the first wave lands.

---

## 10. Testing & QA plan

- **Graph integrity:** `validateGraph(storyGraph)` runs in dev; add a Node script or a
  `npm run validate` that exits non-zero on problems (WP-8).
- **Unit-testable pure modules:** `utils/*`, `engine/*` (effects, conditions, endings,
  password, score) — no DOM needed. Add Vitest if desired (WP-8).
- **Smoke path:** start → Ep1 password forge → sharing choice → MFA → through to an ending.
- **Manual:** Discussion Pause freezes timers; reload mid-game resumes; tier switch re-words.

## 11. Deployment checklist

1. `npm run build` → green `dist/`.
2. Host `dist/` (Netlify/Vercel/Pages/S3). Set `base` appropriately.
3. Verify on a phone (responsive `DeviceFrame`).
4. Confirm `localStorage` works (no private-mode crash) — `storage.ts` already guards.

---

*See `ORCHESTRATION.md` for copy-paste subagent dispatch prompts and the file-ownership
matrix.*

# ORCHESTRATION — How to build Zero Day in parallel with up to 8 subagents

This file turns `PLAN.md` into a dispatch plan. It is written for an orchestrating AI
(or a human) that can run **up to 8 subagents concurrently**. Follow the phases and
ownership matrix exactly so parallel agents never edit the same file.

---

## 0. Ground rules for every subagent

Paste this block at the top of every subagent prompt:

```
PROJECT: /Users/siddharthupadhyay/Test/zero-day-the-signal
STACK: React 19 + TypeScript 7 + Vite 8 + Tailwind CSS 4 + Zustand 5.

BEFORE WRITING ANYTHING, READ (do not modify):
  - PLAN.md                (the full spec; section 7 = file-by-file)
  - src/types/index.ts     (the shared contracts — the single source of truth)
  - src/store/gameStore.ts (the only place state mutates)
  - src/minigames/PasswordForge.tsx (the reference implementation to mimic)

HARD RULES (build uses tsc with these flags — violations break the build):
  - verbatimModuleSyntax  -> use `import type { ... }` for type-only imports.
  - noUnusedLocals / noUnusedParameters -> no dead code.
  - erasableSyntaxOnly    -> no enums/namespaces; use string unions + `as const`.
  - JSX automatic runtime -> never `import React`.
  - Only create/edit the files you are told you own. Touch nothing else.
  - Style with Tailwind utilities + the CSS vars in src/index.css.
  - Verify with: cd <PROJECT> && npx tsc -b --pretty false
    Fix errors in YOUR files. Ignore errors in files you don't own.

REPORT BACK: one line per file created + the tsc output filtered to your files.
```

---

## 1. Phase order (dependencies)

```
PHASE 0  Foundation  (ALREADY DONE in this scaffold — do not rebuild)
   └─ types/, utils/, engine/, store/, content/index.ts, hooks/,
      components/{layout,hud,narrative,scene}, minigames/{index,MiniGameHost,PasswordForge},
      App.tsx, configs.  -> build is green; `npm run dev` works.

PHASE 1  Run these CONCURRENTLY (disjoint file ownership):
   WP-1  Security mini-games        WP-5  Shell screens
   WP-2  AI mini-games              WP-6  Story content (Episodes 1–6)
   WP-3  Scam + privacy mini-games  WP-7  Mini-game data + animations
   WP-4  OSINT + finale mini-games

PHASE 2  After Phase 1 lands:
   WP-8  Integration, QA, tests, deploy config
```

> Note: WP-7 touches `content/minigameData.ts`. To avoid a write conflict, either run
> WP-7 **after** WP-6 (which also owns that file), or have WP-6 own the file entirely and
> WP-7 only add data entries in a single appended block. Simplest: fold WP-7's data work
> into WP-6 and give WP-7 the animations/a11y polish only.

---

## 2. File-ownership matrix (no two agents share a file)

| Work package | Owned files (create/edit ONLY these) |
|---|---|
| **WP-1** | `src/minigames/UrlXRay.tsx`, `src/minigames/RecoveryChecklist.tsx` |
| **WP-2** | `src/minigames/DisinformationDesk.tsx`, `src/minigames/AITaskSort.tsx`, `src/minigames/BotWall.tsx` |
| **WP-3** | `src/minigames/ScammerChat.tsx`, `src/minigames/PhotoRedaction.tsx`, `src/minigames/CookieTriage.tsx` |
| **WP-4** | `src/minigames/OsintBoard.tsx`, `src/minigames/GauntletFinale.tsx` |
| **WP-5** | `src/components/shell/StartScreen.tsx`, `SettingsPanel.tsx`, `DiscussionPauseOverlay.tsx`, `EndingScreen.tsx`, `ProxyPlaybook.tsx` |
| **WP-6** | `src/content/episode1.ts` … `episode6.ts`, `src/content/minigameData.ts` |
| **WP-7** | `src/index.css` (animations), `src/components/hud/*` (polish only) |
| **WP-8** | `README.md`, `scripts/validate-graph.*` (new), CI/deploy files |

**Read-only for everyone:** `src/types/`, `src/utils/`, `src/engine/`, `src/store/`,
`src/hooks/`, `src/content/index.ts`, `src/content/cast.ts`, `src/content/vocabulary.ts`,
`src/components/{layout,narrative,scene}/`, `src/minigames/{index.ts,MiniGameHost.tsx,PasswordForge.tsx}`,
`src/App.tsx`, all config.

---

## 3. Copy-paste subagent prompts

### WP-1 — Security mini-games
```
<GROUND RULES BLOCK>

You own: src/minigames/UrlXRay.tsx and src/minigames/RecoveryChecklist.tsx.
Both currently exist as stubs; replace them with real interactions. Keep the default
export name and the `MiniGameProps` contract.

1) UrlXRay (Episode 2 "Inbox & Ad Sweep"):
   - data: UrlXRayData (see content/minigameData.ts 'ep2-url-xray'): items with
     display, source?, realUrl, isScam, tell.
   - Interaction: render each item as a card. On HOVER (and focus), reveal `realUrl`
     ("X-Ray"). Provide two buttons per item: "Safe" and "Scam".
   - Scoring: success if every item is classified correctly; fail if any scam is marked
     safe; partial otherwise. After submitting, reveal each item's `tell`.
   - Call onComplete({ outcome, score01, details:{ correct, total } }).

2) RecoveryChecklist (Episode 2 "Damage Control"):
   - data: RecoveryChecklistData { correctOrder: string[]; options: string[] }.
   - Interaction: show `options` as a list the player reorders (up/down buttons or
     drag). Compare to correctOrder.
   - Scoring: success if order matches; partial if >= half in place; fail otherwise.
   - Call onComplete accordingly.

Acceptance: tsc -b clean for your two files; both are keyboard accessible; paused prop
disables input.
```

### WP-2 — AI mini-games
```
<GROUND RULES BLOCK>

You own: src/minigames/DisinformationDesk.tsx, AITaskSort.tsx, BotWall.tsx (replace stubs).

1) DisinformationDesk (Ep 3): show a "viral clip" vs "official source" side by side.
   Present a list of clue toggles (visual/audio/source). data: DisinformationDeskData
   { clues?: string[] }. Success when the player identifies the AI tells AND checks the
   official source. onComplete with outcome + score01.

2) AITaskSort (Ep 3): data AITaskSortData { tasks?: {id,label,bucket:'safe'|'redact'|'never'}[] }.
   Drag/click each task into three buckets: Safe, Redact-First, Never Use AI.
   Success = all correct. Set flag via effects is handled by the node; you just report outcome.

3) BotWall (Ep 3): data BotWallData { prompts?: {id,label,isFake}[] }.
   Show two "Verify you're human" prompts; the player must identify/close the FAKE one
   (the "press Win+R and paste a command" pop-up). Success = closes the fake, keeps the real.

Acceptance: tsc clean; accessible; paused disables input.
```

### WP-3 — Scam + privacy mini-games
```
<GROUND RULES BLOCK>

You own: src/minigames/ScammerChat.tsx, PhotoRedaction.tsx, CookieTriage.tsx (replace stubs).

1) ScammerChat (Ep 4): data ScammerChatData { script?, countdownSeconds? }. Use the
   useCountdown hook with props.timerSeconds. Render a chat/call transcript; offer reply
   options including the safe "Pause & Verify" (out-of-band) choice. Reading/giving the
   6-digit code = fail (this sets readVerificationCode via node effects). Pausing the
   timer when props.paused is true.

2) PhotoRedaction (Ep 5): data PhotoRedactionData { photos?: {id,label,targets:[{id,x,y,w,h}]}[] }.
   Render a photo placeholder with absolutely-positioned "private" regions; the player
   clicks to blur each. Success = all targets blurred. (Use colored boxes as stand-ins for
   a real image; keep it dependency-free.)

3) CookieTriage (Ep 5): data CookieTriageData { items?: {id,label,necessary}[] }.
   Toggles for cookies/permissions. Success = all non-necessary turned OFF and necessary
   kept ON.

Acceptance: tsc clean; timers honor paused; accessible.
```

### WP-4 — OSINT + finale mini-games
```
<GROUND RULES BLOCK>

You own: src/minigames/OsintBoard.tsx, GauntletFinale.tsx (replace stubs).

1) OsintBoard (Ep 5 "Think Like Proxy"): data OsintBoardData { clues?: {id,label,linksTo}[] }.
   A corkboard where the player drags public clue snippets to connect them (e.g., birthday
   post + pet hashtag -> security question). Success = forms the key connections.
   A simple click-to-link is acceptable if drag is complex.

2) GauntletFinale (Ep 6): data GauntletFinaleData { threats?, seconds? }. Use
   props.timerSeconds (90). Five threats fire across "channels" (email/DM/pop-up/feed/app).
   For each, the player picks the correct action (Report / Verify Out-of-Band / Close /
   Flag / Reject). Score by correct count. Honor props.paused (freeze the countdown).

Acceptance: tsc clean; countdown works; accessible.
```

### WP-5 — Shell screens
```
<GROUND RULES BLOCK>

You own the 5 files in src/components/shell/ (replace stubs): StartScreen, SettingsPanel,
DiscussionPauseOverlay, EndingScreen, ProxyPlaybook. Use NAMED exports. Read
src/store/gameStore.ts, src/engine/endings.ts, src/utils/text.ts, src/utils/storage.ts.

- StartScreen: title + premise, audience-tier picker (kids/teens/adults via TIER_INFO),
  "Start New Game" -> newGame(tier), "Continue" (disabled unless hasSave()) -> load().
- SettingsPanel({onClose}): modal; tier buttons -> setAudienceTier; "Restart" -> resetGame;
  "Export save" -> exportSave() + clipboard (try/catch); textarea + "Import" -> importSave.
- DiscussionPauseOverlay({onResume}): full-screen overlay + Resume button.
- EndingScreen: guard on ending; getEnding(ending) title/blurb via useVocabulary t();
  show <ScoreBars/>; render <ProxyPlaybook/>; "Play again" -> resetGame().
- ProxyPlaybook: timeline from store.history (safe -> green, unsafe -> red).

Acceptance: tsc clean; all five render without console errors.
```

### WP-6 — Story content
```
<GROUND RULES BLOCK>

You own: src/content/episode1.ts … episode6.ts and src/content/minigameData.ts.
Expand the minimal stub episodes into the FULL scripts from the proposal (see PLAN.md §1
and the original PDF). Follow episode1.ts as the pattern:
  - Each episode exports { meta: EpisodeMeta, nodes: StoryNode[] }.
  - Unique node ids prefixed ep<N>-; chain with next/goto; end each episode with a
    cliffhanger pointing at the next episode's entryNode (Ep6 ends in a 'resolution' node).
  - Use choices with safe/unsafe options + effects (score deltas + flags), and minigame
    nodes referencing the right MiniGameId + dataId.
  - Add tier-aware LocalizedText where wording should change for kids/teens/adults.
In minigameData.ts add the data entries each mini-game needs (ep2-url-xray exists; add
recovery, disinfo, ai-sort, bot-wall, scammer, redaction, cookies, osint, gauntlet).

Do NOT change node `id`s that other files reference without updating references; the graph
validator (content/index.ts) will catch broken links in dev.

Acceptance: `npm run dev` shows no "[ZeroDay] story graph has problems" warnings; tsc clean.
```

### WP-7 — Polish (animations + a11y)
```
<GROUND RULES BLOCK>

You own: src/index.css (add keyframes/animation utilities) and may polish
src/components/hud/* (ScoreBar animation, ProgressTrack). Do not change component prop
signatures. Add: a shield/success animation for MFA, a smooth bar transition, reduced-motion
support (@media (prefers-reduced-motion)), and focus-visible outlines. Keep Tailwind v4
syntax (@import "tailwindcss" stays at top).

Acceptance: tsc clean; animations respect prefers-reduced-motion.
```

### WP-8 — Integration, QA, deploy
```
<GROUND RULES BLOCK>

You own: README.md, a new scripts/validate-graph script, and deploy config.
1) Add `npm run validate` that imports the story graph and runs validateGraph, exiting
   non-zero on problems (Node + tsx, or a small vite-node script).
2) Write a Vitest setup (optional) with unit tests for utils/password.ts, engine/effects.ts,
   engine/conditions.ts, engine/endings.ts (pure, no DOM).
3) README: what it is, how to run (dev/build/preview), how to deploy (static host), the
   work-package map, and the audience-tier feature.
4) Confirm `npm run build` is green and `dist/` can be served.

Acceptance: `npm run validate` passes; `npm run build` green; README accurate.
```

---

## 4. Integration checklist (after Phase 1)

1. `npm install` (if new deps from WP-8).
2. `npx tsc -b` → must be clean.
3. `npm run dev` → no console errors; click through Ep1 → Ep6.
4. `npm run build` → green `dist/`.
5. Play on a phone viewport (responsive `DeviceFrame`).
6. Reload mid-game → progress resumes (localStorage).
7. Switch audience tier in Settings → wording changes.
8. Toggle Discussion Pause → timers freeze.

## 5. Scaling to exactly 8 agents

If you have 8 slots: run WP-1, WP-2, WP-3, WP-4, WP-5, WP-6 concurrently (6 agents), then
WP-7 and WP-8 as the final wave. If a mini-game WP finishes early, it can pick up a slice
of WP-6 content. Never assign two agents the same file (see matrix).

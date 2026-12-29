# Zero Day: The Signal — RPG Rebuild Plan

Turning the text/card game into a **2D top-down pixel-art RPG** set inside Oakridge
Community Center. You walk around, talk to people, sit at computers, and the security
lessons happen *inside the world* instead of on cards.

**Status:** in progress. Scope of this build = **Vertical Slice** (below).

---

## 1. Decisions (locked)

| Concern | Choice | Why |
|---|---|---|
| Renderer | **Custom Canvas 2D** inside the existing React app | No new dependency. Pixel-perfect control. Overlays stay React, so Discussion Pause / audience tiers / autosave keep working untouched. |
| Tile grid | **32×32** | Room for furniture detail and readable computer sprites. Stardew-density. Hard to change later, so locked up front. |
| Art | **Parametric code-drawn**, Kenney CC0 for UI glyphs only | No license risk, and it is the only route that actually contains office furniture and computers. Style mismatch becomes impossible by construction. |
| Scope | **Main Lobby + Episode 1** end to end | Proves the concept before spending on five more rooms. |
| Existing code | **Keep `engine/`, `store/`, `content/`, `utils/`**; replace the presentation layer | Six episodes of tier-aware script and the whole rules engine survive. |

### Why code-drawn art, stated plainly

There is **no free CC0 pack for a modern office interior.** The CC0 shelf is
overwhelmingly fantasy/dungeon (Kenney Roguelike, 0x72 DungeonTileset). The packs that
*do* have contemporary interiors are either not CC0 (LimeZu — usable in a build with
credit, not redistributable) or paid (Imersa Office Pixel Art).

So the world is drawn in code from a single palette. Honest ceiling: this will look
**cohesive, clean and deliberate** — a strong retro game. It will **not** look like
Stardew Valley, which is thousands of hours of hand-tuned sprites. What it *does* fix is
the real failure mode, which is patchwork art that reads as assembled from five sources.

Kenney's **UI Pixel Pack** and **Input Prompts** are used for button frames and WASD
glyphs only. Those are unambiguously CC0 and style-neutral enough not to clash. License
text is kept in `public/licenses/`.

---

## 2. Target file structure

```
src/
├── game/                      ★ NEW — the pixel world, zero React except where noted
│   ├── art/
│   │   ├── palette.ts         ★ THE STYLE CONTRACT. Named slots + shading ramps.
│   │   ├── SpriteBuffer.ts    ★ pixel grid <-> offscreen canvas baking
│   │   ├── primitives.ts      ★ box/outline/dither/shadow/noise on a buffer
│   │   ├── tiles.ts           32x32 floors, walls, doors (mostly procedural)
│   │   ├── props.ts           desks, chairs, monitors, plants, vending, boards
│   │   ├── characters.ts      parametric humanoid -> 4 characters
│   │   └── registry.ts        name -> baked canvas (used by renderer + viewer)
│   ├── core/
│   │   ├── types.ts           ★ Vec2, Rect, RoomDef, InteractableDef, Direction...
│   │   ├── Input.ts           WASD/arrows, E/Space, Esc, touch dpad
│   │   ├── Camera.ts          follow + clamp to room bounds
│   │   ├── Tilemap.ts         collision query + layered render
│   │   ├── Renderer.ts        canvas setup, integer zoom, draw order
│   │   └── GameLoop.ts        fixed-timestep loop, pause-aware
│   ├── world/
│   │   ├── rooms/lobby.ts     the Main Lobby, authored as data
│   │   ├── rooms/index.ts     room registry + door transitions
│   │   ├── entities.ts        Player + NPC behaviour
│   │   └── interactables.ts   terminals, panels, doors, noticeboards
│   ├── effects/
│   │   ├── Alarm.ts           red glitch, screen shake, scanlines
│   │   └── Lighting.ts        tint driven by the episode clock
│   └── GameWorld.ts           owns loop + world state, exposes to React
├── components/world/          ★ NEW — React layer over the canvas
│   ├── GameCanvas.tsx         hosts the canvas + rAF, size/zoom handling
│   ├── WindowChrome.tsx       the in-world 2D window (the signature element)
│   ├── WorldOverlay.tsx       anchored windows, dims world, closes on walk-away
│   ├── RpgDialogueBox.tsx     retro text box, typewriter, speaker colours
│   ├── ObjectiveBanner.tsx    one-line quest tracker
│   ├── AlarmOverlay.tsx       DOM-side alarm flash + vignette
│   └── TouchPad.tsx           on-screen dpad + interact button
├── debug/SpriteViewer.tsx     ★ dev-only: browse/tweak every sprite, no game needed
└── (existing engine/ store/ content/ utils/ minigames/ kept)
```

`★` = foundation, built first and owned centrally. Everything else is parallelisable.

---

## 3. The style contract

`art/palette.ts` is the constitution. Rule: **no sprite, tile, or overlay may invent a
colour.** It must reference a named slot.

- **One pixel scale.** Author at 32×32, integer zoom only, `image-rendering: pixelated`.
- **One outline rule.** 1px dark outline on every silhouette, always the same slot.
- **One shading ramp.** Every material gets a `base / lit / shade / deep` 4-step ramp and
  light always comes from the same direction (top-left).
- **Limited palette** (~24 colours total, shared across every material). A small shared
  palette is what makes unrelated objects read as one place.

### The humanoid template

One rig, four people. `characters.ts` builds head/torso/arms/legs once; a character is
`{ palette, hair, accessory, height }`.

| Character | Palette | Hair | Accessory |
|---|---|---|---|
| You (Lead Coordinator) | security-slate | short | clipboard |
| Maya (Ops Co-Lead) | pink accent | bun | lanyard |
| Devon (Tech & Media) | amber accent | messy | headphones |
| Mrs. Alvarez (Director) | blue accent | bob | cardigan |

**Proxy is never a sprite.** It is a corruption of the world itself — glitch overlay,
scrambled tiles, dead monitors. That is scarier and cheaper.

4 directions × 3 walk frames per character, from one template.

---

## 4. Episode 1 as world beats

The script in `content/episode1.ts` is already written and stays untouched. Only its
*performance* changes.

| Existing node | Becomes |
|---|---|
| `ep1-cold-open` (dialogue) | Spawn in Main Lobby, 6:00 PM. Banner: *"Talk to Maya by the hub terminal."* Walk over, press **E** → RPG text box, existing lines verbatim |
| `ep1-alert` | **Alarm state**: room goes red, screen shake, monitors glitch. Not a banner div |
| `ep1-password-forge` | Interact with the hub terminal → **window opens anchored above the desk sprite**, PasswordForge runs inside the window chrome |
| `ep1-sharing` | Maya walks toward you. The sharing dilemma becomes an in-person conversation with two reply options |
| `ep1-mfa` | Walk to the wall security panel → MFA choice in a window |
| `ep1-cliffhanger` | Walk to the front doors → cliffhanger card → fade |

**The reuse win:** all 11 mini-games stay as they are. They stop being screens and become
apps on in-world computers.

| Mini-game | In the world |
|---|---|
| `password-forge` | Password reset dialog |
| `url-xray` | Email client on the hub terminal |
| `recovery-checklist` | Incident ticket on Devon's rig |
| `disinformation-desk` | Video player + browser tabs |
| `ai-task-sort` | The chatbot tab Devon left open |
| `bot-wall` | Two pop-ups fighting on the ticketing page |
| `scammer-chat` | Phone + chat widget, in-world ringing |
| `photo-redaction` | Photo editor on Maya's laptop |
| `cookie-triage` | Browser privacy settings |
| `osint-board` | The breakroom corkboard |
| `gauntlet-finale` | Five windows fighting for the screen |

---

## 5. Save schema

`SAVE_VERSION` goes **1 → 2**, adding:

```ts
roomId: string
playerX: number        // world pixels
playerY: number
facing: Direction
visitedRooms: string[]
interactableStates: Record<string, string>
codexUnlocked: string[]
```

**Old v1 saves are discarded, not migrated.** A text game has no position to migrate
from. `migrate()` in `utils/storage.ts` returns `null` for `version !== 2`, which already
disables Continue.

---

## 6. Build order

### Phase A — Foundation (central, blocking)
`palette.ts`, `SpriteBuffer.ts`, `primitives.ts`, `core/types.ts`, plus the dev sprite
viewer. Nothing parallel can start until the palette and shared types are frozen.

### Phase B — Parallel (disjoint files)
| Agent | Owns |
|---|---|
| **Art** | `art/tiles.ts`, `art/props.ts`, `art/characters.ts`, `art/registry.ts` |
| **Engine** | `core/Input.ts`, `core/Camera.ts`, `core/Tilemap.ts`, `core/Renderer.ts`, `core/GameLoop.ts`, `effects/*` |
| **UI** | `components/world/*`, `debug/SpriteViewer.tsx` |

No two agents share a file. Everyone imports `palette.ts` + `core/types.ts` read-only.

### Phase C — Integration (central)
`world/rooms/lobby.ts`, `world/entities.ts`, `world/interactables.ts`, `GameWorld.ts`,
save v2. Wires art + engine + UI together.

### Phase D — Episode 1 wiring (central)
Map the six nodes onto world beats. Objective/flags/alarm sequencing. Playtest.

### Phase E — Verification
`npx tsc -b` clean · `npm run build` green · `npm run dev` with zero console errors ·
full Episode 1 click-through · Discussion Pause freezes the world · tier switch re-words
· reload mid-episode resumes at the right position.

---

## 7. Ground rules for every agent

```
STACK: React 19 + TS 7 + Vite 8 + Tailwind 4 + Zustand 5. Canvas 2D, no game framework.

HARD TS RULES (violations break the build):
  - verbatimModuleSyntax  -> `import type { ... }` for type-only imports
  - noUnusedLocals / noUnusedParameters -> zero dead code
  - erasableSyntaxOnly    -> no enums/namespaces; string unions + `as const`
  - jsx react-jsx         -> never `import React`
  - strictNullChecks is OFF, but still write null-safe code and use `??` defaults
  - Create/edit ONLY the files you own. Touch nothing else.

ART RULES:
  - Every colour comes from a named slot in game/art/palette.ts. Never a hex literal.
  - Author at 32x32. Integer zoom only.
  - Light source is top-left for every material, always.
  - 1px dark outline on every silhouette.

CANVAS RULES:
  - No per-frame allocations in the draw loop. Pre-bake sprites to offscreen canvases.
  - Never read/modify the DOM from the game loop; React owns the DOM, canvas owns the world.

VERIFY: cd <PROJECT> && npx tsc -b --pretty false
REPORT: one line per file + tsc output filtered to your files.
```

Also preserved, non-negotiable: **Discussion Pause**, **audience tiers**, **autosave**,
static deploy, and every fake URL/email/password stays inert text, never a live link.

---

## 8. Accessibility (carried over from the original brief)

- Keyboard-navigable everything; visible `:focus-visible` rings
- `prefers-reduced-motion` disables shake/glitch/typewriter
- Touch dpad + interact button for phones and tablets
- High-contrast readable body text — pixel fonts are for headings only
- All three tiers keep working; kids wording must survive the reflow

---

## 9. Known risks

1. **Art ceiling.** Code-drawn is cohesive, not gorgeous. Accepted deliberately.
2. **Mini-game reflow.** The 11 games are vertical-stack React. Most drop into a window
   fine. `OsintBoard`'s two-column grid and `GauntletFinale`'s five-way layout need
   constraint work inside `WindowChrome`.
3. **The 3-hour mandate is still ahead.** This slice is ~25 minutes. The master prompt
   wants 45+ decisions, 30+ codex cards, 12 side files, 6 rooms — a content project after
   the engine exists. Room format is built to grow into it.
4. **Sleep / home.** Episode clocks give three overnight transitions but the six planned
   rooms contain no home. Episode 1 ends at the front doors, so sleep is out of this
   slice — must be decided before Phase C finalises the map format.

---

## 10. After the slice

1. Five more rooms + Episodes 2–6
2. Codex cards, side quests, terminal logs, sleep/home
3. Sound (glitch tones, alarm, footsteps) behind a mute toggle
4. The depth push toward the 3-hour spec
5. Re-take `docs/VOICE.md` over mini-game feedback copy, which still has not had the pass

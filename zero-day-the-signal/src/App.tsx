import { useEffect, useState } from 'react'
import { ScoreBars } from './components/hud/ScoreBars'
import { DeviceFrame } from './components/layout/DeviceFrame'
import { ScreenChrome } from './components/layout/ScreenChrome'
import { DiscussionPauseOverlay } from './components/shell/DiscussionPauseOverlay'
import { EndingScreen } from './components/shell/EndingScreen'
import { SettingsPanel } from './components/shell/SettingsPanel'
import { StartScreen } from './components/shell/StartScreen'
import { WorldScene } from './components/world/WorldScene'
import { SpriteViewer } from './debug/SpriteViewer'
import { useAutoSave } from './hooks/useAutoSave'
import { useStory } from './hooks/useStory'
import { useGameStore } from './store/gameStore'

/**
 * `?debug=sprites` shows every generated sprite with its key. Computed once at load
 * because it is a developer switch, not a state the app transitions through.
 */
const DEBUG_SPRITES =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('debug') === 'sprites'

/**
 * `?skip=drive` drops you straight into the car on the road, for testing the drive
 * without playing Episode 1 first.
 *
 * It is a developer switch, not a game state. It starts a fresh run, jumps the story to
 * the drive beat and puts the save in the road room — and because a room with a `drive`
 * def is driven every time it is entered, the world mounts there already in the driver's
 * seat. The beat is `mode: 'travel'`, so `syncBeat` will not relocate the player back to
 * the lobby it is staged in.
 */
const SKIP_DRIVE =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('skip') === 'drive'

/**
 * Top-level screen router. Three states:
 *  1. not started  -> StartScreen (new game / continue + audience tier)
 *  2. in progress  -> the hub: device frame, top bar, scene, live score bars
 *  3. completed    -> EndingScreen (rank + Proxy's Playbook)
 *
 * Also owns the transient facilitator UI: the Discussion Pause overlay and the
 * Settings panel. Neither is part of the saved game state.
 */
export default function App() {
  useAutoSave()

  const { episode } = useStory()
  const started = useGameStore((s) => s.started)
  const completed = useGameStore((s) => s.completed)
  const paused = useGameStore((s) => s.discussionPaused)
  const setDiscussionPaused = useGameStore((s) => s.setDiscussionPaused)

  const [settingsOpen, setSettingsOpen] = useState(false)

  // The skip has to run before the world mounts, because the world reads `roomId` from
  // the save when it starts. Doing it in an effect keeps the store mutation out of render.
  useEffect(() => {
    if (!SKIP_DRIVE) return
    const store = useGameStore.getState()
    store.newGame('teens')
    store.enterNode('ep1-drive')
    store.setWorldState({ roomId: 'road' })
    store.save()
  }, [])

  // Placed after the hooks so the hook order never depends on the URL.
  if (DEBUG_SPRITES) {
    return (
      <DeviceFrame>
        <SpriteViewer />
      </DeviceFrame>
    )
  }

  if (!started) {
    return (
      <DeviceFrame>
        <ScreenChrome>
          <StartScreen />
        </ScreenChrome>
      </DeviceFrame>
    )
  }

  if (completed) {
    return (
      <DeviceFrame>
        <ScreenChrome>
          <EndingScreen />
        </ScreenChrome>
      </DeviceFrame>
    )
  }

  return (
    <>
      <DeviceFrame>
        {/*
         * The game is the window. Everything that used to sit around it — the top bar,
         * the episode heading, the score panel underneath, the campaign dots — is gone,
         * and the controls that matter live inside the window instead: the facilitator
         * buttons top right, the three meters bottom right. Nothing else frames the scene.
         */}
        <div className="relative h-[100vh] w-full overflow-hidden bg-[var(--zd-surface)]">
          <WorldScene />

          <div className="pointer-events-none absolute left-3 top-3 z-10 rounded bg-[var(--zd-panel)]/85 px-2 py-1 text-[11px] uppercase tracking-widest text-[var(--zd-muted)]">
            EP{episode?.episode ?? '–'} · {episode?.title ?? ''}
          </div>

          <div className="absolute right-3 top-3 z-30 flex gap-2">
            <button
              type="button"
              onClick={() => setDiscussionPaused(!paused)}
              title="Pause the story for a discussion"
              className={`rounded-lg border border-[var(--zd-border)] px-3 py-2 text-xs font-semibold shadow-sm transition-colors ${
                paused
                  ? 'border-[var(--zd-warn)] bg-[var(--zd-warn)] text-[var(--zd-on-accent)]'
                  : 'bg-[var(--zd-panel)] text-[var(--zd-text)] hover:bg-[var(--zd-chip)]'
              }`}
            >
              {paused ? 'Resume' : 'Discussion Pause'}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Audience & save settings"
              className="rounded-lg border border-[var(--zd-border)] bg-[var(--zd-panel)] px-3 py-2 text-xs font-semibold text-[var(--zd-text)] shadow-sm hover:bg-[var(--zd-chip)]"
            >
              Settings
            </button>
          </div>

          <div className="zd-score-overlay absolute bottom-3 right-3 z-20 w-44">
            <ScoreBars compact />
          </div>
        </div>
      </DeviceFrame>

      {paused && <DiscussionPauseOverlay onResume={() => setDiscussionPaused(false)} />}
      {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}
    </>
  )
}

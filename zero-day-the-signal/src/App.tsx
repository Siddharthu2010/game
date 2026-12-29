import { useState } from 'react'
import { EpisodeIndicator } from './components/hud/EpisodeIndicator'
import { ProgressTrack } from './components/hud/ProgressTrack'
import { ScoreBars } from './components/hud/ScoreBars'
import { DeviceFrame } from './components/layout/DeviceFrame'
import { ScreenChrome } from './components/layout/ScreenChrome'
import { TopBar } from './components/layout/TopBar'
import { DiscussionPauseOverlay } from './components/shell/DiscussionPauseOverlay'
import { EndingScreen } from './components/shell/EndingScreen'
import { SettingsPanel } from './components/shell/SettingsPanel'
import { StartScreen } from './components/shell/StartScreen'
import { WorldScene } from './components/world/WorldScene'
import { SpriteViewer } from './debug/SpriteViewer'
import { useAutoSave } from './hooks/useAutoSave'
import { useGameStore } from './store/gameStore'

/**
 * `?debug=sprites` shows every generated sprite with its key. Computed once at load
 * because it is a developer switch, not a state the app transitions through.
 */
const DEBUG_SPRITES =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('debug') === 'sprites'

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

  const started = useGameStore((s) => s.started)
  const completed = useGameStore((s) => s.completed)
  const paused = useGameStore((s) => s.discussionPaused)
  const setDiscussionPaused = useGameStore((s) => s.setDiscussionPaused)

  const [settingsOpen, setSettingsOpen] = useState(false)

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
        <ScreenChrome
          topBar={
            <TopBar
              paused={paused}
              onTogglePause={() => setDiscussionPaused(!paused)}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          }
        >
          {/* The world spans the full frame. Every pixel of width it loses goes
              straight into how far the camera can zoom in, and a zoomed-in camera
              is what makes a room feel like a room instead of an empty field. */}
          <div className="min-w-0">
            <EpisodeIndicator />
            <div className="relative mt-3 h-[62vh] min-h-[420px] w-full overflow-hidden rounded-lg border border-[var(--zd-border)] bg-[var(--zd-surface)] sm:h-[68vh]">
              <WorldScene />
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <ScoreBars />
              <div className="flex justify-center">
                <ProgressTrack />
              </div>
            </div>
          </div>
        </ScreenChrome>
      </DeviceFrame>

      {paused && <DiscussionPauseOverlay onResume={() => setDiscussionPaused(false)} />}
      {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}
    </>
  )
}

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type JSX,
  type RefObject,
} from 'react'
import type { InputAction, WorldBridge, WorldSnapshot } from '../../game/core/types'
import { useGameStore } from '../../store/gameStore'
import type { MiniGameResult } from '../../types'
import { AlarmOverlay } from './AlarmOverlay'
import { ObjectiveBanner } from './ObjectiveBanner'
import { RpgDialogueBox } from './RpgDialogueBox'
import { TouchPad } from './TouchPad'
import { WorldOverlay } from './WorldOverlay'
import { WorldSubtitles } from './WorldSubtitles'

export interface GameCanvasProps {
  bridge: WorldBridge
  /** Discussion Pause from the store. */
  paused: boolean
  className?: string
}

/**
 * The React mount point for the pixel world.
 *
 * Responsibilities, in order:
 *  1. Mirror `bridge.getSnapshot()` into React state. The bridge is the only
 *     thing between the canvas and the DOM — React never touches canvas
 *     pixels, the engine never touches the DOM.
 *  2. Keep the canvas element's backing store in sync with its CSS box via a
 *     ResizeObserver. The engine owns what is drawn; we only own the size.
 *     The canvas is marked `data-zd-world-canvas` and announced through a
 *     one-shot `zd:world-canvas` CustomEvent so GameWorld can bind to it.
 *  3. Layer the React overlays on top: alarm, prompt/window, objective,
 *     touch controls, dialogue box.
 */
export function GameCanvas(props: GameCanvasProps): JSX.Element | null {
  if (!props.bridge) return null
  return <GameCanvasInner {...props} />
}

function GameCanvasInner({
  bridge,
  paused,
  className = '',
}: GameCanvasProps): JSX.Element {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const snapshot = useWorldSnapshot(bridge)
  const viewport = useCanvasBacking(wrapperRef)

  // ---- bind the engine to this canvas ---------------------------------------
  // The engine owns the canvas element's backing store (it knows the zoom and the
  // device pixel ratio it is drawing at); we only tell it the CSS box.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    bridge.mount(canvas, viewport.width, viewport.height)
  }, [bridge, viewport.width, viewport.height])

  // ---- Discussion Pause -> engine -------------------------------------------
  useEffect(() => {
    bridge.setPaused(paused)
  }, [bridge, paused])

  // ---- Escape closes a closable window --------------------------------------
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const current = bridge.getSnapshot()
      if (current.window?.closable) {
        e.preventDefault()
        bridge.closeWindow()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [bridge])

  // ---- Story wiring: resolve the window once the store has moved on ---------
  const choose = useGameStore((s) => s.choose)
  const completeMiniGame = useGameStore((s) => s.completeMiniGame)

  const handleChoice = useCallback(
    (choiceId: string) => {
      const content = bridge.getSnapshot().window?.content
      // A choice that is not the live beat's own decision cannot be allowed to move
      // the story — that would jump the player backwards. Resolve the right node, or
      // clear a leftover window so the current beat can present itself again.
      if (content?.kind === 'choice' && content.nodeId !== useGameStore.getState().currentNodeId) {
        bridge.resolveWindow()
        return
      }
      choose(choiceId)
      bridge.resolveWindow()
    },
    [choose, bridge],
  )

  const handleMinigameComplete = useCallback(
    (result: MiniGameResult) => {
      completeMiniGame(result)
      bridge.resolveWindow()
    },
    [completeMiniGame, bridge],
  )

  const handleCloseWindow = useCallback(() => bridge.closeWindow(), [bridge])

  // A beat shown as text on a screen resolves when the screen is shut.
  const handleContinueStory = useCallback(() => bridge.continueStory(), [bridge])

  // One key press, one verb: an overlay that answers it takes it off the engine.
  const handleClaimVerb = useCallback(() => bridge.claimVerb(), [bridge])

  // Reading past the last line of dialogue advances the STORY, which only the
  // world may do — the story graph has exactly one writer.
  const handleAdvance = useCallback(() => bridge.advanceDialogue(), [bridge])

  const handleTouchPress = useTouchInput(bridge)

  // ---- Camera for the anchored overlays ------------------------------------
  // The engine publishes zoom + viewOrigin in the snapshot. React reads them
  // rather than recomputing them, so a window pinned to a terminal sits on the
  // same pixels the canvas drew.
  const zoom = snapshot.zoom
  const viewOrigin = snapshot.viewOrigin

  return (
    <div
      ref={wrapperRef}
      className={`relative h-full w-full overflow-hidden ${
        snapshot.uiOpen ? 'touch-none select-none' : ''
      } ${className}`}
    >
      <canvas
        ref={canvasRef}
        data-zd-world-canvas=""
        role="img"
        aria-label="The world"
        className="absolute inset-0 h-full w-full [image-rendering:pixelated]"
      />

      <AlarmOverlay alarm={snapshot.alarm} paused={paused} />

      <WorldOverlay
        snapshot={snapshot}
        paused={paused}
        zoom={zoom}
        viewOrigin={viewOrigin}
        viewport={viewport}
        onMinigameComplete={handleMinigameComplete}
        onChoice={handleChoice}
        onCloseWindow={handleCloseWindow}
        onContinueStory={handleContinueStory}
      />

      <ObjectiveBanner text={snapshot.objective} alarm={snapshot.alarm} />

      <WorldSubtitles text={snapshot.subtitle} />

      <TouchPad onPress={handleTouchPress} visible={snapshot.ready && !snapshot.uiOpen} />

      <RpgDialogueBox
        snapshot={snapshot}
        onAdvance={handleAdvance}
        onClaimVerb={handleClaimVerb}
      />
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* touch -> engine input                                                       */
/* -------------------------------------------------------------------------- */

/**
 * The dpad goes through the engine's virtual key state, the same surface the
 * keyboard feeds. Synthesising KeyboardEvents instead would mean two input
 * truths, and a `keyup` that never arrives (because an overlay grabbed focus)
 * would leave the player walking into a wall forever.
 */
function useTouchInput(bridge: WorldBridge): (action: InputAction, down: boolean) => void {
  return useCallback(
    (action: InputAction, down: boolean) => bridge.sendVirtualInput(action, down),
    [bridge],
  )
}

/* -------------------------------------------------------------------------- */
/* hooks                                                                       */
/* -------------------------------------------------------------------------- */

/** Mirrors bridge snapshots; getSnapshot is assumed referentially stable. */
function useWorldSnapshot(bridge: WorldBridge): WorldSnapshot {
  const subscribe = useCallback(
    (onStoreChange: () => void) => bridge.subscribe(onStoreChange),
    [bridge],
  )
  const getSnapshot = useCallback(() => bridge.getSnapshot(), [bridge])
  return useSyncExternalStore(subscribe, getSnapshot)
}

interface ViewportSize {
  width: number
  height: number
}

/**
 * Tracks the wrapper's CSS box for the overlays. It deliberately does NOT write
 * `canvas.width`/`height`: `Renderer.resize` owns the backing store because only
 * it knows the integer zoom and device pixel ratio it is compositing at. Two
 * owners of one canvas is how you get a frame that is crisp and one that is
 * smeared, alternating.
 */
function useCanvasBacking(
  wrapperRef: RefObject<HTMLDivElement | null>,
): ViewportSize {
  const [size, setSize] = useState<ViewportSize>({ width: 0, height: 0 })

  useEffect(() => {
    const el = wrapperRef.current
    if (!el) return

    const resize = (width: number, height: number) => {
      setSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      )
    }

    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect
      if (box) resize(box.width, box.height)
    })
    observer.observe(el)

    const rect = el.getBoundingClientRect()
    resize(rect.width, rect.height)

    return () => observer.disconnect()
  }, [wrapperRef])

  return size
}

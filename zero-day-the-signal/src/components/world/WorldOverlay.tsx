import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type JSX,
} from 'react'
import type { Vec2, WorldSnapshot } from '../../game/core/types'
import type { MiniGameResult } from '../../types'
import { TILE } from '../../game/core/types'
import { WindowChrome } from './WindowChrome'

export interface WorldOverlayProps {
  snapshot: WorldSnapshot
  paused: boolean
  /** Zoom + view origin so windows can track their anchor sprite. */
  zoom: number
  viewOrigin: Vec2
  viewport: { width: number; height: number }
  onMinigameComplete: (result: MiniGameResult) => void
  onChoice: (choiceId: string) => void
  onCloseWindow: () => void
  /** Player shut a story readout; the world advances the beat. */
  onContinueStory: () => void
}

/** Padding kept between clamped windows and the viewport edge. */
const EDGE_PAD = 8

/**
 * React layer pinned on top of the world canvas: the floating interaction
 * prompt above the player, the scrim, and the anchored WindowChrome.
 *
 * World-pixel -> screen-pixel mapping is `(world - viewOrigin) * zoom`; the
 * window follows its anchor sprite, then gets clamped inside the viewport so
 * standing at a wall never pushes the chrome off screen.
 */
export function WorldOverlay({
  snapshot,
  paused,
  zoom,
  viewOrigin,
  viewport,
  onMinigameComplete,
  onChoice,
  onCloseWindow,
  onContinueStory,
}: WorldOverlayProps): JSX.Element {
  const win = snapshot.window
  const toScreen = (world: Vec2): Vec2 => ({
    x: (world.x - viewOrigin.x) * zoom,
    y: (world.y - viewOrigin.y) * zoom,
  })

  return (
    <>
      {/* Scrim behind an open window; click-through unless the story allows closing */}
      {win && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 z-20 bg-[var(--zd-wash-30)] ${
            win.closable ? 'cursor-default' : ''
          }`}
          onClick={win.closable ? onCloseWindow : undefined}
        />
      )}

      {/* Floating interaction prompt, hidden while any UI has the focus */}
      {snapshot.prompt && !win && !snapshot.dialogue && (
        <PromptChip
          key={snapshot.prompt.interactableId}
          screen={toScreen(snapshot.playerWorld)}
          label={snapshot.prompt.label}
          zoom={zoom}
        />
      )}

      {win && (
        <AnchoredWindow
          snapshot={snapshot}
          paused={paused}
          zoom={zoom}
          viewport={viewport}
          anchorScreen={toScreen(win.anchor)}
          onMinigameComplete={onMinigameComplete}
          onChoice={onChoice}
          onCloseWindow={onCloseWindow}
          onContinueStory={onContinueStory}
        />
      )}
    </>
  )
}

/* -------------------------------------------------------------------------- */
/* prompt chip                                                                 */
/* -------------------------------------------------------------------------- */

function PromptChip({
  screen,
  label,
  zoom,
}: {
  screen: Vec2
  label: string
  zoom: number
}): JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="zd-fade-in pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full"
      style={{ left: screen.x, top: screen.y - (TILE + 6) * zoom }}
    >
      <span className="inline-flex max-w-[240px] items-center gap-1.5 rounded border border-[var(--zd-border)] bg-[var(--zd-panel)] px-2 py-1 text-xs text-[var(--zd-text)] shadow-[2px_2px_0_var(--zd-wash-20)]">
        <span className="flex-none rounded-[3px] border border-[var(--zd-border)] border-b-2 bg-[var(--zd-chip)] px-1.5 font-mono text-[10px] font-bold text-[var(--zd-security)]">
          E
        </span>
        <span className="truncate">{label}</span>
      </span>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* anchored, clamped window                                                    */
/* -------------------------------------------------------------------------- */

interface AnchoredWindowProps {
  snapshot: WorldSnapshot
  paused: boolean
  zoom: number
  viewport: { width: number; height: number }
  anchorScreen: Vec2
  onMinigameComplete: (result: MiniGameResult) => void
  onChoice: (choiceId: string) => void
  onCloseWindow: () => void
  onContinueStory: () => void
}

function AnchoredWindow({
  snapshot,
  paused,
  zoom,
  viewport,
  anchorScreen,
  onMinigameComplete,
  onChoice,
  onCloseWindow,
  onContinueStory,
}: AnchoredWindowProps): JSX.Element {
  const win = snapshot.window
  const wrapRef = useRef<HTMLDivElement>(null)
  // null = first pass, positioned with a transform relative to the anchor;
  // after measuring we switch to explicit clamped left/top.
  const [clamped, setClamped] = useState<{ left: number; top: number } | null>(null)

  const width = Math.min(560, Math.max(240, viewport.width - EDGE_PAD * 2))

  // Re-measure and clamp whenever the window, its content size, the camera or
  // the viewport changes. offsetWidth/Height ignore transforms, so the first
  // (transform-positioned) pass measures truthfully.
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el || viewport.width <= 0 || viewport.height <= 0) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    const left = clamp(anchorScreen.x - w / 2, EDGE_PAD, viewport.width - w - EDGE_PAD)
    const top = clamp(
      anchorScreen.y - h - 12 * zoom,
      EDGE_PAD,
      viewport.height - h - EDGE_PAD,
    )
    setClamped((prev) =>
      prev && Math.abs(prev.left - left) < 0.5 && Math.abs(prev.top - top) < 0.5
        ? prev
        : { left, top },
    )
  }, [win?.id, win?.content.kind, anchorScreen.x, anchorScreen.y, zoom, viewport.width, viewport.height])

  const transformStyle: CSSProperties = {
    left: anchorScreen.x,
    top: anchorScreen.y,
    width,
    transform: `translate(-50%, calc(-100% - ${12 * zoom}px))`,
  }
  const clampedStyle: CSSProperties = clamped
    ? { left: clamped.left, top: clamped.top, width }
    : transformStyle

  return (
    <div
      ref={wrapRef}
      className="absolute z-30 max-w-[calc(100%-16px)]"
      style={clampedStyle}
    >
      {win && (
        <WindowChrome
          title={win.title}
          content={win.content}
          paused={paused}
          closable={win.closable}
          onMinigameComplete={onMinigameComplete}
          onChoice={onChoice}
          onClose={onCloseWindow}
          onContinue={onContinueStory}
          // A window taller than the canvas cannot be clamped into it, so cap it
          // here and let the body scroll. `vh` units would be wrong: the canvas is
          // not the viewport.
          style={{ maxHeight: Math.max(140, viewport.height - EDGE_PAD * 2) }}
        />
      )}
    </div>
  )
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(min, value), Math.max(min, max))
}

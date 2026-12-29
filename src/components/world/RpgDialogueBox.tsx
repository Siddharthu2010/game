import { useEffect, useRef, useState, type JSX } from 'react'
import { storyGraph } from '../../content'
import { getNode } from '../../engine/storyEngine'
import { getSpeaker } from '../../content/cast'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { useVocabulary } from '../../hooks/useVocabulary'
import type { AlertSeverity, SpeakerId, StoryNode, Text } from '../../types'
import type { WorldSnapshot } from '../../game/core/types'

export interface RpgDialogueBoxProps {
  snapshot: WorldSnapshot
  onAdvance: () => void
  /** Tell the engine the verb press belongs to this box (see the keydown handler). */
  onClaimVerb: () => void
}

/** Roughly 24 characters per second. */
const TICK_MS = 1000 / 24

/**
 * Bottom-anchored retro dialogue box drawn over the world.
 *
 * Handles the story-node kinds that read as "text beats": dialogue, narration,
 * alert and cliffhanger. The player taps the box (or Enter on it) to advance:
 * first tap finishes the typewriter, the next moves to the next line, and one
 * past the last line calls `onAdvance` so the world can resume.
 *
 * A11y: the visible typewriter is aria-hidden; the `role="log"` live region
 * only announces a line once it is fully revealed, so screen readers hear the
 * completed sentence, not one character per tick.
 */
export function RpgDialogueBox({
  snapshot,
  onAdvance,
  onClaimVerb,
}: RpgDialogueBoxProps): JSX.Element | null {
  const { t } = useVocabulary()
  const nodeId = snapshot.dialogue?.nodeId
  const node = nodeId ? getNode(storyGraph, nodeId) : undefined

  // Flatten the node into a list of renderable lines.
  const lines = node ? readLines(node, t) : []

  const [lineIndex, setLineIndex] = useState(0)
  // Reset when the story moves to another node (render-phase state update so
  // there is no stale frame).
  const [seenNodeId, setSeenNodeId] = useState(nodeId)
  if (seenNodeId !== nodeId) {
    setSeenNodeId(nodeId)
    setLineIndex(0)
  }

  const safeIndex = Math.min(lineIndex, Math.max(0, lines.length - 1))
  const current = lines[safeIndex]
  const lineKey = `${nodeId}:${safeIndex}:${current?.text ?? ''}`

  const [typed, setTyped] = useState(0)
  const [seenKey, setSeenKey] = useState(lineKey)
  if (seenKey !== lineKey) {
    setSeenKey(lineKey)
    setTyped(0)
  }

  const reducedMotion = usePrefersReducedMotion()
  const fullText = current?.text ?? ''
  const done = reducedMotion || typed >= fullText.length

  useEffect(() => {
    if (reducedMotion || typed >= fullText.length) return
    const id = window.setTimeout(() => setTyped((n) => n + 1), TICK_MS)
    return () => window.clearTimeout(id)
  }, [typed, fullText, reducedMotion])

  /* --- keyboard advance ----------------------------------------------------
   * The world's verb key is E/Space, so a conversation must answer to it too.
   * The box owns its own line + typewriter state, so it listens for the press
   * rather than routing it through the engine (which deliberately ignores verb
   * presses while an overlay is up). Registered above the early return, and it
   * calls through a ref, so hook order never depends on whether a box is open.
   */
  const advanceRef = useRef<(() => void) | null>(null)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (e.key !== 'e' && e.key !== 'E' && e.key !== ' ' && e.key !== 'Enter') return
      const target = e.target
      if (target instanceof HTMLElement) {
        // Never steal typing, and never double-fire: a focused button turns the
        // same key into a click, which already calls advance.
        if (target.closest('input, textarea, select, [contenteditable="true"]')) return
        if (target.closest('button')) return
      }
      // No dialogue open -> the world owns the verb key. Bail BEFORE preventDefault.
      if (!advanceRef.current) return
      e.preventDefault()
      // Say "mine" before acting: the same physical press is visible to the engine,
      // and a verb it latches after this box answers would re-trigger whatever the
      // player just finished (bed -> sleep -> bed, forever).
      onClaimVerb()
      advanceRef.current?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClaimVerb])

  const advance = () => {
    // A node with nothing to render is still an OPEN dialogue — the world is
    // blocked on this call. So the box must be able to close it even when there
    // is no line to show. Returning early below without wiring the ref meant the
    // keypress called a null ref forever, and the world never took input again:
    // every object in the office became unusable after the first conversation.
    if (!current || lines.length === 0) {
      onAdvance()
      return
    }
    if (!done) {
      setTyped(fullText.length) // first tap: finish the line instantly
    } else if (safeIndex < lines.length - 1) {
      setLineIndex(safeIndex + 1)
    } else {
      onAdvance()
    }
  }
  // Assigned for any open dialogue, visible or not, and null when none is open so
  // the walking verb stays with the engine.
  advanceRef.current = snapshot.dialogue ? advance : null

  if (!snapshot.dialogue || !current) return null

  return (
    <div className="absolute inset-x-2 bottom-2 z-50 sm:inset-x-8 sm:bottom-4">
      <button
        type="button"
        onClick={advance}
        className="block w-full rounded border-2 border-[var(--zd-security)] bg-[var(--zd-panel)] px-4 py-3 text-left shadow-[5px_5px_0_var(--zd-wash-25)]"
      >
        <div role="log" aria-live="polite" className="min-h-[3.25rem]">
          <SpeakerChip speaker={current.speaker} severity={current.severity} />
          <p
            className={`mt-1 text-[15px] leading-relaxed ${
              current.speaker === 'narrator'
                ? 'italic text-[var(--zd-muted)]'
                : 'text-[var(--zd-text)]'
            }`}
            aria-hidden="true"
          >
            {done ? fullText : fullText.slice(0, typed)}
            {!done && (
              <span
                className="ml-px inline-block h-[0.9em] w-[0.45em] translate-y-[0.12em] animate-pulse bg-[var(--zd-muted)]"
                aria-hidden="true"
              />
            )}
          </p>
          {/* Announce only the completed line, never per-character. */}
          <span className="sr-only">{done ? fullText : ''}</span>
          <span className="mt-1 block text-right font-mono text-[11px] text-[var(--zd-muted)]" aria-hidden="true">
            {done ? '▼' : ''}
          </span>
        </div>
      </button>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* node -> lines                                                               */
/* -------------------------------------------------------------------------- */

interface RenderLine {
  speaker: SpeakerId
  text: string
  /** Only set for alert nodes; drives the chip colour. */
  severity?: AlertSeverity
}

/**
 * Flatten a story node into plain renderable lines. Anything that is not a
 * text beat (choice/minigame/resolution reached by mistake) still shows one
 * muted line so the player is never stuck on an empty box.
 */
function readLines(
  node: StoryNode,
  t: (text: Text) => string,
): RenderLine[] {
  switch (node.kind) {
    case 'dialogue':
      return node.lines.map((line) => ({ speaker: line.speaker, text: t(line.text) }))
    case 'narration':
    case 'cliffhanger':
    case 'resolution':
      return [{ speaker: 'narrator', text: t(node.text) }]
    case 'alert': {
      const severity = node.severity ?? 'info'
      return [
        { speaker: 'system', text: t(node.banner), severity },
      ]
    }
    default:
      return [
        {
          speaker: 'narrator',
          text: node.title ?? '…',
        },
      ]
  }
}

/* -------------------------------------------------------------------------- */
/* speaker chip                                                                */
/* -------------------------------------------------------------------------- */

const SEVERITY_COLOR: Record<AlertSeverity, string> = {
  info: 'var(--zd-security)',
  warn: 'var(--zd-warn)',
  danger: 'var(--zd-danger)',
}

const SEVERITY_LABEL: Record<AlertSeverity, string> = {
  info: 'Notice',
  warn: 'Warning',
  danger: 'Danger',
}

function SpeakerChip({
  speaker,
  severity,
}: {
  speaker: SpeakerId
  severity?: AlertSeverity
}): JSX.Element | null {
  if (speaker === 'narrator') return null

  if (severity) {
    const color = SEVERITY_COLOR[severity]
    return (
      <span
        className="inline-block rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest"
        style={{ backgroundColor: color, color: 'var(--zd-on-accent)' }}
      >
        {SEVERITY_LABEL[severity]}
      </span>
    )
  }

  const meta = getSpeaker(speaker)
  return (
    <span
      className="inline-block rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest"
      style={{ backgroundColor: meta.color, color: 'var(--zd-on-accent)' }}
    >
      {meta.name}
    </span>
  )
}

import { useEffect, useRef, type CSSProperties, type JSX } from 'react'
import { useVocabulary } from '../../hooks/useVocabulary'
import { storyGraph } from '../../content'
import { getNode } from '../../engine/storyEngine'
import { getMiniGameData } from '../../content/minigameData'
import { MINIGAME_REGISTRY } from '../../minigames'
import type { WindowContent } from '../../game/core/types'
import type { MiniGameId, MiniGameResult } from '../../types'
import { ChoiceButton } from '../narrative/ChoiceButton'

export interface WindowChromeProps {
  title: string
  content: WindowContent
  /** Discussion Pause: freezes content and shows an explicit paused state. */
  paused: boolean
  /** Rendered as a window-control affordance; only shown when closable. */
  closable: boolean
  style?: CSSProperties
  className?: string
  onMinigameComplete: (result: MiniGameResult) => void
  onChoice: (choiceId: string) => void
  onClose: () => void
  /**
   * Shuts a story readout and resolves its beat. Only wired when the readout names a
   * node; see `GameWorld.continueStory`.
   */
  onContinue: () => void
}

/**
 * The in-world computer window — the signature element of the RPG rebuild.
 * A fake-OS window (title bar, hard 1px border, scrollable body) that hosts a
 * mini-game, a branching choice, or a terminal log. Positioned by WorldOverlay;
 * this component only paints the window itself.
 *
 * Styling is retro-RPG chrome: hard edges, 1-2px borders, flat offset shadow,
 * every colour from a --zd-* slot so light/dark both work.
 */
export function WindowChrome({
  title,
  content,
  paused,
  closable,
  style,
  className = '',
  onMinigameComplete,
  onChoice,
  onClose,
  onContinue,
}: WindowChromeProps): JSX.Element {
  const dialogRef = useRef<HTMLDivElement>(null)

  // Move focus into the window when it opens so keyboard users land inside
  // the dialog instead of behind the scrim.
  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      className={`relative flex flex-col rounded border-2 border-[var(--zd-security)] bg-[var(--zd-panel)] shadow-[6px_6px_0_var(--zd-wash-25)] outline-none ${className}`}
      style={style}
    >
      {/* Title bar */}
      <div className="flex items-center gap-2 border-b-2 border-[var(--zd-security)] bg-[var(--zd-panel-2)] px-2 py-1.5">
        <span
          className="min-w-0 flex-1 truncate font-mono text-xs font-bold uppercase tracking-wider text-[var(--zd-security)]"
          title={title}
        >
          {title}
        </span>
        {closable ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close window"
            className="grid h-5 w-5 flex-none place-items-center rounded border border-[var(--zd-border)] bg-[var(--zd-chip)] font-mono text-[11px] font-bold leading-none text-[var(--zd-text)] hover:border-[var(--zd-danger)] hover:text-[var(--zd-danger)]"
          >
            ✕
          </button>
        ) : (
          <span aria-hidden="true" className="flex flex-none items-center gap-1 pr-1">
            <span className="h-2 w-2 rounded-[1px] bg-[var(--zd-border)]" />
            <span className="h-2 w-2 rounded-[1px] bg-[var(--zd-border)]" />
          </span>
        )}
      </div>

      {/* Body — the flex child that absorbs the height cap, so a tall mini-game
          scrolls inside the window instead of running off the canvas. */}
      <div
        className={`relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 ${
          paused ? 'pointer-events-none select-none opacity-50' : ''
        }`}
        aria-hidden={paused || undefined}
      >
        <WindowBody
          content={content}
          paused={paused}
          onMinigameComplete={onMinigameComplete}
          onChoice={onChoice}
          onContinue={onContinue}
        />
      </div>

      {paused && (
        <div
          role="status"
          className="absolute inset-0 grid place-items-center bg-[var(--zd-panel)]/90 p-4 text-center"
        >
          <div className="rounded border-2 border-dashed border-[var(--zd-warn)] bg-[var(--zd-panel-2)] px-4 py-3">
            <p className="font-mono text-sm font-bold uppercase tracking-widest text-[var(--zd-warn)]">
              ❚❚ Discussion Paused
            </p>
            <p className="mt-1 text-xs text-[var(--zd-muted)]">
              This terminal is frozen while the group talks it through.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* content dispatch                                                            */
/* -------------------------------------------------------------------------- */

interface WindowBodyProps {
  content: WindowContent
  paused: boolean
  onMinigameComplete: (result: MiniGameResult) => void
  onChoice: (choiceId: string) => void
  onContinue: () => void
}

function WindowBody({
  content,
  paused,
  onMinigameComplete,
  onChoice,
  onContinue,
}: WindowBodyProps): JSX.Element {
  switch (content.kind) {
    case 'minigame':
      return (
        <MinigameBody
          miniGame={content.miniGame}
          dataId={content.dataId}
          timerSeconds={content.timerSeconds}
          paused={paused}
          onMinigameComplete={onMinigameComplete}
        />
      )
    case 'choice':
      return <ChoiceBody nodeId={content.nodeId} onChoice={onChoice} />
    case 'terminal':
      // A readout that belongs to a beat says so, and hands the player the verb that
      // ends it. A prop's flavour note is the same content without the footer.
      return content.nodeId ? (
        <ReadoutBody lines={content.lines} nodeId={content.nodeId} onContinue={onContinue} />
      ) : (
        <TerminalBody lines={content.lines} />
      )
  }
}

/* ------------------------------- minigame --------------------------------- */

interface MinigameBodyProps {
  miniGame: MiniGameId
  dataId?: string
  timerSeconds?: number
  paused: boolean
  onMinigameComplete: (result: MiniGameResult) => void
}

function MinigameBody({
  miniGame,
  dataId,
  timerSeconds,
  paused,
  onMinigameComplete,
}: MinigameBodyProps): JSX.Element {
  const Component = MINIGAME_REGISTRY[miniGame] ?? null
  if (!Component) {
    return (
      <p className="text-sm text-[var(--zd-danger)]">
        Mini-game &quot;{miniGame}&quot; is not registered.
      </p>
    )
  }

  const data = getMiniGameData(dataId)
  return (
    <Component
      data={data}
      timerSeconds={timerSeconds}
      paused={paused}
      onComplete={onMinigameComplete}
    />
  )
}

/* -------------------------------- choice ---------------------------------- */

function ChoiceBody({
  nodeId,
  onChoice,
}: {
  nodeId: string
  onChoice: (choiceId: string) => void
}): JSX.Element {
  const { t } = useVocabulary()
  const node = getNode(storyGraph, nodeId)

  if (!node || node.kind !== 'choice') {
    return (
      <p className="text-sm text-[var(--zd-danger)]">
        Story node &quot;{nodeId}&quot; is not a choice node.
      </p>
    )
  }

  return (
    <div className="space-y-2.5">
      <p className="text-sm leading-relaxed text-[var(--zd-text)]">{t(node.prompt)}</p>
      <div className="space-y-2">
        {node.choices.map((choice) => (
          <ChoiceButton key={choice.id} choice={choice} onSelect={onChoice} />
        ))}
      </div>
    </div>
  )
}

/* ------------------------------- terminal --------------------------------- */

/**
 * A story beat projected onto a screen: the log, plus the one control that ends it.
 *
 * This is the only way OUT of a readout that has nothing to solve, and the only
 * visible promise that reading is enough — so it sits inside the window, uses the
 * verb already printed on it, and blurs itself when pressed. Without the blur, a
 * keyboard player leaving focus on the button would fire it again on the next `E`,
 * and the world would skip the beat they have not seen yet.
 */
function ReadoutBody({
  lines,
  nodeId,
  onContinue,
}: {
  lines: string[]
  nodeId: string
  onContinue: () => void
}): JSX.Element {
  const { t } = useVocabulary()
  const node = getNode(storyGraph, nodeId)
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">
        <TerminalBody lines={lines} />
      </div>
      <div className="flex flex-none items-center justify-between gap-3 border-t-2 border-[var(--zd-security)] bg-[var(--zd-panel-2)] px-2 py-1.5">
        <span className="min-w-0 truncate font-mono text-[10px] uppercase tracking-wider text-[var(--zd-muted)]">
          {node ? `${node.episode}:${node.kind}` : nodeId}
        </span>
        <button
          type="button"
          onClick={(event) => {
            event.currentTarget.blur()
            onContinue()
          }}
          className="flex-none rounded border-2 border-[var(--zd-security)] bg-[var(--zd-chip)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--zd-text)] hover:border-[var(--zd-accent)] focus:outline-2 focus:outline-offset-1 focus:outline-[var(--zd-accent)]"
        >
          {t('Continue')} <span aria-hidden="true">[E]</span>
        </button>
      </div>
    </div>
  )
}

function TerminalBody({ lines }: { lines: string[] }): JSX.Element {
  const scrollRef = useRef<HTMLDivElement>(null)
  const text = lines.join('\n')

  // Auto-scroll to the newest line whenever the log grows.
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [text])

  return (
    <div
      ref={scrollRef}
      className="h-full overflow-y-auto overscroll-contain"
      style={{ backgroundColor: 'var(--zd-security)', color: 'var(--zd-panel)' }}
    >
      <pre className="whitespace-pre-wrap break-words p-3 font-mono text-xs leading-relaxed">
        {lines.map((line, i) => (
          <span key={i} className="block min-h-[1.25em]">
            {line}
            {i === lines.length - 1 && (
              <span
                aria-hidden="true"
                className="ml-0.5 inline-block h-[0.9em] w-[0.55em] translate-y-[0.1em] animate-pulse bg-current"
              />
            )}
          </span>
        ))}
      </pre>
    </div>
  )
}

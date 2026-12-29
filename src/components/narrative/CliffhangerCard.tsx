export interface CliffhangerCardProps {
  text: string
  onContinue: () => void
  continueLabel?: string
}

/**
 * The end-of-episode hook card: a teaser of the next threat with a button to
 * advance into the following episode. Styled to feel like a cliffhanger.
 */
export function CliffhangerCard({ text, onContinue, continueLabel = 'Next episode' }: CliffhangerCardProps) {
  return (
    <div className="rounded-xl border border-[var(--zd-danger)]/40 bg-[var(--zd-danger)]/5 p-4">
      <div className="mb-2 text-[11px] uppercase tracking-widest text-[var(--zd-danger)]">
        Cliffhanger
      </div>
      <p className="mb-4 leading-relaxed text-[var(--zd-text)]">{text}</p>
      <button
        type="button"
        onClick={onContinue}
        className="rounded-lg bg-[var(--zd-danger)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90"
      >
        {continueLabel} ▸
      </button>
    </div>
  )
}

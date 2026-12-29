export interface NarrationPanelProps {
  text: string
  onContinue: () => void
  /** Label for the continue button (tier-aware if desired). */
  continueLabel?: string
}

/**
 * A block of narrative prose with a single "continue" affordance. Used for
 * scene-setting beats between interactive moments.
 */
export function NarrationPanel({ text, onContinue, continueLabel = 'Continue' }: NarrationPanelProps) {
  return (
    <div className="space-y-4">
      <p className="text-base leading-relaxed text-[var(--zd-text)]">{text}</p>
      <button
        type="button"
        onClick={onContinue}
        className="rounded-lg bg-[var(--zd-security)] px-4 py-2 text-sm font-semibold text-[var(--zd-on-accent)] transition-opacity hover:opacity-90"
      >
        {continueLabel} ▸
      </button>
    </div>
  )
}

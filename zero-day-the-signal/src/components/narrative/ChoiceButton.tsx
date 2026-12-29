import { useVocabulary } from '../../hooks/useVocabulary'
import type { Choice } from '../../types'

export interface ChoiceButtonProps {
  choice: Choice
  onSelect: (choiceId: string) => void
}

/**
 * A single branching-choice button. Shows the tier-aware label and optional
 * hint; safe choices get a subtle green edge so facilitators can point them out.
 */
export function ChoiceButton({ choice, onSelect }: ChoiceButtonProps) {
  const { t } = useVocabulary()

  return (
    <button
      type="button"
      onClick={() => onSelect(choice.id)}
      className={`w-full rounded-xl border p-3 text-left transition-colors hover:bg-[var(--zd-wash-6)] ${
        choice.safe
          ? 'border-[var(--zd-privacy)]/40'
          : 'border-[var(--zd-border)]'
      }`}
    >
      <span className="block font-medium text-[var(--zd-text)]">{t(choice.label)}</span>
      {choice.hint && (
        <span className="mt-1 block text-xs text-[var(--zd-muted)]">{t(choice.hint)}</span>
      )}
    </button>
  )
}

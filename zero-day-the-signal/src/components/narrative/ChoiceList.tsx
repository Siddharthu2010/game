import { filterChoices } from '../../engine/conditions'
import { useGameStore } from '../../store/gameStore'
import { useVocabulary } from '../../hooks/useVocabulary'
import type { Choice, Text } from '../../types'
import { ChoiceButton } from './ChoiceButton'

export interface ChoiceListProps {
  prompt: Text
  choices: Choice[]
}

/**
 * Renders a branching decision: the prompt plus every choice whose `condition`
 * passes against the current flags/scores. Selecting a choice calls the store's
 * `choose`, which applies effects and advances the graph.
 */
export function ChoiceList({ prompt, choices }: ChoiceListProps) {
  const { t } = useVocabulary()
  const scores = useGameStore((s) => s.scores)
  const flags = useGameStore((s) => s.flags)
  const choose = useGameStore((s) => s.choose)

  const visible = filterChoices(choices, scores, flags)

  return (
    <div className="space-y-3">
      <p className="text-base leading-relaxed text-[var(--zd-text)]">{t(prompt)}</p>
      <div className="space-y-2">
        {visible.map((choice) => (
          <ChoiceButton key={choice.id} choice={choice} onSelect={choose} />
        ))}
      </div>
    </div>
  )
}

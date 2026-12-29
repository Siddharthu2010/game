import { useVocabulary } from '../../hooks/useVocabulary'
import type { DialogueLine } from '../../types'
import { SpeakerTag } from './SpeakerTag'

export interface DialogueBoxProps {
  lines: DialogueLine[]
}

/**
 * Renders a run of dialogue lines. Narrator lines render as muted italic prose;
 * character lines render as colored speech bubbles with a speaker tag.
 */
export function DialogueBox({ lines }: DialogueBoxProps) {
  const { t } = useVocabulary()

  return (
    <div className="space-y-3">
      {lines.map((line, index) => {
        const text = t(line.text)
        if (line.speaker === 'narrator') {
          return (
            <p key={index} className="italic leading-relaxed text-[var(--zd-muted)]">
              {text}
            </p>
          )
        }
        return (
          <div
            key={index}
            className="rounded-xl border border-[var(--zd-border)] bg-[var(--zd-wash-3)] p-3"
          >
            <SpeakerTag speakerId={line.speaker} />
            <p className="leading-relaxed text-[var(--zd-text)]">{text}</p>
          </div>
        )
      })}
    </div>
  )
}

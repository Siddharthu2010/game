import { getSpeaker } from '../../content/cast'
import type { SpeakerId } from '../../types'

/**
 * A speaker's name + role chip, colored by cast metadata. Returns null for the
 * narrator so narration lines don't get a name tag.
 */
export function SpeakerTag({ speakerId }: { speakerId: SpeakerId }) {
  const speaker = getSpeaker(speakerId)
  if (speaker.id === 'narrator') return null

  return (
    <span className="mb-1 inline-flex items-baseline gap-2">
      <span className="text-sm font-semibold" style={{ color: speaker.color }}>
        {speaker.name}
      </span>
      <span className="text-[11px] text-[var(--zd-muted)]">{speaker.role}</span>
    </span>
  )
}

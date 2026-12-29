import type { Speaker, SpeakerId } from '../types'

/**
 * Static cast metadata. Dialogue components look speakers up here to pick an
 * avatar color and display name. Kept separate from story data so wording and
 * cast stay in sync.
 */
export const SPEAKERS: Record<SpeakerId, Speaker> = {
  you: {
    id: 'you',
    name: 'You',
    role: 'Lead Coordinator',
    color: 'var(--zd-security)',
    isPlayer: true,
  },
  maya: {
    id: 'maya',
    name: 'Maya',
    role: 'Operations Co-Lead',
    color: '#f472b6',
  },
  devon: {
    id: 'devon',
    name: 'Devon',
    role: 'Tech & Media Lead',
    color: '#fbbf24',
  },
  alvarez: {
    id: 'alvarez',
    name: 'Mrs. Alvarez',
    role: 'Center Director',
    color: '#60a5fa',
  },
  proxy: {
    id: 'proxy',
    name: 'Proxy',
    role: 'Unknown Attacker',
    color: 'var(--zd-danger)',
  },
  system: {
    id: 'system',
    name: 'System',
    role: 'Security Console',
    color: 'var(--zd-muted)',
  },
  narrator: {
    id: 'narrator',
    name: '',
    role: '',
    color: 'var(--zd-muted)',
  },
}

/** Convenience: fetch a speaker, defaulting to narrator if unknown. */
export function getSpeaker(id: SpeakerId): Speaker {
  return SPEAKERS[id] ?? SPEAKERS.narrator
}

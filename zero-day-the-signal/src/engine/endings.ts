import type { Ending, EndingId, GameFlags, Scores } from '../types'
import { totalScore } from '../utils/score'

/**
 * Ending resolution. Ranked best -> worst; the first whose `minTotal` the player
 * meets wins, then a few "fatal teachable moment" flags can downgrade the rank.
 */
export const ENDINGS: readonly Ending[] = [
  {
    id: 'clean-sweep',
    title: { default: 'Clean Sweep', kids: 'Nothing Got Through!', teens: 'Flawless Run', adults: 'Clean Sweep' },
    blurb: {
      default:
        'Proxy knocked all week and never once got in. The showcase opens on time, and most of the room has no idea how close it was.',
      kids: 'You stopped every single trick! The show went off with zero problems.',
      teens: 'Proxy threw everything it had at you for three days. None of it worked. The showcase opens on time.',
      adults: 'Every layer held. Phishing, vishing, deepfakes. Proxy never got a foothold.',
    },
    minTotal: 250,
  },
  {
    id: 'solid-defense',
    title: { default: 'Solid Defense', kids: 'Good Job!', teens: 'Strong Finish', adults: 'Solid Defense' },
    blurb: {
      default: 'Bumpy, but it held. Two or three moments were closer than anyone noticed. The event ran.',
      kids: 'Some stuff broke, but you fixed it and the show went on!',
      teens: 'A couple of close calls you will think about later. The event still happened.',
      adults: 'Containment worked, though a few incidents came closer than the incident report will admit.',
    },
    minTotal: 190,
  },
  {
    id: 'scrappy-recovery',
    title: { default: 'Scrappy Recovery', kids: 'You Made It!', teens: 'Close One', adults: 'Scrappy Recovery' },
    blurb: {
      default: 'It got ugly. You fixed it anyway, before the doors opened. Skim the Playbook below and tighten the loose parts.',
      kids: 'Some scary moments! You sorted them out and made it to the end.',
      teens: 'You tripped more than once. Proxy had the run of the place for a while. What matters is you patched it before doors opened.',
      adults: 'Multiple failures, late containment. The event survived on recovery speed alone.',
    },
    minTotal: 120,
  },
  {
    id: 'hard-lesson',
    title: { default: 'Hard Lesson', kids: 'Try Again!', teens: 'Lesson Learned', adults: 'Hard Lesson' },
    blurb: {
      default: "Proxy got in. The showcase ran, but you know which door you left open. The Playbook shows exactly where.",
      kids: "Proxy sneaked past a few times. Let's look at what happened and learn the tricks together!",
      teens: 'Proxy got in. You know which one hurt. The Playbook is right below, in order.',
      adults: 'A foothold was established. The gaps are specific, which means they are fixable. The Playbook lists them.',
    },
    minTotal: 0,
  },
]

/** Flags that, on their own, cap the outcome at "hard-lesson". */
const FATAL_FLAGS: readonly (keyof GameFlags)[] = ['readVerificationCode']

/**
 * Resolve the final ending id from scores + flags.
 * @param scores Final three meters.
 * @param flags Accumulated consequence flags.
 * @returns The ending id to display.
 */
export function resolveEnding(scores: Scores, flags: GameFlags): EndingId {
  const total = totalScore(scores)

  // A single fatal mistake (reading the 6-digit code to a scammer) is the
  // most important teachable moment — it overrides the score-based rank.
  const hitFatal = FATAL_FLAGS.some((key) => Boolean(flags[key]))
  if (hitFatal) return 'hard-lesson'

  for (const ending of ENDINGS) {
    if (total >= ending.minTotal) return ending.id
  }
  return 'hard-lesson'
}

/** Look up an Ending definition by id. */
export function getEnding(id: EndingId): Ending {
  return ENDINGS.find((e) => e.id === id) ?? ENDINGS[ENDINGS.length - 1]
}

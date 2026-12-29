import type { EpisodeMeta, StoryNode } from '../types'

/**
 * Episode 5, "The Trail" (Part 3: Privacy & Navigating the Internet).
 *
 * The team realizes Proxy has been mapping them through their own public
 * footprint. The player redacts PII from photos before posting
 * (photo-redaction), minimizes cookies/permissions (cookie-triage), then
 * "thinks like Proxy" by linking scattered clues on an OSINT board
 * (osint-board). Dialogue/choice beats sit between the three mini-games, and
 * the episode ends on a cliffhanger that hands off to Episode 6. Follows the
 * episode1/2/3 data pattern: export `{ meta, nodes }`, unique ids prefixed
 * `ep5-`, chained with next/goto.
 */

export const episode5Meta: EpisodeMeta = {
  episode: 5,
  part: 3,
  title: 'The Trail',
  subtitle: {
    default: 'Ads start following you around and you realize how much your public posts give away.',
    kids: 'Strangers can follow the trail your posts leave behind.',
    teens: 'Every public post and tracker draws a map Proxy can read.',
    adults: 'Third-party tracking plus oversharing rebuilds your location and habits.',
  },
  clock: 'Sunday, 2:00 PM',
  entryNode: 'ep5-cold-open',
}

export const episode5Nodes: StoryNode[] = [
  {
    id: 'ep5-cold-open',
    episode: 5,
    part: 3,
    kind: 'dialogue',
    title: 'Cold Open',
    lines: [
      {
        speaker: 'narrator',
        text: 'Sunday, 2:00 PM. You open the browser to post the last teaser photo from the venue. A banner ad loads. Your hobby gear. Then a coffee shop two blocks from the center.',
      },
      {
        speaker: 'maya',
        text: 'That’s the convention. Wait. We never posted that. We only said it in the group chat, out loud, in the room, so how',
      },
      {
        speaker: 'devon',
        text: 'and the coffee shop ad is literally the one under mrs. alvarez’s office. that’s not random. it can’t be',
      },
      {
        speaker: 'you',
        text: 'Post by post, we built the map. Proxy has been reading it the whole time.',
      },
    ],
    next: 'ep5-alert',
  },
  {
    id: 'ep5-alert',
    episode: 5,
    part: 3,
    kind: 'alert',
    title: 'Footprint Exposed',
    severity: 'warn',
    banner:
      'DIGITAL FOOTPRINT EXPOSED: 3 public photos with visible personal data · 5 active trackers · Location services ON. Every public post is a clue. Someone has been collecting them.',
    next: 'ep5-redaction',
  },
  {
    id: 'ep5-redaction',
    episode: 5,
    part: 3,
    kind: 'minigame',
    title: 'Redact Before You Post',
    miniGame: 'photo-redaction',
    dataId: 'ep5-photo-redaction',
    effects: {
      success: [
        { type: 'score', key: 'privacy', delta: 15 },
        { type: 'flag', key: 'cleanedPublicPosts', value: true },
      ],
      partial: [{ type: 'score', key: 'privacy', delta: 5 }],
      fail: [
        { type: 'score', key: 'privacy', delta: -10 },
        { type: 'flag', key: 'cleanedPublicPosts', value: false },
      ],
    },
    next: 'ep5-post-choice',
  },
  {
    id: 'ep5-post-choice',
    episode: 5,
    part: 3,
    kind: 'choice',
    title: 'What Goes Public',
    prompt: {
      default: 'The photos are edited. Or they’re not. The public showcase account needs something tonight. What goes up?',
      kids: 'The pictures are ready. What do you post for everyone to see?',
      teens: 'Photos are edited (or not). What goes on the public account?',
      adults: 'Assets are prepared. Determine what is published to the public showcase account.',
    },
    choices: [
      {
        id: 'clean-post',
        label: {
          default: 'Post only the redacted photos. Geotags off, faces covered.',
          kids: 'Post the edited pictures with the secret parts covered.',
          teens: 'Post the redacted photos, geotags off.',
          adults: 'Publish only redacted assets; strip geotags and faces.',
        },
        hint: 'The post still promotes the event, and nobody gets a pin on the venue.',
        safe: true,
        effects: [
          { type: 'score', key: 'privacy', delta: 10 },
          { type: 'flag', key: 'cleanedPublicPosts', value: true },
        ],
        goto: 'ep5-cookies',
      },
      {
        id: 'originals',
        label: {
          default: 'Post the originals. It’s just a team photo. Who’s it hurting?',
          kids: 'Post the real pictures. They look cooler.',
          teens: 'Post the originals, it’s just a team photo.',
          adults: 'Publish the unredacted originals; the risk is acceptable.',
        },
        hint: 'Every badge and street sign you didn’t cover stays public for good.',
        safe: false,
        effects: [
          { type: 'score', key: 'privacy', delta: -15 },
          { type: 'flag', key: 'cleanedPublicPosts', value: false },
        ],
        goto: 'ep5-cookies',
      },
      {
        id: 'geotag-reach',
        label: {
          default: 'Post the redacted photos, but leave the geotag on "for reach."',
          kids: 'Post them, but keep the map tag so more people find it.',
          teens: 'Redacted photos, but keep the location tag for reach.',
          adults: 'Publish redacted assets but retain the geotag for reach.',
        },
        hint: 'The geotag alone drops a pin on the venue. Redaction doesn’t help with that.',
        safe: false,
        effects: [{ type: 'score', key: 'privacy', delta: -5 }],
        goto: 'ep5-cookies',
      },
    ],
  },
  {
    id: 'ep5-cookies',
    episode: 5,
    part: 3,
    kind: 'minigame',
    title: 'Cookies & Permissions',
    miniGame: 'cookie-triage',
    dataId: 'ep5-cookie-triage',
    effects: {
      success: [
        { type: 'score', key: 'privacy', delta: 15 },
        { type: 'flag', key: 'revokedTrackingCookies', value: true },
      ],
      partial: [{ type: 'score', key: 'privacy', delta: 5 }],
      fail: [
        { type: 'score', key: 'privacy', delta: -10 },
        { type: 'flag', key: 'revokedTrackingCookies', value: false },
      ],
    },
    next: 'ep5-proxy-setup',
  },
  {
    id: 'ep5-proxy-setup',
    episode: 5,
    part: 3,
    kind: 'dialogue',
    title: 'The Other Side',
    lines: [
      {
        speaker: 'narrator',
        text: 'You cut the trackers. The ads don’t stop right away, but the map you’ve been feeding them starts going dark.',
      },
      {
        speaker: 'devon',
        text: 'ok this is gonna sound weird but shouldn’t we try seeing all this from their side',
      },
      {
        speaker: 'maya',
        text: 'Meaning?',
      },
      {
        speaker: 'devon',
        text: 'meaning. if i was proxy. what’s the first thing i look at to find you',
      },
    ],
    next: 'ep5-osint',
  },
  {
    id: 'ep5-osint',
    episode: 5,
    part: 3,
    kind: 'minigame',
    title: 'Think Like Proxy',
    miniGame: 'osint-board',
    dataId: 'ep5-osint-board',
    effects: {
      success: [
        { type: 'score', key: 'privacy', delta: 10 },
        { type: 'score', key: 'aiSmarts', delta: 5 },
        { type: 'flag', key: 'mappedOwnFootprint', value: true },
      ],
      partial: [{ type: 'score', key: 'privacy', delta: 5 }],
      fail: [
        { type: 'score', key: 'privacy', delta: -10 },
        { type: 'flag', key: 'mappedOwnFootprint', value: false },
      ],
    },
    next: 'ep5-trail-choice',
  },
  {
    id: 'ep5-trail-choice',
    episode: 5,
    part: 3,
    kind: 'choice',
    title: 'The Whole Trail',
    prompt: {
      default: 'You just walked your own trail the way Proxy did, piece by piece. What changes before the showcase?',
      kids: 'Now you see how easy you are to find. What do you do before the show?',
      teens: 'You’ve seen your footprint through Proxy’s eyes. What’s the play before the show?',
      adults: 'You have reconstructed your attack surface as an adversary would. What is your remediation before the event?',
    },
    choices: [
      {
        id: 'scrub',
        label: {
          default: 'Go dark. Scrub the public posts, kill location services, lock the profiles.',
          kids: 'Delete everything public and turn off the trackers.',
          teens: 'Scrub the posts, kill location, lock the profiles.',
          adults: 'Purge public posts, disable location services, lock down profiles.',
        },
        hint: 'Copies live in caches and archives, but the live trail stops here.',
        safe: true,
        effects: [{ type: 'score', key: 'privacy', delta: 15 }],
        goto: 'ep5-cliffhanger',
      },
      {
        id: 'half-measure',
        label: {
          default: 'Just delete the newest posts and keep everything else as is.',
          kids: 'Delete the newest pictures and leave the rest.',
          teens: 'Delete only the newest posts.',
          adults: 'Remove only the most recent posts; retain prior footprint.',
        },
        hint: 'The posts you kept still show up on the board.',
        safe: false,
        effects: [{ type: 'score', key: 'privacy', delta: -5 }],
        goto: 'ep5-cliffhanger',
      },
      {
        id: 'ignore',
        label: {
          default: 'It’s too late for this. Focus on the showcase.',
          kids: 'It’s too late. Just think about the show.',
          teens: 'Too late. Just focus on the showcase.',
          adults: 'Deemed impractical to remediate now; prioritize the event.',
        },
        hint: 'Everything still public stays readable until doors open.',
        safe: false,
        effects: [{ type: 'score', key: 'privacy', delta: -10 }],
        goto: 'ep5-cliffhanger',
      },
    ],
  },
  {
    id: 'ep5-cliffhanger',
    episode: 5,
    part: 3,
    kind: 'cliffhanger',
    title: 'Cliffhanger',
    text: {
      default:
        'You’re deleting the last public post when Devon walks over holding a USB drive. "Free tournament mod. Some forum. Makes the whole rig faster." He doesn’t blink. "Should I run it before doors?"',
      kids: 'Devon found a free game mod on a forum. "Can I run it?" It sounds almost too good.',
      teens: 'Devon: "got a free mod for the booth, should i run it?" Random forum. Red flag.',
      adults:
        'During cleanup, Devon proposes executing an unverified third-party "tournament mod" from an anonymous forum, a common malware delivery vector.',
    },
    next: 'ep6-cold-open',
  },
]

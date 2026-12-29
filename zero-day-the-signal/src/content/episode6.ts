import type { EpisodeMeta, StoryNode } from '../types'

/**
 * Episode 6, "The Gauntlet" (Part 3: the finale).
 *
 * Everything converges the hour before doors open. Picks up Episode 5's
 * cliffhanger (Devon's unverified "tournament mod"), gives the player a final
 * quarantine decision (flag `quarantinedMod`), then Proxy launches a
 * coordinated multi-vector assault (gauntlet-finale). Ends on the terminal
 * `ep6-resolution` node, no `next` field. Follows the episode1/2/3 data
 * pattern: export `{ meta, nodes }`, unique ids prefixed `ep6-`, chained with
 * next/goto.
 */

export const episode6Meta: EpisodeMeta = {
  episode: 6,
  part: 3,
  title: 'The Gauntlet',
  subtitle: {
    default: 'One hour to doors, and Proxy comes at everything at once.',
    kids: 'One last challenge. Use everything you learned.',
    teens: 'Final hour. Proxy throws every attack at once. Hold the line.',
    adults: 'Coordinated multi-vector assault in the final hour before the event.',
  },
  clock: 'Sunday, 5:00 PM',
  entryNode: 'ep6-cold-open',
}

export const episode6Nodes: StoryNode[] = [
  {
    id: 'ep6-cold-open',
    episode: 6,
    part: 3,
    kind: 'dialogue',
    title: 'Cold Open',
    lines: [
      {
        speaker: 'narrator',
        text: 'Sunday, 5:00 PM. One hour to doors. The venue is folding chairs and last checks. Devon still has the USB drive in his hand.',
      },
      {
        speaker: 'devon',
        text: 'so about the mod. the forum said it’s fine. the booth would look so much better with it',
      },
      {
        speaker: 'maya',
        text: 'Devon, it’s from a forum. The person who posted it doesn’t even have a, there’s no real name anywhere. Nothing about that is fine.',
      },
      {
        speaker: 'you',
        text: 'Decide now. Fast. And I don’t like how quiet it is right now.',
      },
    ],
    next: 'ep6-alert',
  },
  {
    id: 'ep6-alert',
    episode: 6,
    part: 3,
    kind: 'alert',
    title: 'Every Channel At Once',
    severity: 'danger',
    banner:
      'MULTI-VECTOR ASSAULT DETECTED: simultaneous activity on Email, Group Chat, Pop-ups, Downloads, and Feeds · Source signature: "Proxy" · One hour to doors.',
    next: 'ep6-mod',
  },
  {
    id: 'ep6-mod',
    episode: 6,
    part: 3,
    kind: 'choice',
    title: 'The Sketchy Mod',
    prompt: {
      default: 'Devon’s "free tournament mod" is one click from running, and Proxy is hitting every channel at once. Do you let it run?',
      kids: 'Devon’s free game mod is ready to run. Is it safe to use?',
      teens: 'The mod is one click away and Proxy is attacking everywhere. Run it or not?',
      adults: 'An unverified third-party module is staged for execution amid an active multi-vector attack. Authorize or block?',
    },
    choices: [
      {
        id: 'quarantine',
        label: {
          default: 'Quarantine it. Scan the file, run the booth on the stock build.',
          kids: 'Put the mod in time-out and use the normal setup.',
          teens: 'Quarantine it, scan it, run the stock build.',
          adults: 'Quarantine and scan the module; operate the booth on the trusted build.',
        },
        hint: 'If the file is dirty, the scan catches it before the booth does.',
        safe: true,
        effects: [
          { type: 'score', key: 'security', delta: 15 },
          { type: 'flag', key: 'quarantinedMod', value: true },
        ],
        goto: 'ep6-mod-aftermath',
      },
      {
        id: 'run',
        label: {
          default: 'Run it. The booth needs the upgrade and there’s no time.',
          kids: 'Run it. The booth will look cool.',
          teens: 'Run it. Booth needs it, no time.',
          adults: 'Execute the module; the upgrade is worth the schedule risk.',
        },
        hint: 'Proxy is already testing every other door, and you’d be opening this one.',
        safe: false,
        effects: [
          { type: 'score', key: 'security', delta: -20 },
          { type: 'flag', key: 'quarantinedMod', value: false },
        ],
        goto: 'ep6-mod-aftermath',
      },
      {
        id: 'ask-proxy',
        label: {
          default: 'DM "Proxy" and ask if the mod is legit.',
          kids: 'Ask the hacker if the mod is okay.',
          teens: 'DM Proxy and ask if the mod’s safe.',
          adults: 'Query the attacker to validate the module’s legitimacy.',
        },
        hint: 'Proxy probably wrote the mod. It will tell you it’s clean.',
        safe: false,
        effects: [
          { type: 'score', key: 'security', delta: -10 },
          { type: 'flag', key: 'quarantinedMod', value: false },
        ],
        goto: 'ep6-mod-aftermath',
      },
    ],
  },
  {
    id: 'ep6-mod-aftermath',
    episode: 6,
    part: 3,
    kind: 'dialogue',
    title: 'One Channel Closed',
    lines: [
      {
        speaker: 'narrator',
        text: 'One decision made. That’s one of them. The rest of the storm is still inbound.',
      },
      {
        speaker: 'maya',
        text: 'Look at my screen. Email, the group chat, pop-ups on the sign-in board. This isn’t random, look at the timing. All at once.',
      },
      {
        speaker: 'devon',
        text: 'wait. someone has a playbook for us. it’s all aimed at today',
      },
    ],
    next: 'ep6-proxy',
  },
  {
    id: 'ep6-proxy',
    episode: 6,
    part: 3,
    kind: 'dialogue',
    title: 'Proxy Makes Contact',
    lines: [
      {
        speaker: 'narrator',
        text: 'Every screen in the room flickers at once. A message pins itself to the top of the team channel.',
      },
      {
        speaker: 'proxy',
        text: 'hey. nice work lately. the phone call, the redacted photos, the cookies. i noticed. most teams never get that far.',
      },
      {
        speaker: 'proxy',
        text: 'doors in an hour and i’ll be knocking on every channel you have. so, small favor. would you mind leaving one open for me? just one. it would be easier for everyone.',
      },
    ],
    next: 'ep6-gauntlet',
  },
  {
    id: 'ep6-gauntlet',
    episode: 6,
    part: 3,
    kind: 'minigame',
    title: 'The 5-Channel Finale',
    miniGame: 'gauntlet-finale',
    dataId: 'ep6-gauntlet-finale',
    timerSeconds: 90,
    effects: {
      success: [
        { type: 'score', key: 'security', delta: 15 },
        { type: 'score', key: 'aiSmarts', delta: 10 },
        { type: 'score', key: 'privacy', delta: 10 },
        { type: 'flag', key: 'survivedGauntlet', value: true },
      ],
      partial: [
        { type: 'score', key: 'security', delta: 5 },
        { type: 'flag', key: 'survivedGauntlet', value: false },
      ],
      fail: [
        { type: 'score', key: 'security', delta: -15 },
        { type: 'flag', key: 'survivedGauntlet', value: false },
      ],
    },
    next: 'ep6-resolution',
  },
  {
    id: 'ep6-resolution',
    episode: 6,
    part: 3,
    kind: 'resolution',
    title: 'Doors Open',
    text: {
      default:
        'Five channels, one morning, and nobody alone on any of them. The first families come in while the last reply is still sending, and the showcase noise swallows the argument you were having with yourself. It happened. It held.',
      kids: 'You kept every screen safe and the doors opened on time. Everyone got to show their work.',
      teens: 'Every channel stayed guarded and the showcase opened on schedule. The replies held, the room filled up, and nothing blew up.',
      adults:
        'All five fronts are contained through opening. The incident response held under concurrent pressure; the after-action review can begin with a room full of witnesses.',
    },
  },
]

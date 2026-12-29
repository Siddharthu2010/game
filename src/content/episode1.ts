import type { EpisodeMeta, StoryNode } from '../types'

/**
 * Episode 1 — "The Vault" (Part 1: Online Security & Defense).
 *
 * This module is the reference implementation for the story-data pattern:
 * export `{ meta, nodes }`, give every node a unique id prefixed with the
 * episode, and chain them with `next`/`goto`. content/index.ts merges all
 * episodes into one graph.
 */

export const episode1Meta: EpisodeMeta = {
  episode: 1,
  part: 1,
  title: 'The Vault',
  subtitle: {
    default: 'Someone keeps testing the lock on the team’s main account.',
    kids: 'Somebody is trying to sneak into your team’s account.',
    teens: 'Proxy is testing the locks on the main account.',
    adults: 'An attacker is targeting the team’s primary administrative account.',
  },
  clock: 'Friday, 6:00 PM',
  entryNode: 'ep1-cold-open',
}

export const episode1Nodes: StoryNode[] = [
  {
    id: 'ep1-cold-open',
    episode: 1,
    part: 1,
    kind: 'dialogue',
    title: 'Cold Open',
    lines: [
      {
        speaker: 'narrator',
        text: 'You sit down at the hub laptop. All you want is to upload the final showcase schedule, but the group chat is already going.',
      },
      {
        speaker: 'devon',
        text: "hey, is the hub down? Oakridge2026! isn't working for me. wait, is it just me?",
      },
      {
        speaker: 'maya',
        text: 'Wait, did someone change the password? I had the seating chart queued to upload, mostly queued, and the sponsor banner hangs right over the table it’s for. I need ten minutes.',
      },
    ],
    next: 'ep1-alert',
  },
  {
    id: 'ep1-alert',
    episode: 1,
    part: 1,
    kind: 'alert',
    title: 'Security Alert',
    severity: 'danger',
    banner:
      'ALERT: Failed login attempt on showcase-admin@oakridge.org. Location: unknown. Overseas IP.',
    next: 'ep1-password-forge',
  },
  {
    id: 'ep1-password-forge',
    episode: 1,
    part: 1,
    kind: 'minigame',
    title: 'The Password Forge',
    miniGame: 'password-forge',
    dataId: 'ep1-password-forge',
    effects: {
      success: [
        { type: 'score', key: 'security', delta: 15 },
        { type: 'flag', key: 'reusedWeakPassword', value: false },
      ],
      partial: [{ type: 'score', key: 'security', delta: 5 }],
      fail: [
        { type: 'score', key: 'security', delta: -10 },
        { type: 'flag', key: 'reusedWeakPassword', value: true },
      ],
    },
    next: 'ep1-sharing',
  },
  {
    id: 'ep1-sharing',
    episode: 1,
    part: 1,
    kind: 'choice',
    title: 'The Sharing Dilemma',
    prompt: {
      default:
        'Maya calls, out of breath. "Just text me the new master password in the group chat so I can finish the seating chart."',
      kids: 'Maya says: "Send me the password so I can help!" Do you send it?',
      teens: 'Maya, in the chat: "text me the master password real quick?" Your move.',
      adults:
        'Maya asks for the master credential over group chat so she can finish the seating chart. How do you respond?',
    },
    choices: [
      {
        id: 'share',
        label: {
          default: 'Text the password in the group chat.',
          kids: 'Send the password in the chat.',
          teens: 'Just text it to the group.',
          adults: 'Share the master password over group chat.',
        },
        hint: 'Fast, but now the password lives in every phone in that chat.',
        safe: false,
        effects: [
          { type: 'score', key: 'security', delta: -15 },
          { type: 'flag', key: 'sharedMasterPassword', value: true },
        ],
        goto: 'ep1-mfa',
      },
      {
        id: 'separate-account',
        label: {
          default: 'Don’t share it. Make Maya her own Editor account.',
          kids: 'Say no, then make Maya her own account.',
          teens: 'Nah. Give Maya her own Editor login.',
          adults: 'Decline to share; provision a scoped Editor account for Maya.',
        },
        hint: 'She can finish the chart on her own login, and nobody else learns the master password.',
        safe: true,
        effects: [
          { type: 'score', key: 'security', delta: 10 },
          { type: 'flag', key: 'sharedMasterPassword', value: false },
        ],
        goto: 'ep1-mfa',
      },
    ],
  },
  {
    id: 'ep1-mfa',
    episode: 1,
    part: 1,
    kind: 'choice',
    title: 'Two-Factor Lockout',
    prompt: {
      default:
        'Security Settings finally load. Two more login attempts land while you reach for the mouse. Which second lock goes on?',
      kids: 'Time to add a second lock. Which one do you pick?',
      teens: 'MFA time. Two more attempts just pinged. Pick your second factor.',
      adults: 'Configure multi-factor authentication amid repeated login attempts. Select a factor.',
    },
    choices: [
      {
        id: 'skip',
        label: { default: 'Skip for now.', kids: 'Skip it.', teens: 'Skip MFA for now.', adults: 'Defer MFA setup.' },
        hint: 'Proxy is still guessing. One good guess and they’re straight in.',
        safe: false,
        effects: [
          { type: 'score', key: 'security', delta: -10 },
          { type: 'flag', key: 'skippedMFA', value: true },
        ],
        goto: 'ep1-cliffhanger',
      },
      {
        id: 'sms',
        label: {
          default: 'SMS Text Code.',
          kids: 'Send a code to your phone.',
          teens: 'Use a text-message code.',
          adults: 'Use SMS one-time passcodes.',
        },
        hint: 'Better than nothing, but a code sent by text can still be intercepted.',
        safe: true,
        effects: [
          { type: 'score', key: 'security', delta: 5 },
          { type: 'flag', key: 'usedSmsMFA', value: true },
        ],
        goto: 'ep1-cliffhanger',
      },
      {
        id: 'authenticator',
        label: {
          default: 'Authenticator App / Biometric Passkey.',
          kids: 'Use the special app / your fingerprint.',
          teens: 'Use an authenticator app or passkey.',
          adults: 'Deploy an authenticator app / hardware-backed passkey.',
        },
        hint: 'They can have the password and still not get in.',
        safe: true,
        effects: [
          { type: 'score', key: 'security', delta: 20 },
          { type: 'flag', key: 'usedAuthenticatorMFA', value: true },
        ],
        goto: 'ep1-cliffhanger',
      },
    ],
  },
  {
    id: 'ep1-cliffhanger',
    episode: 1,
    part: 1,
    kind: 'cliffhanger',
    title: 'Cliffhanger',
    text: {
      default:
        'Two minutes later Devon drops a screenshot in the chat. "weird... my email says the showcase account is suspended unless I re-enter my password." Sender: support@oakridge-security.net. Password guessing was the easy part. Now they want your inbox.',
      kids: 'Devon got an email saying his password is wrong. Something feels off...',
      teens: 'Devon: "this email wants me to re-enter my password." Sender: support@oakridge-security.net. Now they’re coming for inboxes.',
      adults:
        'Devon reports a credential-harvesting email from support@oakridge-security.net. The attack has shifted from password guessing to phishing.',
    },
    next: 'ep1-wind-down',
  },

  /* -------------------------------------------------------------------------- */
  /* The wind-down. Episode 1 ends the way a day ends: the room empties, you get */
  /* in the car, you go home, you sleep. Nothing here is a lesson — it is the    */
  /* breathing room that makes the lesson feel earned, and it is where the       */
  /* facilitator asks "what would you have done differently today?".             */
  /* -------------------------------------------------------------------------- */

  {
    id: 'ep1-wind-down',
    episode: 1,
    part: 1,
    kind: 'dialogue',
    title: 'Closing Up',
    lines: [
      {
        speaker: 'maya',
        text: {
          default:
            '"Nobody touches the vault tonight. If Proxy wants the rest of it, they will have to wait until we are awake."',
          kids: '"Nobody touches the big account tonight. We are done for the day."',
          teens: '"Nobody touches the vault tonight. If Proxy wants more, they can wait until we are awake."',
          adults: '"No further changes tonight. Any recovery action waits until we are back with a fresh set of eyes."',
        },
      },
      {
        speaker: 'you',
        text: {
          default: 'You close the tabs. One by one. The hub hums and settles.',
          kids: 'You close the screens. The room gets quiet.',
          teens: 'You close the tabs one by one. The hub hums and settles.',
          adults: 'Sessions are closed out and the room quiets down.',
        },
      },
      {
        speaker: 'maya',
        text: {
          default: '"Go home. Drive safe. Tomorrow we tell the showcase what almost happened."',
          kids: '"Go home! Tomorrow we tell everyone what happened."',
          teens: '"Go home. Drive safe. Tomorrow we tell the showcase what almost happened."',
          adults: '"Go home. Tomorrow we brief the showcase on the attempted compromise."',
        },
      },
    ],
    next: 'ep1-drive',
  },
  {
    id: 'ep1-drive',
    episode: 1,
    part: 1,
    kind: 'narration',
    title: 'The Drive Home',
    text: {
      default: 'Twenty minutes of nothing. Red lights, empty lanes, the same song twice.',
      kids: 'You drive home. It is quiet and dark.',
      teens: 'Twenty minutes of nothing. Red lights, empty lanes, the same song twice.',
      adults: 'The commute home is uneventful — the kind of quiet that only lands after an incident.',
    },
    next: 'ep1-home',
  },
  {
    id: 'ep1-home',
    episode: 1,
    part: 1,
    kind: 'narration',
    title: 'Home',
    text: {
      default:
        'Door locked. Phone on the charger, the way you were told to. The apartment smells like the fridge you did not clean.',
      kids: 'You lock the door and put your phone on the charger.',
      teens:
        'Door locked. Phone on the charger, the way you were told to. The apartment smells like the fridge you did not clean.',
      adults:
        'Door secured. Device on charge. The small, unglamorous hygiene of a day that ended in an incident report.',
    },
    next: 'ep1-sleep',
  },
  {
    id: 'ep1-sleep',
    episode: 1,
    part: 1,
    kind: 'dialogue',
    title: 'Lights Out',
    lines: [
      {
        speaker: 'narrator',
        text: {
          default:
            'You lie there running the day back. The password you almost reused. The email Devon almost answered. Then, finally, nothing.',
          kids: 'You think about today for a bit. Then you fall asleep.',
          teens:
            'You lie there running the day back. The password you almost reused. The email Devon almost answered. Then, nothing.',
          adults:
            'The post-incident replay, the part everyone knows is coming. Then sleep.',
        },
      },
    ],
    next: 'ep1-resolution',
  },
  {
    // In the full game Episode 1 hands off to `ep2-cold-open`. The vertical slice
    // stops here so a session can be played end to end and scored.
    id: 'ep1-resolution',
    episode: 1,
    part: 1,
    kind: 'resolution',
    title: 'Night Over',
    // A resolution is read in the world, in the room the beat stages you in, and
    // only then does the ending screen take over. So it needs a line of its own:
    // without one the box would fall back to printing the title, which is not an
    // ending, it is a heading.
    text: {
      default:
        'Three accounts, three new passwords, two of them saved nowhere but your head. The hub is quiet enough to hear the fridge. You lock up anyway, twice, and take the long way to Route 9.',
      kids: 'You made the accounts safe and turned the lights off. Two locks on every door, and the hub is finally quiet.',
      teens: 'Three accounts locked down, nothing written on a sticky note. The hub goes quiet, and you sit with how close it was.',
      adults:
        'The administrative accounts are closed with unique strong passwords and a second factor. The incident is contained for tonight, not resolved — the log still has an unnamed author.',
    },
  },
]

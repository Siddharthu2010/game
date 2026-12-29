import type { EpisodeMeta, StoryNode } from '../types'

/**
 * Episode 2 — "The Bait" (Part 1: Online Security & Defense).
 *
 * The inbox floods with phishing traps. The player sweeps the messages
 * (url-xray), then runs damage control after Devon clicks an invoice link
 * (recovery-checklist). Follows the episode1 data pattern: export
 * `{ meta, nodes }`, unique ids prefixed `ep2-`, chained with next/goto.
 */

export const episode2Meta: EpisodeMeta = {
  episode: 2,
  part: 1,
  title: 'The Bait',
  subtitle: {
    default: 'Fake sponsors and fake invoices pile up in the inbox.',
    kids: 'A lot of these messages are tricks.',
    teens: 'Every other email is a trap now.',
    adults: 'Phishing emails and malicious ads arrive at the team’s accounts in waves.',
  },
  clock: 'Friday, 9:30 PM',
  entryNode: 'ep2-cold-open',
}

export const episode2Nodes: StoryNode[] = [
  {
    id: 'ep2-cold-open',
    episode: 2,
    part: 1,
    kind: 'dialogue',
    title: 'Cold Open',
    lines: [
      {
        speaker: 'narrator',
        text: 'The print deadline is midnight. The hub inbox has 12 unread. Vendor DMs stack up behind them, and the browser keeps popping on its own.',
      },
      {
        speaker: 'devon',
        text: 'half these look like real sponsors. the other half?? honestly no idea. the logo on one is a hair off, which is the part that bugs me',
      },
      {
        speaker: 'maya',
        text: 'Mrs. Alvarez sent the real room list already, right? Because the folding chairs get labeled from the seating chart, and I can’t print a chart without the room list.',
      },
    ],
    next: 'ep2-alert',
  },
  {
    id: 'ep2-alert',
    episode: 2,
    part: 1,
    kind: 'alert',
    title: 'Inbox Flood',
    severity: 'warn',
    banner:
      'INBOX FLOOD DETECTED. Multiple look-alike sender domains. One message claims the showcase account needs re-verification before funds release.',
    next: 'ep2-sweep',
  },
  {
    id: 'ep2-sweep',
    episode: 2,
    part: 1,
    kind: 'minigame',
    title: 'The Inbox & Ad Sweep',
    miniGame: 'url-xray',
    dataId: 'ep2-url-xray',
    effects: {
      success: [
        { type: 'score', key: 'security', delta: 10 },
        { type: 'flag', key: 'flaggedScamEmails', value: 3 },
      ],
      partial: [
        { type: 'score', key: 'security', delta: 5 },
        { type: 'flag', key: 'flaggedScamEmails', value: 1 },
      ],
      fail: [
        { type: 'score', key: 'security', delta: -10 },
        { type: 'flag', key: 'flaggedScamEmails', value: 0 },
      ],
    },
    next: 'ep2-devon',
  },
  {
    id: 'ep2-devon',
    episode: 2,
    part: 1,
    kind: 'dialogue',
    title: 'The Click',
    lines: [
      {
        speaker: 'devon',
        text: 'ok so, don’t panic. i may have clicked the invoice link. and typed my password. once. maybe',
      },
      {
        speaker: 'maya',
        text: 'You what? Devon. That was one of the traps. From the sweep we just did. I was watching you do it and I thought that looked like the trap.',
      },
      {
        speaker: 'narrator',
        text: 'Devon’s laptop starts doing things on its own. Every pop-up he closes leaves two more. The cursor twitches.',
      },
    ],
    effects: [{ type: 'flag', key: 'clickedScamLink', value: true }],
    next: 'ep2-devon-choice',
  },
  {
    id: 'ep2-devon-choice',
    episode: 2,
    part: 1,
    kind: 'choice',
    title: 'First Response',
    prompt: {
      default:
        'Devon has frozen up. Maya is already reaching across to grab the laptop and "just fix it." What goes first?',
      kids: 'Devon clicked a bad link. What do you do to help?',
      teens: 'Devon clicked it. Maya freaking out. Your move.',
      adults:
        'Devon has compromised credentials on an active session. Maya wants to intervene directly. What is your first action?',
    },
    choices: [
      {
        id: 'isolate',
        label: {
          default: 'Pull Devon’s laptop off the network. Now.',
          kids: 'Unplug Devon’s laptop from the internet.',
          teens: 'Cut the laptop off the network.',
          adults: 'Isolate Devon’s device from the network immediately.',
        },
        hint: 'Whatever else is broken, at least it can’t spread while you work.',
        safe: true,
        effects: [{ type: 'score', key: 'security', delta: 10 }],
        goto: 'ep2-recovery',
      },
      {
        id: 'email-back',
        label: {
          default: 'Write back to the sender and demand they delete the data.',
          kids: 'Reply and tell the bad email to stop.',
          teens: 'Hit reply on the scammer.',
          adults: 'Reply to the phishing sender to contest the breach.',
        },
        hint: 'That tells them the address is watched. Expect a second wave.',
        safe: false,
        effects: [{ type: 'score', key: 'security', delta: -10 }],
        goto: 'ep2-recovery',
      },
      {
        id: 'reboot',
        label: {
          default: 'Reboot the laptop and hope for the best.',
          kids: 'Restart it and hope it fixes itself.',
          teens: 'Reboot and hope.',
          adults: 'Restart the device and hope the session clears.',
        },
        hint: 'The pop-ups come back, and so does the thief. Your password is still theirs.',
        safe: false,
        effects: [{ type: 'score', key: 'security', delta: -5 }],
        goto: 'ep2-recovery',
      },
    ],
  },
  {
    id: 'ep2-recovery',
    episode: 2,
    part: 1,
    kind: 'minigame',
    title: 'Damage Control',
    miniGame: 'recovery-checklist',
    dataId: 'ep2-recovery-checklist',
    effects: {
      success: [
        { type: 'score', key: 'security', delta: 15 },
        { type: 'flag', key: 'recoveredDevonCorrectly', value: true },
      ],
      partial: [
        { type: 'score', key: 'security', delta: 5 },
        { type: 'flag', key: 'recoveredDevonCorrectly', value: false },
      ],
      fail: [
        { type: 'score', key: 'security', delta: -10 },
        { type: 'flag', key: 'recoveredDevonCorrectly', value: false },
      ],
    },
    next: 'ep2-aftermath',
  },
  {
    id: 'ep2-aftermath',
    episode: 2,
    part: 1,
    kind: 'dialogue',
    title: 'Aftermath',
    lines: [
      {
        speaker: 'narrator',
        text: 'The pop-ups stop. Devon’s account is locked down, for now at least. Nobody says anything for a second.',
      },
      {
        speaker: 'maya',
        text: 'Okay. That was close. But who even knew the showcase was this Friday? The flyers only went up yesterday, and those are just on the gym doors.',
      },
      {
        speaker: 'devon',
        text: 'they’ve been watching us this whole time. and they’re, like, really good at it',
      },
    ],
    next: 'ep2-cliffhanger',
  },
  {
    id: 'ep2-cliffhanger',
    episode: 2,
    part: 1,
    kind: 'cliffhanger',
    title: 'Cliffhanger',
    text: {
      default:
        'Nobody sleeps yet. A 15-second video hits the public channel. Mrs. Alvarez, on camera, "canceling the showcase." Shared a few hundred times already. Her voice though. Something about it doesn’t sit right.',
      kids: 'A video says Mrs. Alvarez canceled the showcase. But it doesn’t look like her...',
      teens: 'A clip of Mrs. Alvarez "canceling" the showcase is going around fast. Something’s off.',
      adults:
        'A synthetic video of Director Alvarez announcing a showcase cancellation spreads rapidly. Forensic anomalies suggest fabrication.',
    },
    next: 'ep3-cold-open',
  },
]

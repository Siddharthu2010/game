import type { EpisodeMeta, StoryNode } from '../types'

/**
 * Episode 4 — "The Imposter" (Part 2: Online Security & Defense).
 *
 * Picks up Episode 3's cliffhanger: an inbound call + chat from a purported
 * "Oakridge IT Security" desk opens a real-time social-engineering attempt to
 * steal the player's 6-digit verification code. The player decides whether to
 * trust the caller (choice), survives the interrogation (scammer-chat), then
 * decides the follow-through (choice). Ends on a cliffhanger that hands off to
 * Episode 5. Follows the episode1/2/3 data pattern: export
 * `{ meta, nodes }`, unique ids prefixed `ep4-`, chained with next/goto.
 */

export const episode4Meta: EpisodeMeta = {
  episode: 4,
  part: 2,
  title: 'The Imposter',
  subtitle: {
    default: 'Someone calls pretending to be IT, in an awful hurry, for a 6-digit code.',
    kids: 'A fake helper calls and wants your secret number. Don\'t give it.',
    teens: 'Somebody in an IT voice is racing you to hand over your 6-digit code.',
    adults: 'Live voice and chat impersonation, aimed squarely at your one-time code.',
  },
  clock: 'Saturday, 11:30 AM',
  entryNode: 'ep4-cold-open',
}

export const episode4Nodes: StoryNode[] = [
  {
    id: 'ep4-cold-open',
    episode: 4,
    part: 2,
    kind: 'dialogue',
    title: 'Cold Open',
    lines: [
      {
        speaker: 'narrator',
        text: 'The phone rings before you even find the chat widget. A calm voice gives a name: "Oakridge IT Security." He has your name. He knows about the showcase, and about Devon\'s gaming booth.',
      },
      {
        speaker: 'maya',
        text: 'That\'s not how IT works. They email. Nobody calls this center on a Saturday unless the coffee urn has exploded. And the sign-in sheets are fine, I checked them twice. So what is this?',
      },
      {
        speaker: 'you',
        text: 'They say my account gets deleted in ten minutes. Very sure of themselves.',
      },
      {
        speaker: 'devon',
        text: 'wait, don\'t read them anything. ok so maybe it\'s just me but that whole speech sounded written down',
      },
    ],
    next: 'ep4-alert',
  },
  {
    id: 'ep4-alert',
    episode: 4,
    part: 2,
    kind: 'alert',
    title: 'Imposter On The Line',
    severity: 'danger',
    banner:
      'INBOUND CALL + CHAT. "Oakridge IT Security." Unknown number. Caller already references private team details. Pressure tactic: "account deletion in 10:00."',
    next: 'ep4-trust',
  },
  {
    id: 'ep4-trust',
    episode: 4,
    part: 2,
    kind: 'choice',
    title: 'Trust The Voice?',
    prompt: {
      default:
        'The caller runs the countdown again and says you just need to "confirm your identity to stop the deletion." Is this actually IT?',
      kids: 'The caller says your account is going to be deleted. Do you believe them?',
      teens: 'The "rep" is rushing. Confirm your identity or the account goes. You believe that?',
      adults:
        'There is a deadline, and a request to verify yourself to meet it. Does this behave like your legitimate IT department?',
    },
    choices: [
      {
        id: 'trust',
        label: {
          default: 'Probably real IT. Answer the questions and help them fix it.',
          kids: 'They\'re IT. Just do what they say.',
          teens: 'It\'s IT. Just answer already.',
          adults: 'Cooperate with the caller and follow their instructions to resolve it.',
        },
        hint: 'Two years of help-desk emails and nobody from IT has ever asked for a code.',
        safe: false,
        effects: [{ type: 'score', key: 'security', delta: -10 }],
        goto: 'ep4-scammer',
      },
      {
        id: 'doubt',
        label: {
          default: 'Something\'s off. I\'ll verify this myself.',
          kids: 'No. I\'m going to check it myself.',
          teens: 'Doesn\'t sit right. Verifying on my own.',
          adults: 'Treat as unverified and confirm through a separate channel.',
        },
        hint: 'Being suspicious costs you thirty seconds at most.',
        safe: true,
        effects: [{ type: 'score', key: 'security', delta: 10 }],
        goto: 'ep4-scammer',
      },
      {
        id: 'fear',
        label: {
          default: 'I can\'t lose this account. Fine, whatever they want.',
          kids: 'I don\'t want to lose it. I\'ll do what they want.',
          teens: 'Too scared to risk it. I\'ll just say what they want.',
          adults: 'Comply, to avoid any chance of losing the account.',
        },
        hint: 'The ten-minute countdown exists so you skip the checking part.',
        safe: false,
        effects: [{ type: 'score', key: 'security', delta: -15 }],
        goto: 'ep4-scammer',
      },
    ],
  },
  {
    id: 'ep4-scammer',
    episode: 4,
    part: 2,
    kind: 'minigame',
    title: 'The Interrogation',
    miniGame: 'scammer-chat',
    dataId: 'ep4-scammer-chat',
    timerSeconds: 120,
    effects: {
      success: [
        { type: 'score', key: 'security', delta: 15 },
        { type: 'score', key: 'aiSmarts', delta: 5 },
        { type: 'flag', key: 'verifiedOutOfBand', value: true },
      ],
      partial: [{ type: 'score', key: 'security', delta: 5 }],
      fail: [
        { type: 'score', key: 'security', delta: -20 },
        { type: 'flag', key: 'readVerificationCode', value: true },
      ],
    },
    next: 'ep4-out-of-band',
  },
  {
    id: 'ep4-out-of-band',
    episode: 4,
    part: 2,
    kind: 'choice',
    title: 'Loose Ends',
    prompt: {
      default: 'The caller is gone. That leaves whatever just happened sitting on the table between you and the others.',
      kids: 'The call is over. What do you do now?',
      teens: 'The call\'s dead. Now what?',
      adults: 'The impersonation call has ended. What do you do with it?',
    },
    choices: [
      {
        id: 'report',
        label: {
          default: 'Call the real IT desk, report it, and save the number.',
          kids: 'Tell the real IT people so nobody else falls for it.',
          teens: 'Report it to actual IT. Keep the number.',
          adults: 'Report the attempt to IT and preserve the caller number.',
        },
        hint: 'IT can flag the number before the next person picks up cold.',
        safe: true,
        effects: [
          { type: 'score', key: 'security', delta: 10 },
          { type: 'flag', key: 'verifiedOutOfBand', value: true },
        ],
        goto: 'ep4-aftermath',
      },
      {
        id: 'quiet',
        label: {
          default: 'Drop it. It\'s handled. Nobody else needs to know.',
          kids: 'Say nothing, so nobody knows what happened.',
          teens: 'Move on. Don\'t tell anyone.',
          adults: 'No report. Handle it privately.',
        },
        hint: 'Nobody hears about the call, so the next target meets it with no warning.',
        safe: false,
        effects: [{ type: 'score', key: 'security', delta: -10 }],
        goto: 'ep4-aftermath',
      },
      {
        id: 'warn-public',
        label: {
          default: 'Screenshot the call and post it publicly so everyone sees it.',
          kids: 'Share it everywhere so nobody gets fooled.',
          teens: 'Screenshot it and post it for everyone.',
          adults: 'Publicize the incident to warn the wider community.',
        },
        hint: 'Warning people is good. Publishing their exact script so two hundred people can try it is less good.',
        safe: false,
        effects: [{ type: 'score', key: 'security', delta: -5 }],
        goto: 'ep4-aftermath',
      },
    ],
  },
  {
    id: 'ep4-aftermath',
    episode: 4,
    part: 2,
    kind: 'dialogue',
    title: 'Aftermath',
    lines: [
      {
        speaker: 'narrator',
        text: 'The line dies. No deletion, no breach. Just a practiced lie from someone who reads your team\'s posts.',
      },
      {
        speaker: 'maya',
        text: 'I had the clipboard up. The code was on the corner of it and I was one sentence from reading it out loud. I could have just',
      },
      {
        speaker: 'devon',
        text: 'they knew about the booth, maya. since when does real IT know what table mine is at',
      },
    ],
    next: 'ep4-proxy',
  },
  {
    id: 'ep4-proxy',
    episode: 4,
    part: 2,
    kind: 'dialogue',
    title: 'A New Handle',
    lines: [
      {
        speaker: 'narrator',
        text: 'A DM slides into the team channel. New handle. No intro.',
      },
      {
        speaker: 'proxy',
        text: 'hey. you handled the call well. genuinely, good for you. though the code was only ever one door. just saying.',
      },
      {
        speaker: 'proxy',
        text: 'small favor, if you\'re taking requests: post a little less? the geotags, the late night at the center photos, i\'ve kept up with all of it this week. sunday sounds fun.',
      },
    ],
    next: 'ep4-cliffhanger',
  },
  {
    id: 'ep4-cliffhanger',
    episode: 4,
    part: 2,
    kind: 'cliffhanger',
    title: 'Cliffhanger',
    text: {
      default:
        'Mrs. Alvarez reads the message twice, then takes her glasses off. "This is not one lonely scam call. Someone has been following every post we make. They know that gym will be full of children on Sunday." Her voice stays level. Too level.',
      kids: 'Mrs. Alvarez reads it very slowly. "They have been reading everything we post. They know all about Sunday."',
      teens: 'Mrs. Alvarez reads it twice. "All week. They\'ve been watching our posts all week, and they know where we\'ll be Sunday."',
      adults:
        'Mrs. Alvarez reads it twice, then says the quiet part plainly: this is reconnaissance, assembled entirely from public posts, with Sunday\'s event as the collection point.',
    },
    next: 'ep5-cold-open',
  },
]

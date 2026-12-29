import type { EpisodeMeta, StoryNode } from '../types'

/**
 * Episode 3 — "Real or Synthetic?" (Part 2: Artificial Intelligence).
 *
 * A deepfake of Mrs. Alvarez "canceling" the showcase goes viral. The player
 * verifies it (disinformation-desk), sorts AI tasks by privacy risk
 * (ai-task-sort), and dodges a fake CAPTCHA (bot-wall). Follows the episode1
 * data pattern: export `{ meta, nodes }`, unique ids prefixed `ep3-`.
 */

export const episode3Meta: EpisodeMeta = {
  episode: 3,
  part: 2,
  title: 'Real or Synthetic?',
  subtitle: {
    default: 'A fake video of Mrs. Alvarez is going around. And somebody on the team just pasted the roster into a chatbot.',
    kids: 'A video that isn\'t real is spreading fast. And someone is typing secrets into a chatbot.',
    teens: 'A deepfake is picking up speed. So is the roster-pasting.',
    adults: 'Synthetic media circulating without verification, plus a data-leak risk from casual chatbot use.',
  },
  clock: 'Saturday, 10:00 AM',
  entryNode: 'ep3-cold-open',
}

export const episode3Nodes: StoryNode[] = [
  {
    id: 'ep3-cold-open',
    episode: 3,
    part: 2,
    kind: 'dialogue',
    title: 'Cold Open',
    lines: [
      {
        speaker: 'narrator',
        text: 'The public Discord won\'t stop scrolling. Fifteen seconds, vertical, Mrs. Alvarez "canceling the showcase." It\'s already in every group chat.',
      },
      {
        speaker: 'maya',
        text: 'Two sponsors have called the front desk. I keep glancing at the banner by the door like it\'s got an answer in it. I mean, do we say something? Do we cancel?',
      },
      {
        speaker: 'devon',
        text: 'ok so i have the free ai chatbot open. im pasting the whole roster in so it drafts replies for us. what\'s the worst that happens',
      },
    ],
    next: 'ep3-alert',
  },
  {
    id: 'ep3-alert',
    episode: 3,
    part: 2,
    kind: 'alert',
    title: 'Viral Alert',
    severity: 'danger',
    banner:
      'TRENDING: "Principal cancels showcase." Posted by @oakridge_leaks_2026, an account made this morning. The verified district feed has not confirmed anything.',
    next: 'ep3-disinfo',
  },
  {
    id: 'ep3-disinfo',
    episode: 3,
    part: 2,
    kind: 'minigame',
    title: 'The Disinformation Desk',
    miniGame: 'disinformation-desk',
    dataId: 'ep3-disinformation-desk',
    effects: {
      success: [
        { type: 'score', key: 'aiSmarts', delta: 15 },
        { type: 'flag', key: 'debunkedFakeVideo', value: true },
      ],
      partial: [{ type: 'score', key: 'aiSmarts', delta: 5 }],
      fail: [
        { type: 'score', key: 'aiSmarts', delta: -10 },
        { type: 'flag', key: 'debunkedFakeVideo', value: false },
      ],
    },
    next: 'ep3-share',
  },
  {
    id: 'ep3-share',
    episode: 3,
    part: 2,
    kind: 'choice',
    title: 'Going Public',
    prompt: {
      default:
        'Warped hands. Flat voice. An account created this morning. So how do you tell people the video is fake without making it travel further?',
      kids: 'You know the video isn\'t real. How do you tell the others?',
      teens: 'You clocked the tells. How do you warn people without giving the clip more views?',
      adults:
        'You have the evidence in hand. The question is how to correct the record without handing the clip a bigger audience.',
    },
    choices: [
      {
        id: 'verified-debunk',
        label: {
          default: 'Post a calm debunk that links the official district statement.',
          kids: 'Share the real news from the school so everyone knows it\'s fake.',
          teens: 'Post a debunk with the verified source link.',
          adults: 'Publish a measured debunk citing the verified district feed.',
        },
        hint: 'People get the correction from the district\'s own feed, and the clip stops growing.',
        safe: true,
        effects: [
          { type: 'score', key: 'aiSmarts', delta: 10 },
          { type: 'flag', key: 'debunkedFakeVideo', value: true },
        ],
        goto: 'ep3-ai-sort',
      },
      {
        id: 'quote-fake',
        label: {
          default: 'Repost the clip with "FAKE!!" plastered on it so people see the truth too.',
          kids: 'Share it again with a big fake warning so everyone knows.',
          teens: 'Quote it with a huge "FAKE" over the top.',
          adults: 'Repost the clip with a warning label so more people see the correction.',
        },
        hint: 'Every repost feeds the fake to people who would never have found the debunk.',
        safe: false,
        effects: [{ type: 'score', key: 'aiSmarts', delta: -10 }],
        goto: 'ep3-ai-sort',
      },
      {
        id: 'stay-quiet',
        label: {
          default: 'Say nothing and hope it dies down on its own.',
          kids: 'Say nothing and wait for it to go away.',
          teens: 'Stay quiet. Let it blow over.',
          adults: 'Make no public statement and wait for interest to fade.',
        },
        hint: 'Nobody corrects it, so the sponsors keep calling and the clip keeps moving.',
        safe: false,
        effects: [{ type: 'score', key: 'aiSmarts', delta: -5 }],
        goto: 'ep3-ai-sort',
      },
    ],
  },
  {
    id: 'ep3-ai-sort',
    episode: 3,
    part: 2,
    kind: 'minigame',
    title: 'AI Triage',
    miniGame: 'ai-task-sort',
    dataId: 'ep3-ai-task-sort',
    effects: {
      success: [
        { type: 'score', key: 'privacy', delta: 10 },
        { type: 'flag', key: 'redactedAttendeePii', value: true },
        { type: 'flag', key: 'usedAiForForbiddenTask', value: false },
      ],
      partial: [
        { type: 'score', key: 'privacy', delta: 5 },
        { type: 'flag', key: 'usedAiForForbiddenTask', value: false },
      ],
      fail: [
        { type: 'score', key: 'privacy', delta: -10 },
        { type: 'flag', key: 'redactedAttendeePii', value: false },
        { type: 'flag', key: 'usedAiForForbiddenTask', value: true },
      ],
    },
    next: 'ep3-bot-wall',
  },
  {
    id: 'ep3-bot-wall',
    episode: 3,
    part: 2,
    kind: 'minigame',
    title: 'The Bot Wall',
    miniGame: 'bot-wall',
    dataId: 'ep3-bot-wall',
    effects: {
      success: [
        { type: 'score', key: 'aiSmarts', delta: 10 },
        { type: 'flag', key: 'caughtFakeCaptcha', value: true },
      ],
      partial: [{ type: 'score', key: 'aiSmarts', delta: 5 }],
      fail: [
        { type: 'score', key: 'aiSmarts', delta: -10 },
        { type: 'flag', key: 'caughtFakeCaptcha', value: false },
      ],
    },
    next: 'ep3-cliffhanger',
  },
  {
    id: 'ep3-cliffhanger',
    episode: 3,
    part: 2,
    kind: 'cliffhanger',
    title: 'Cliffhanger',
    text: {
      default:
        'You get maybe a minute of relief. A chat widget slides up, then the phone rings. Caller ID says "Oakridge IT Security." The voice is calm, businesslike, and already knows your name.',
      kids: 'You barely get to relax before your phone rings. A friendly voice says there is an emergency with your account.',
      teens: 'Relief lasts about ninety seconds. Chat widget, then a call from "Oakridge IT Security." They have your name already.',
      adults:
        'The team gets roughly one uninterrupted minute before an inbound call and a chat widget arrive together, labeled "Oakridge IT Security." The caller opens with your name and a prepared script.',
    },
    next: 'ep4-cold-open',
  },
]

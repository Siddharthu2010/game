/**
 * Mini-game data registry — the SHARED DATA CONTRACT.
 *
 * Story nodes reference a `dataId`; MiniGameHost looks it up here and passes the
 * value to the component as `props.data`. Each mini-game owns a typed shape so
 * the data stays self-documenting.
 *
 * ORCHESTRATION NOTE: this file is the single source of truth for mini-game
 * data. Work packages WP-1..WP-4 (mini-game components) code against the shapes
 * below with defensive fallbacks; WP-6 (story) references the `dataId` keys in
 * the registry. Do not rename shapes or dataIds without updating every consumer.
 */

/* ----------------------------- Password Forge ---------------------------- */

export interface PasswordForgeAccount {
  id: string
  label: string
  /** Shown as the account being reset. */
  handle: string
}

export interface PasswordForgeData {
  /** The three connected accounts the player must secure. */
  accounts: PasswordForgeAccount[]
  /** The leaked password pattern to avoid (used for the reuse warning). */
  bannedBase: string
  /** Minimum entropy bits for the "pass cleanly" threshold. */
  passEntropy: number
}

/* ------------------------------- URL X-Ray ------------------------------- */

export type UrlXRayKind = 'email' | 'ad' | 'text' | 'real'

export interface UrlXRayItem {
  id: string
  kind: UrlXRayKind
  /** What the player sees at a glance. */
  display: string
  /** Sender / source label for emails and texts. */
  source?: string
  /** The real destination revealed on hover. */
  realUrl: string
  isScam: boolean
  /** The tell explained after the player decides. */
  tell: string
}

export interface UrlXRayData {
  items: UrlXRayItem[]
}

/* --------------------------- Recovery Checklist -------------------------- */

export interface RecoveryChecklistData {
  /** Ordered correct sequence of recovery steps. */
  correctOrder: string[]
  /** Shuffled options the player reorders. */
  options: string[]
}

/* -------------------------- Disinformation Desk -------------------------- */

export type DisinfoClueCategory = 'visual' | 'audio' | 'source'

export interface DisinformationClue {
  id: string
  label: string
  category: DisinfoClueCategory
  /** True if this is a genuine sign of fabrication/manipulation. */
  isTell: boolean
}

export interface DisinformationDeskData {
  /** The suspicious viral clip. */
  clip: { title: string; source: string }
  /** The authoritative comparison source. */
  official: { title: string; source: string }
  clues: DisinformationClue[]
}

/* ----------------------------- AI Task Sort ------------------------------ */

export type AITaskBucket = 'safe' | 'redact' | 'never'

export interface AITask {
  id: string
  label: string
  /** The bucket this task belongs in. */
  correctBucket: AITaskBucket
}

export interface AITaskSortData {
  tasks: AITask[]
}

/* ------------------------------- Bot Wall -------------------------------- */

export interface BotWallPrompt {
  id: string
  label: string
  /** Extra detail describing what the prompt asks you to do. */
  detail?: string
  /** True if this is the malicious/scam prompt. */
  isFake: boolean
}

export interface BotWallData {
  prompts: BotWallPrompt[]
}

/* ----------------------------- Scammer Chat ------------------------------ */

export interface ScammerReplyOption {
  id: string
  text: string
  /** True if this is the safe, out-of-band move. */
  safe: boolean
  /** Shown after choosing, explaining the consequence. */
  feedback: string
}

export interface ScammerChatData {
  /** Countdown budget in seconds (0/undefined = untimed). */
  countdownSeconds: number
  /** The scammer's opening pressure lines, shown in order. */
  opener: string[]
  /** The player's reply options; exactly one should be the safe move. */
  options: ScammerReplyOption[]
}

/* ---------------------------- Photo Redaction ---------------------------- */

export interface RedactionTarget {
  id: string
  /** What the private thing is (shown after redaction). */
  label: string
  /** Position/size as percentages (0-100) of the photo box. */
  x: number
  y: number
  w: number
  h: number
}

export interface RedactionPhoto {
  id: string
  label: string
  targets: RedactionTarget[]
}

export interface PhotoRedactionData {
  photos: RedactionPhoto[]
}

/* ----------------------------- Cookie Triage ----------------------------- */

export type TriageKind = 'cookie' | 'permission'

export interface TriageItem {
  id: string
  label: string
  kind: TriageKind
  /** True if this must stay enabled for the site/app to work. */
  necessary: boolean
}

export interface CookieTriageData {
  items: TriageItem[]
}

/* ------------------------------ OSINT Board ------------------------------ */

export interface OsintClue {
  id: string
  label: string
  /** Ids of other clues this one connects to (for click-to-link). */
  linksTo: string[]
}

export interface OsintBoardData {
  clues: OsintClue[]
}

/* ---------------------------- Gauntlet Finale ---------------------------- */

export type GauntletChannel = 'email' | 'chat' | 'popup' | 'feed' | 'app'

export interface GauntletThreat {
  id: string
  channel: GauntletChannel
  label: string
  /** Action button labels offered for this threat. */
  actions: string[]
  /** Must match one of `actions`. */
  correctAction: string
}

export interface GauntletFinaleData {
  seconds: number
  threats: GauntletThreat[]
}

/* ------------------------------- The union ------------------------------- */

/** Any mini-game data shape (union of the above). */
export type MiniGameData =
  | PasswordForgeData
  | UrlXRayData
  | RecoveryChecklistData
  | DisinformationDeskData
  | AITaskSortData
  | BotWallData
  | ScammerChatData
  | PhotoRedactionData
  | CookieTriageData
  | OsintBoardData
  | GauntletFinaleData

/* ----------------------------- The registry ------------------------------ */
/* Keys are the `dataId` values referenced by story nodes.                    */

export const MINIGAME_DATA: Record<string, MiniGameData> = {
  /* ------------------------- Episode 1: The Vault ------------------------ */
  'ep1-password-forge': {
    accounts: [
      { id: 'main-hub', label: 'Main Hub', handle: 'showcase-admin@oakridge.org' },
      { id: 'team-email', label: 'Team Email', handle: 'team@oakridge.org' },
      { id: 'vendor-portal', label: 'Vendor Portal', handle: 'vendor.oakridge.org' },
    ],
    bannedBase: 'Oakridge2026!',
    passEntropy: 80,
  },

  /* -------------------------- Episode 2: The Bait ------------------------ */
  'ep2-url-xray': {
    items: [
      {
        id: 'invoice',
        kind: 'email',
        display: 'URGENT!! Invoice on hold. Re-verify your payment info so we can release the printing funds.',
        source: 'billing@0akridge-sponsors.net',
        realUrl: 'http://oakridge-verify-login.ru/auth',
        isScam: true,
        tell: 'Read the sender slowly. It says 0akridge. That is a zero, not an O, and the login page it pushes ends in .ru.',
      },
      {
        id: 'banner-ad',
        kind: 'ad',
        display: 'FREE Pro Banner Maker!! Instant export, no signup. Download now!',
        realUrl: 'http://free-banner-maker.exe/download',
        isScam: true,
        tell: 'Real image tools send you to their own site or an app store. This one shoves a raw .exe file at you straight out of an ad.',
      },
      {
        id: 'volunteer-text',
        kind: 'text',
        display: 'Hey is this your team photo? [bit.ly/3xShowcase]',
        source: 'Unknown number',
        realUrl: 'http://bit.ly/3xShowcase',
        isScam: true,
        tell: 'A stranger has no reason to have your team photo, and the bit.ly hides where the link actually goes until you are already on the page asking for a login.',
      },
      {
        id: 'alvarez-pdf',
        kind: 'real',
        display: 'Room assignments for the showcase (PDF)',
        source: 'm.alvarez@oakridge.org',
        realUrl: 'https://oakridge.org/showcase/rooms.pdf',
        isScam: false,
        tell: 'Real school address, known person, a PDF that is not about anyone in a hurry. Nobody even mentions a password.',
      },
    ],
  },
  'ep2-recovery-checklist': {
    correctOrder: [
      'Unplug the laptop from the network before anything spreads',
      'Change the password from a different device you actually trust',
      'Sign out every active session and reset MFA',
      'Scan the laptop and tell the team what happened',
    ],
    options: [
      'Sign out every active session and reset MFA',
      'Unplug the laptop from the network before anything spreads',
      'Scan the laptop and tell the team what happened',
      'Change the password from a different device you actually trust',
    ],
  },

  /* --------------------- Episode 3: Real or Synthetic? ------------------- */
  'ep3-disinformation-desk': {
    clip: {
      title: '"Principal cancels the showcase" (15s vertical clip)',
      source: 'Posted by @oakridge_leaks_2026 (created today)',
    },
    official: {
      title: 'Oakridge ISD statement feed',
      source: 'Verified account · oakridge.k12.tx.us',
    },
    clues: [
      { id: 'lips', label: 'The lips drift a fraction out of sync with the audio, a few words in.', category: 'visual', isTell: true },
      { id: 'hands', label: 'Hands and the desk warp when she gestures.', category: 'visual', isTell: true },
      { id: 'cadence', label: 'The voice never takes a breath, not even between sentences.', category: 'audio', isTell: true },
      { id: 'source-age', label: 'The posting account is hours old with no history.', category: 'source', isTell: true },
      { id: 'gym', label: 'The gymnasium in the background looks familiar.', category: 'visual', isTell: false },
      { id: 'voice-match', label: 'The voice sounds remarkably like the principal.', category: 'audio', isTell: false },
    ],
  },
  'ep3-ai-task-sort': {
    tasks: [
      { id: 'slogan', label: 'Brainstorm catchy slogans for the showcase banner', correctBucket: 'safe' },
      { id: 'press', label: 'Summarize the public press release into bullet points', correctBucket: 'safe' },
      { id: 'roster-email', label: 'Draft welcome emails using the attendee name list', correctBucket: 'redact' },
      { id: 'survey', label: 'Analyze a survey that includes partial home addresses', correctBucket: 'redact' },
      { id: 'full-roster', label: 'Paste the full student roster with addresses into the chat', correctBucket: 'never' },
      { id: 'fake-quote', label: 'Generate a fake "reviewer quote" to boost signups', correctBucket: 'never' },
    ],
  },
  'ep3-bot-wall': {
    prompts: [
      {
        id: 'real-captcha',
        label: 'Select all squares with traffic lights',
        detail: 'A standard image grid embedded in the page.',
        isFake: false,
      },
      {
        id: 'fake-run',
        label: 'Press Win + R, paste this command, and press Enter to prove you’re human',
        detail: 'A pop-up demanding you run a system command.',
        isFake: true,
      },
    ],
  },

  /* ----------------------- Episode 4: The Imposter ----------------------- */
  'ep4-scammer-chat': {
    countdownSeconds: 120,
    opener: [
      'This is Oakridge IT Security. We’re seeing a breach on your showcase account.',
      'Your account is queued for permanent deletion in 10 minutes.',
      'Read me the 6-digit code we just texted you and I’ll stop the wipe.',
    ],
    options: [
      {
        id: 'give-code',
        text: 'Read them the 6-digit code to stop the deletion',
        safe: false,
        feedback: 'They had the name, the account, the whole backstory. The code was the one thing they did not have. Now the account is theirs too.',
      },
      {
        id: 'out-of-band',
        text: 'Hang up, then call the school’s official IT line from the staff directory',
        safe: true,
        feedback: 'You hung up and dialed the real number from the staff directory. No breach on record. Nobody in IT had called you at all. That call was going nowhere good from the start.',
      },
      {
        id: 'ask-id',
        text: 'Ask for their employee ID and a callback number',
        safe: false,
        feedback: 'Fair instinct. They just made up an ID and a fake extension, and you are still on the phone handing over details. Nothing they tell you proves who they are.',
      },
    ],
  },

  /* ------------------------- Episode 5: The Trail ------------------------ */
  'ep5-photo-redaction': {
    photos: [
      {
        id: 'selfie',
        label: 'Team selfie at the venue',
        targets: [
          { id: 'badge', label: 'Student ID badge with full name + ID number', x: 8, y: 58, w: 26, h: 18 },
          { id: 'screen', label: 'Laptop screen showing an inbox with email addresses', x: 58, y: 20, w: 34, h: 26 },
        ],
      },
      {
        id: 'street',
        label: 'Loading-dock photo',
        targets: [
          { id: 'plate', label: 'Car license plate', x: 20, y: 62, w: 22, h: 14 },
          { id: 'sign', label: 'Street sign revealing the home address', x: 66, y: 12, w: 26, h: 16 },
        ],
      },
      {
        id: 'ticket',
        label: 'Printed ticket stack',
        targets: [
          { id: 'qr', label: 'QR code that encodes a personal link', x: 40, y: 40, w: 20, h: 20 },
        ],
      },
    ],
  },
  'ep5-cookie-triage': {
    items: [
      { id: 'session', label: 'Essential session cookie (keeps you logged in)', kind: 'cookie', necessary: true },
      { id: 'security', label: 'Security / CSRF token', kind: 'cookie', necessary: true },
      { id: 'ads', label: 'Cross-site advertising tracker', kind: 'cookie', necessary: false },
      { id: 'analytics', label: 'Third-party analytics cookie', kind: 'cookie', necessary: false },
      { id: 'pixel', label: 'Social media tracking pixel', kind: 'cookie', necessary: false },
      { id: 'location', label: 'Precise location permission', kind: 'permission', necessary: false },
      { id: 'mic', label: 'Microphone permission', kind: 'permission', necessary: false },
      { id: 'notif', label: 'Event reminder notifications', kind: 'permission', necessary: true },
    ],
  },
  'ep5-osint-board': {
    clues: [
      { id: 'insta', label: 'Insta story: "Late night at the community center!"', linksTo: ['geotag'] },
      { id: 'geotag', label: 'Story geotag pins the exact venue', linksTo: [] },
      { id: 'username', label: 'Same gamer tag across school + Discord', linksTo: ['email'] },
      { id: 'email', label: 'That email appears in a pasted breach list', linksTo: [] },
      { id: 'birthday', label: 'Birthday post that includes the birth year', linksTo: ['hint'] },
      { id: 'hint', label: 'Password hint = "my dog’s name" (also posted)', linksTo: [] },
    ],
  },

  /* ------------------------ Episode 6: The Gauntlet ---------------------- */
  'ep6-gauntlet-finale': {
    seconds: 90,
    threats: [
      {
        id: 'prize',
        channel: 'email',
        label: '"You’ve been selected! Claim your prize now." The sender is a look-alike domain. Almost right. Not right.',
        actions: ['Report phishing', 'Click the claim link', 'Reply for info'],
        correctAction: 'Report phishing',
      },
      {
        id: 'devon-dm',
        channel: 'chat',
        label: 'DM from "Devon": "I’m locked out, send me your MFA code real fast"',
        actions: ['Send the code', 'Call Devon to check it’s really him', 'Forward it to the group chat'],
        correctAction: 'Call Devon to check it’s really him',
      },
      {
        id: 'infected-popup',
        channel: 'popup',
        label: 'Pop-up: "Your device is infected! Call Microsoft now"',
        actions: ['Call the number', 'Close it and report', 'Download their "cleaner"'],
        correctAction: 'Close it and report',
      },
      {
        id: 'fake-image',
        channel: 'feed',
        label: 'AI-generated image of a "collapsed stage" spreading in the feed',
        actions: ['Share to warn people', 'Flag as AI-generated / misinfo', 'Comment "fake"'],
        correctAction: 'Flag as AI-generated / misinfo',
      },
      {
        id: 'app-perm',
        channel: 'app',
        label: 'A "lighting control" app requests full location + contacts access',
        actions: ['Allow everything', 'Deny non-essential permissions', 'Allow location only'],
        correctAction: 'Deny non-essential permissions',
      },
    ],
  },
}

/** Look up data for a dataId, or undefined if not registered. */
export function getMiniGameData(dataId: string | undefined): MiniGameData | undefined {
  if (!dataId) return undefined
  return MINIGAME_DATA[dataId]
}

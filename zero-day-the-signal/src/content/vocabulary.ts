import type { AudienceTier, LocalizedText } from '../types'
import { resolveText } from '../utils/text'

/**
 * Shared, tier-aware phrasing for key security concepts. Story beats and
 * mini-games can reference these so the same idea reads age-appropriately
 * everywhere, instead of duplicating wording across six episodes.
 */
export const GLOSSARY = {
  phishing: {
    default: 'Phishing is a fake message built to make you hand over a password, a code, or money.',
    kids: 'Phishing is when a message pretends to be someone you know so you click a bad link or give away your password.',
    teens: 'A scam message dressed up as your school or your bank, aimed straight at your login.',
    adults: 'Fraudulent messages impersonating trusted senders to trick recipients into revealing credentials or approving payments.',
  },
  mfa: {
    default: 'Two-factor authentication means your password alone is not enough. It wants a second thing, usually your phone.',
    kids: 'Two-step login asks for two things to get in, your password and your phone. A stolen password by itself does not open the door.',
    teens: '2FA is your password plus a second proof, like a code on your phone. A leaked password stops being the end of the world.',
    adults: 'Multi-factor authentication requires a second factor beyond the password, such as a device or a biometric, so a stolen password alone does not grant access.',
  },
  osint: {
    default: 'Open-source intelligence is strangers building a picture of you out of everything you posted publicly.',
    kids: 'OSINT means someone you have never met can learn your habits from the public things you post.',
    teens: 'OSINT is strangers stitching your public posts into a map of your life without asking you a single question.',
    adults: 'Open-source intelligence: aggregating publicly available data to build a target profile ahead of an attack.',
  },
  passkey: {
    default: 'A passkey replaces the password with your device, unlocked by fingerprint or face.',
    kids: 'A passkey is a way into your account that only your device can open, usually with your fingerprint.',
    teens: 'Passkeys tie the login to your device and your face or finger. No code to read out loud, so a phisher has nothing to grab.',
    adults: 'Passkeys are public-key credentials bound to a device. There is no shared secret to intercept, which defeats phishing and replay attacks.',
  },
} as const satisfies Record<string, LocalizedText>

export type GlossaryKey = keyof typeof GLOSSARY

/** Resolve a glossary concept to a string for the given tier. */
export function concept(key: GlossaryKey, tier: AudienceTier): string {
  return resolveText(GLOSSARY[key], tier)
}

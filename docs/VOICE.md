# Voice Guide — rewriting game text so it doesn't sound AI

The story text is currently correct but *smooth*. Every sentence is the same
length, every hint lands like a fortune cookie, and the characters state the
moral out loud. Readers (and detectors) clock this fast. This guide is the
editorial filter for every rewrite.

## The tells we're killing

1. **Aphorism hints.** Every choice hint ends in a tidy maxim.
   "Fear is exactly the lever a scammer pulls." Real people don't speak in
   bumper stickers. Hints should say *what will probably happen*, concretely.
2. **Neat antithesis.** "It's not about X, it's about Y", "X, not Y",
   "Well-intentioned, but…" — at most one per file, and never in a hint.
3. **Em dashes used for rhythmic punch.** "Locked down. Trackers off,
   essentials intact." The clipped-triple rhythm is the strongest AI tell.
   Zero em dashes. Vary clause length instead.
4. **Uniform sentences.** AI writes 15–22 word sentences forever. Mix: one-word
   answers, run-ons that trail off, questions with no verb ("And the login?").
5. **The PSA voice.** Characters explaining the lesson: "Real IT never pressures
   you — and never asks for your code." Teens don't talk like a bank ad. The
   *consequence* should teach, not the caption.
6. **Training-catalogue words.** seamless, robust, crucial, vital, essential,
   leverage, empower, elevate, journey, landscape, delve, testament. Also
   "Remember that…" and anything that starts with "Ultimately".
7. **Rule-of-three everywhere.** Two or four. Sometimes one.
8. **Fake warmth / exclamation energy.** "Great call!", "You've got this!"
9. **Every line advancing the moral.** People say filler, change the subject,
   answer the wrong question first, text in fragments.

## Who's talking (keep them distinct)

- **You** — the player. Barely speaks. When you do: short, practical.
- **Maya** (Ops Co-Lead, 17) — organized but tired. Speaks in incomplete plans
  that she restarts mid-sentence. Refers to concrete things: the clipboard,
  the folding chairs, the sponsor's banner. Rarely states principles.
- **Devon** (Tech & Media, 16) — types like he texts. Lowercase energy,
  fragments, "wait", "ok so", "honestly??". Notices the weird thing before the
  important thing.
- **Mrs. Alvarez** (Center Director, 50s) — warm, specific, a little formal in
  the way teachers are. Worries about the building: the gym, the permission
  slips, the coffee urn.
- **Proxy** — never angry, never threatening. Polite. Uses "hey", lowercase,
  no caps on purpose. Requests framed as small favors. That's what makes it
  scary. Never monologues.
- **System** — terse console voice. Fine to stay robotic. That's the one
  speaker allowed to sound like a machine.

## Before → after (real lines)

| Before (current) | After (target) |
|---|---|
| "Fear is exactly the lever a scammer pulls." | "It's designed to make you skip the checking part." |
| "Real IT never pressures you — and never asks for your code." | "Mrs. Alvarez's IT contact never once asked for a code. Not once in two years." |
| "Distrust is the right instinct when the stakes are your account." | "Suspicious costs you thirty seconds." |
| "Locked down. Trackers off, essentials intact." | "You kept the logins alive and killed everything watching you leave." |
| "You've spotted the tells — warped hands, flat cadence, a hours-old account." | "Warped hands. Account made yesterday. You know what this is now." |
| "Well-intentioned, but it broadcasts the scammer's script to more targets." | "Warning people is good. Copy-pasting their script to the group chat is less good." |
| "That instinct is exactly what keeps accounts alive." | "Thirty seconds of annoying and the account stays yours." |

## Hard rules for rewrites

- Change **display strings only**: `text`, dialogue lines, `prompt`, `hint`,
  `label`, feedback/success/fail copy, `description`.
- NEVER change: ids, keys, `next`/`goto`, `safe` flags, effects, `dataId`,
  object/array structure, types, imports, logic, tier keys (`kids/teens/adults`).
- Keep every tier version present. Kids version: simpler words, same beats,
  still not baby voices.
- Educational point must survive. You're changing delivery, not content.
- After editing, run `npx tsc -p tsconfig.app.json` — must pass clean.

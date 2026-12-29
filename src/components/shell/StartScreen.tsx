import { useState } from 'react'
import { useGameStore } from '../../store/gameStore'
import type { AudienceTier } from '../../types'
import { hasSave } from '../../utils/storage'
import { TIER_INFO } from '../../utils/text'

const TIERS: readonly AudienceTier[] = ['kids', 'teens', 'adults']

function StoneArtwork() {
  return (
    <div className="stone-art" aria-hidden="true">
      <svg viewBox="0 0 340 340" fill="none" className="stone-art-svg">
        <defs>
          <linearGradient id="stone" x1="0" y1="0" x2="340" y2="340" gradientUnits="userSpaceOnUse">
            <stop stopColor="#f9f8f5" />
            <stop offset=".5" stopColor="#deddd8" />
            <stop offset="1" stopColor="#f5f3ef" />
          </linearGradient>
          <pattern id="rings" width="340" height="340" patternUnits="userSpaceOnUse">
            {Array.from({ length: 12 }, (_, i) => (
              <circle key={i} cx="170" cy="170" r={24 + i * 10} stroke="#292927" strokeWidth={i % 3 === 0 ? 1.5 : 0.7} />
            ))}
          </pattern>
        </defs>
        <rect width="340" height="340" fill="url(#stone)" />
        <g stroke="#96958f" strokeLinecap="round">
          <path d="M-20 70 C40 84 48 119 100 132 S152 174 182 188 S226 191 260 236 S320 258 365 300" strokeWidth="2" opacity=".5" />
          <path d="M-15 76 C40 88 51 128 98 136 S146 179 181 192 S224 195 257 239 S320 263 355 302" strokeWidth=".8" opacity=".7" />
          <path d="M18 -10 C43 44 91 48 113 85 S162 112 180 152 M244 -20 C225 22 255 44 286 64 S309 111 354 133" strokeWidth="1.2" opacity=".4" />
          <path d="M-12 236 C31 218 58 244 94 268 S139 300 161 354 M100 132 C92 151 118 167 123 187" strokeWidth="1" opacity=".45" />
        </g>
        <circle cx="170" cy="170" r="132" fill="#f1efeb" fillOpacity=".65" />
        <rect width="340" height="340" fill="url(#rings)" />
        <circle cx="170" cy="170" r="14" fill="#292927" />
      </svg>
      <div className="art-caption"><span>Fig. 01</span><span>The Signal</span></div>
    </div>
  )
}

export function StartScreen() {
  const [tier, setTier] = useState<AudienceTier>('teens')
  const newGame = useGameStore((s) => s.newGame)
  const load = useGameStore((s) => s.load)
  const canContinue = hasSave()

  return (
    <main className="start-layout">
      <div className="start-content">
        <p className="eyebrow">Interactive story</p>
        <h1 className="story-title">Zero Day<span className="title-divider">:</span><br />The Signal</h1>
        <p className="start-intro">
          The City Youth Innovation Showcase is 72 hours away. Someone called Proxy is picking at your team&rsquo;s accounts one at a time. You will make the calls as it happens. Some are easy. Two or three won&rsquo;t be.
        </p>
        <div className="tier-section">
          <p className="field-label">Choose a reading level</p>
          <div className="tier-grid">
            {TIERS.map((t) => (
              <button key={t} type="button" onClick={() => setTier(t)} aria-pressed={tier === t} className="tier-button">
                <span className="block font-semibold">{TIER_INFO[t].label}</span>
                <span className="tier-description">{TIER_INFO[t].blurb}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="start-actions">
          <button type="button" onClick={() => newGame(tier)} className="primary-action">Start story <span aria-hidden="true">→</span></button>
          <button type="button" onClick={() => load()} disabled={!canContinue} className="secondary-action">Continue</button>
        </div>
        {!canContinue && <p className="save-note">No saved progress yet.</p>}
      </div>
      <StoneArtwork />
    </main>
  )
}

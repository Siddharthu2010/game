import { useState } from 'react'
import { useGameStore } from '../../store/gameStore'
import type { AudienceTier } from '../../types'
import { TIER_INFO } from '../../utils/text'

const TIERS: readonly AudienceTier[] = ['kids', 'teens', 'adults']

export interface SettingsPanelProps {
  onClose: () => void
}

/**
 * Modal settings overlay: switch audience tier on the fly, restart the run,
 * and export/import the save as JSON text.
 */
export function SettingsPanel({ onClose }: SettingsPanelProps) {
  const audienceTier = useGameStore((s) => s.audienceTier)
  const setAudienceTier = useGameStore((s) => s.setAudienceTier)
  const resetGame = useGameStore((s) => s.resetGame)
  const exportSave = useGameStore((s) => s.exportSave)
  const importSave = useGameStore((s) => s.importSave)

  const [importText, setImportText] = useState('')

  const [exportText, setExportText] = useState('')
  const [copyStatus, setCopyStatus] = useState('')

  const handleExport = async () => {
    const json = exportSave()
    setExportText(json)
    try {
      await navigator.clipboard.writeText(json)
      setCopyStatus('Copied to clipboard.')
    } catch {
      setCopyStatus('Copy the save below.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--zd-border)] bg-[var(--zd-panel)] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--zd-text)]">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg px-2 py-1 text-lg leading-none text-[var(--zd-muted)] transition-colors hover:bg-[var(--zd-wash-10)] hover:text-[var(--zd-text)]"
          >
            ✕
          </button>
        </div>

        <div className="mt-4">
          <p className="text-xs font-semibold tracking-wider text-[var(--zd-muted)] uppercase">
            Audience tier
          </p>
          <div className="mt-2 grid gap-2">
            {TIERS.map((t) => {
              const info = TIER_INFO[t]
              const active = audienceTier === t
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setAudienceTier(t)}
                  aria-pressed={active}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    active
                      ? 'border-[var(--zd-security)]/60 bg-[var(--zd-security)]/10'
                      : 'border-[var(--zd-border)] bg-[var(--zd-wash-3)] hover:bg-[var(--zd-wash-6)]'
                  }`}
                >
                  <span
                    className={`block text-sm font-semibold ${
                      active ? 'text-[var(--zd-security)]' : 'text-[var(--zd-text)]'
                    }`}
                  >
                    {info.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-[var(--zd-muted)]">
                    {info.blurb}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-5 border-t border-[var(--zd-border)] pt-4">
          <p className="text-xs font-semibold tracking-wider text-[var(--zd-muted)] uppercase">
            Save
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="rounded-lg border border-[var(--zd-border)] bg-[var(--zd-wash-3)] px-3 py-1.5 text-xs font-semibold text-[var(--zd-text)] transition-colors hover:bg-[var(--zd-wash-6)]"
            >
              Export save (copy to clipboard)
            </button>
            <button
              type="button"
              onClick={() => {
                if (!window.confirm('Restart the game? Your current progress will be lost.')) return
                resetGame()
                onClose()
              }}
              className="rounded-lg border border-[var(--zd-danger)]/50 bg-[var(--zd-danger)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--zd-danger)] transition-colors hover:bg-[var(--zd-danger)]/20"
            >
              Restart game
            </button>
          </div>
          {exportText && (
            <div className="mt-3">
              <p role="status" className="text-xs text-[var(--zd-muted)]">{copyStatus}</p>
              <textarea
                aria-label="Exported save"
                readOnly
                value={exportText}
                rows={3}
                className="mt-1 w-full rounded-lg border border-[var(--zd-border)] p-2 font-mono text-xs"
              />
            </div>
          )}
          <textarea
            aria-label="Save to import"
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste a save here"
            rows={3}
            className="mt-3 w-full resize-y rounded-lg border border-[var(--zd-border)] bg-[var(--zd-wash-30)] p-2 font-mono text-xs text-[var(--zd-text)] placeholder:text-[var(--zd-muted)] focus:border-[var(--zd-security)]/60 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => importSave(importText)}
            disabled={importText.trim().length === 0}
            className="mt-2 rounded-lg border border-[var(--zd-border)] bg-[var(--zd-wash-3)] px-3 py-1.5 text-xs font-semibold text-[var(--zd-text)] transition-colors hover:bg-[var(--zd-wash-6)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Import save
          </button>
        </div>
      </div>
    </div>
  )
}
import type { AlertSeverity } from '../../types'

export interface SecurityAlertBannerProps {
  banner: string
  severity?: AlertSeverity
}

const SEVERITY_STYLES: Record<AlertSeverity, string> = {
  info: 'border-[var(--zd-security)]/50 bg-[var(--zd-security)]/10 text-[var(--zd-security)]',
  warn: 'border-[var(--zd-warn)]/50 bg-[var(--zd-warn)]/10 text-[var(--zd-warn)]',
  danger: 'border-[var(--zd-danger)]/60 bg-[var(--zd-danger)]/10 text-[var(--zd-danger)]',
}

/**
 * The flashing red (or amber/blue) security banner that interrupts the scene —
 * e.g. a failed-login alert. Danger severity gets a pulse animation.
 */
export function SecurityAlertBanner({ banner, severity = 'danger' }: SecurityAlertBannerProps) {
  return (
    <div
      role="alert"
      className={`mb-4 flex items-start gap-2 rounded-lg border px-3 py-2 font-mono text-sm ${
        SEVERITY_STYLES[severity]
      } ${severity === 'danger' ? 'zd-alert-pulse' : ''}`}
    >
      <span aria-hidden>⚠</span>
      <span className="flex-1">{banner}</span>
    </div>
  )
}

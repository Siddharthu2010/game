import { useGameStore } from '../../store/gameStore'

/**
 * "Proxy's Playbook": a recap timeline of every decision the player made,
 * colored green for safe habits and red for risky ones.
 */
export function ProxyPlaybook() {
  const history = useGameStore((s) => s.history)

  return (
    <section className="rounded-xl border border-[var(--zd-border)] bg-[var(--zd-wash-20)] p-4">
      <h3 className="text-lg font-bold text-[var(--zd-text)]">Proxy's Playbook</h3>
      <p className="mt-1 text-xs text-[var(--zd-muted)]">
        Every call you made, in the order it happened. Green held up. Red is worth a second look.
      </p>

      {history.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--zd-muted)]">No decisions recorded yet.</p>
      ) : (
        <ol className="relative mt-4 space-y-3 border-l-2 border-[var(--zd-border)] pl-4">
          {history.map((record, index) => {
            const color = record.safe
              ? 'var(--zd-privacy)'
              : 'var(--zd-danger)'
            return (
              <li key={`${record.nodeId}-${record.choiceId}-${index}`} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <div
                  className="rounded-lg border p-2.5"
                  style={{ borderColor: `color-mix(in srgb, ${color} 40%, transparent)` }}
                >
                  <p className="text-[11px] font-semibold tracking-wider uppercase" style={{ color }}>
                    Episode {record.episode}
                  </p>
                  <p className="mt-0.5 text-sm text-[var(--zd-text)]">{record.label}</p>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
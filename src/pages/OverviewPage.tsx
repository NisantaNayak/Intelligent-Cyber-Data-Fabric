import { ArchitectureCanvas } from '@/components/architecture/ArchitectureCanvas'
import { DetailPanel } from '@/components/architecture/DetailPanel'
import { useFabric } from '@/store/useFabric'
import { TOTAL_RAW_GB, SIEM_GB, BRONZE_GB, CRITICAL_GB, fmtGB } from '@/data/derived'

function KpiStrip() {
  const sources = useFabric((s) => s.sources)
  const openRecs = useFabric((s) => s.recommendations.filter((r) => !['deployed', 'rejected'].includes(r.step)).length)
  const items = [
    ['Raw telemetry', `${fmtGB(TOTAL_RAW_GB)}/day`, 'text-teal'],
    ['Routed to SIEM', `${fmtGB(SIEM_GB)}/day · ${((SIEM_GB / TOTAL_RAW_GB) * 100).toFixed(0)}%`, 'text-crit'],
    ['Retained in S3 (raw)', `${fmtGB(BRONZE_GB)}/day`, 'text-store'],
    ['Detection-critical sources', `${fmtGB(CRITICAL_GB)}/day`, 'text-fg'],
    ['Sources', `${sources.length} · ${sources.filter((s) => s.status !== 'healthy').length} need attention`, 'text-fg'],
    ['Open AI recommendations', `${openRecs} pending human review`, 'text-ai'],
  ]
  return (
    <div className="flex shrink-0 gap-6 overflow-x-auto border-b border-line bg-surface px-4 py-2">
      {items.map(([l, v, c]) => (
        <div key={l} className="shrink-0">
          <div className="text-[10px] uppercase tracking-wider text-muted">{l}</div>
          <div className={`font-mono text-[13px] font-medium tabular-nums ${c}`}>{v}</div>
        </div>
      ))}
    </div>
  )
}

export function OverviewPage() {
  const hasSelection = useFabric((s) => !!s.selection)
  const presentation = useFabric((s) => s.presentation)
  return (
    <div className="flex h-full flex-col">
      {!presentation && <KpiStrip />}
      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1"><ArchitectureCanvas /></div>
        {(hasSelection || !presentation) && (
          <aside className="w-[360px] shrink-0 border-l border-line bg-surface"><DetailPanel /></aside>
        )}
      </div>
    </div>
  )
}

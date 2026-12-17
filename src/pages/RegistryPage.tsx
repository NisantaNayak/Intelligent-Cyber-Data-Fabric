import { useMemo, useState } from 'react'
import { Search, ArrowUpDown, Network, X } from 'lucide-react'
import { useFabric } from '@/store/useFabric'
import { CATEGORIES, CATEGORY_COLOR } from '@/data/sources'
import { effectivePolicies } from '@/data/policies'
import { nodeById } from '@/data/architecture'
import { TOTAL_RAW_GB, fmtGB, fmtUSD } from '@/data/derived'
import { computeCostModels, lineTotal } from '@/utils/cost'
import { Badge, PageHeader, StatusDot, cx, Disclaimer } from '@/components/common/ui'
import type { DataSource } from '@/types'

type SortKey = 'name' | 'dailyGB' | 'quality' | 'cost'

export function RegistryPage() {
  const sources = useFabric((s) => s.sources)
  const allPolicies = useFabric((s) => s.policies)
  const policies = useMemo(() => effectivePolicies(allPolicies), [allPolicies])
  const costInputs = useFabric((s) => s.costInputs)
  const highlightSource = useFabric((s) => s.highlightSource)
  const navigate = useFabric((s) => s.navigate)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [crit, setCrit] = useState<'all' | 'yes' | 'no'>('all')
  const [ocsf, setOcsf] = useState('all')
  const [health, setHealth] = useState('all')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'dailyGB', dir: -1 })
  const [selected, setSelected] = useState<string | null>(null)

  const icdf = useMemo(() => computeCostModels(costInputs).find((m) => m.id === 'icdf')!, [costInputs])
  const costOf = (s: DataSource) => {
    const y = icdf.perYear[0]
    const policy = policies.find((p) => p.sourceId === s.id)
    const siemFrac = policy?.siemFraction ?? s.siemFraction
    const siem = s.dailyGB * siemFrac * 365 * costInputs.siemPricePerGB * (1 - costInputs.agentSiemReductionPct / 100) * (costInputs.tbPerDay * 1000 / TOTAL_RAW_GB)
    const shared = (lineTotal(y) - y.siem) * (s.dailyGB / TOTAL_RAW_GB)
    return siem + shared
  }

  const rows = useMemo(() => {
    const ql = q.toLowerCase()
    return sources
      .filter((s) => !ql || [s.name, s.owner, s.eventCategory, s.category].some((f) => f.toLowerCase().includes(ql)))
      .filter((s) => cat === 'all' || s.category === cat)
      .filter((s) => crit === 'all' || (crit === 'yes') === s.detectionCritical)
      .filter((s) => ocsf === 'all' || s.ocsf === ocsf)
      .filter((s) => health === 'all' || s.status === health)
      .map((s) => ({ s, cost: costOf(s) }))
      .sort((a, b) => {
        const va = sort.key === 'name' ? a.s.name : sort.key === 'cost' ? a.cost : a.s[sort.key]
        const vb = sort.key === 'name' ? b.s.name : sort.key === 'cost' ? b.cost : b.s[sort.key]
        return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sources, q, cat, crit, ocsf, health, sort, icdf, policies])

  const th = (label: string, key?: SortKey) => (
    <th className="whitespace-nowrap px-3 py-2 text-left text-[10.5px] font-medium uppercase tracking-wider text-muted">
      {key ? (
        <button className="inline-flex items-center gap-1 hover:text-fg" onClick={() => setSort({ key, dir: sort.key === key ? (sort.dir === 1 ? -1 : 1) : -1 })}>
          {label}<ArrowUpDown size={11} className={sort.key === key ? 'text-teal' : ''} />
        </button>
      ) : label}
    </th>
  )

  const sel = sources.find((s) => s.id === selected)
  const totalShown = rows.reduce((a, r) => a + r.s.dailyGB, 0)

  return (
    <div className="flex h-full">
      <div className="min-w-0 flex-1 overflow-y-auto p-6">
        <PageHeader title="Telemetry Registry" subtitle="Enterprise inventory of every telemetry source: ownership, routing, classification, quality and cost. Select a record to trace its architecture path." />
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-2 text-muted" />
            <input className="input w-64 pl-8" placeholder="Search source, owner, event type…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search registry" />
          </div>
          <select className="input" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="all">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          <select className="input" value={crit} onChange={(e) => setCrit(e.target.value as typeof crit)} aria-label="Detection-critical"><option value="all">Any criticality</option><option value="yes">Detection-critical</option><option value="no">Non-critical</option></select>
          <select className="input" value={ocsf} onChange={(e) => setOcsf(e.target.value)} aria-label="OCSF status"><option value="all">Any OCSF status</option><option>Mapped</option><option>Partial</option><option>Unmapped</option></select>
          <select className="input" value={health} onChange={(e) => setHealth(e.target.value)} aria-label="Health"><option value="all">Any health</option><option value="healthy">Healthy</option><option value="degraded">Degraded</option><option value="onboarding">Onboarding</option><option value="down">Down</option></select>
          <span className="ml-auto text-xs text-muted">{rows.length} sources · {fmtGB(totalShown)}/day</span>
        </div>
        <div className="card overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-line bg-raised/50">
              <tr>
                {th('Source', 'name')}{th('Owner')}{th('Event category')}{th('Ingestion')}{th('Raw / day', 'dailyGB')}{th('Compr.')}{th('Destinations')}
                {th('Critical')}{th('OCSF')}{th('Latency')}{th('Retention')}{th('Quality', 'quality')}{th('Est. cost / yr', 'cost')}{th('Policy')}{th('Updated')}{th('Health')}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ s, cost }) => (
                <tr
                  key={s.id}
                  onClick={() => { setSelected(s.id); highlightSource(s.id) }}
                  className={cx('cursor-pointer border-b border-line/60 transition-colors hover:bg-raised/60', selected === s.id && 'bg-teal/5')}
                >
                  <td className="whitespace-nowrap px-3 py-2 font-medium"><span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: CATEGORY_COLOR[s.category] }} />{s.name}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-muted">{s.owner}</td>
                  <td className="px-3 py-2 text-muted"><div className="w-48 truncate" title={s.eventCategory}>{s.eventCategory}</div></td>
                  <td className="px-3 py-2"><Badge>{s.ingestion}</Badge></td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-mono tabular-nums">{fmtGB(s.dailyGB)}</td>
                  <td className="px-3 py-2 font-mono tabular-nums text-muted">{s.compressionRatio.toFixed(1)}:1</td>
                  <td className="px-3 py-2"><div className="flex gap-1">{s.destinations.map((d) => <Badge key={d} tone={d.startsWith('c-splunk') || d === 'c-csngsiem' ? 'crit' : d.startsWith('z-') || d.startsWith('r-') ? 'store' : 'warm'}>{nodeById(d)?.label.split(' ·')[0] ?? d}</Badge>)}</div></td>
                  <td className="px-3 py-2">{s.detectionCritical ? <Badge tone="crit">Yes</Badge> : <span className="text-muted">No</span>}</td>
                  <td className="px-3 py-2"><Badge tone={s.ocsf === 'Mapped' ? 'store' : s.ocsf === 'Partial' ? 'amber' : 'crit'}>{s.ocsf}</Badge></td>
                  <td className="whitespace-nowrap px-3 py-2 text-muted">{s.latency}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-muted">{s.retention}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      <div className="h-1 w-10 overflow-hidden rounded bg-line"><div className={cx('h-full', s.quality >= 90 ? 'bg-store' : s.quality >= 80 ? 'bg-amber' : 'bg-crit')} style={{ width: `${s.quality}%` }} /></div>
                      <span className="font-mono tabular-nums">{s.quality}</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-mono tabular-nums">{fmtUSD(cost)}</td>
                  <td className="px-3 py-2 font-mono text-muted">{policies.find((p) => p.sourceId === s.id)?.version ?? s.policyVersion}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-muted">{s.lastUpdated}</td>
                  <td className="px-3 py-2"><StatusDot status={s.status} label /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3"><Disclaimer>Estimated cost is illustrative. It uses the current Cost & FinOps assumptions and allocates shared platform cost by raw volume. All sources and figures are fictional.</Disclaimer></div>
      </div>
      {sel && (
        <aside className="w-[320px] shrink-0 overflow-y-auto border-l border-line bg-surface p-4">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold">{sel.name} path</div>
            <button className="rounded p-1 text-muted hover:bg-raised" onClick={() => setSelected(null)} aria-label="Close"><X size={14} /></button>
          </div>
          <p className="mt-1 text-xs text-muted">The architecture path is highlighted on the canvas.</p>
          <button className="btn btn-primary mt-3 w-full justify-center" onClick={() => navigate('overview')}><Network size={13} />Show on architecture</button>
          <ol className="mt-4 space-y-1.5 border-l border-line pl-3">
            {[`src-${sel.id}`, ...sel.pathNodeIds].map((id) => nodeById(id)).filter(Boolean).map((n) => (
              <li key={n!.id} className="relative text-xs">
                <span className="absolute -left-[17px] top-1.5 h-2 w-2 rounded-full border border-teal bg-surface" />
                <span className="font-medium">{n!.label}</span> <span className="text-muted">· {n!.layer}</span>
              </li>
            ))}
          </ol>
        </aside>
      )}
    </div>
  )
}

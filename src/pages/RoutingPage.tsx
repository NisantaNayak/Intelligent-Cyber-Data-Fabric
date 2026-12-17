import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChevronRight, X, AlertTriangle, FilePlus2 } from 'lucide-react'
import { useFabric } from '@/store/useFabric'
import { POLICY_STATES, NEXT_STATE, effectivePolicies } from '@/data/policies'
import { sourceById } from '@/data/sources'
import { nodeById } from '@/data/architecture'
import { fmtGB, fmtUSD } from '@/data/derived'
import { Badge, PageHeader, Section, Slider, cx, Disclaimer } from '@/components/common/ui'
import type { PolicyState, RoutingPolicy } from '@/types'

const STATE_TONE: Record<PolicyState, 'muted' | 'amber' | 'warm' | 'store' | 'crit'> = { draft: 'muted', review: 'amber', approved: 'warm', deployed: 'store', rejected: 'crit' }
const NEXT_LABEL: Partial<Record<PolicyState, string>> = { draft: 'Submit for review', review: 'Approve', approved: 'Deploy' }
const tooltipStyle = { background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 6, fontSize: 11 }

const isSiem = (d: string) => d === 'c-splunk' || d === 'c-csngsiem'

function destinationVolumes(policies: RoutingPolicy[]) {
  let siem = 0, s3 = 0, analytics = 0
  for (const p of policies) {
    const s = sourceById(p.sourceId)
    if (!s) continue
    if (p.destinations.some((d) => d === 'c-splunk' || d === 'c-csngsiem')) siem += s.dailyGB * p.siemFraction
    if (p.retainRaw) s3 += s.dailyGB * s.retainFraction
    if (p.destinations.includes('c-snowflake')) analytics += s.dailyGB * 0.12
  }
  return { siem, s3, analytics }
}

export function RoutingPage() {
  const policies = useFabric((s) => s.policies)
  const advance = useFabric((s) => s.advancePolicy)
  const reject = useFabric((s) => s.rejectPolicy)
  const addPolicy = useFabric((s) => s.addPolicy)
  const siemPrice = useFabric((s) => s.costInputs.siemPricePerGB)
  const [stateFilter, setStateFilter] = useState<PolicyState | 'all'>('all')
  const [selId, setSelId] = useState(policies[1]?.id)
  const sel = policies.find((p) => p.id === selId)
  const [draft, setDraft] = useState<{ siemFraction: number; retainRaw: boolean; siem: boolean } | null>(null)

  useEffect(() => {
    if (sel) setDraft({ siemFraction: sel.siemFraction, retainRaw: sel.retainRaw, siem: sel.destinations.some((d) => d === 'c-splunk' || d === 'c-csngsiem') })
  }, [sel?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const hypothetical = useMemo(() => {
    if (!sel || !draft) return policies
    return policies.map((p) =>
      p.id !== sel.id ? p : {
        ...p,
        siemFraction: draft.siem ? draft.siemFraction : 0,
        retainRaw: draft.retainRaw,
        destinations: !draft.siem
          ? p.destinations.filter((d) => !isSiem(d))
          : p.destinations.some(isSiem) ? p.destinations : ['c-splunk', ...p.destinations],
      },
    )
  }, [policies, sel, draft])

  const before = destinationVolumes(effectivePolicies(policies))
  const after = destinationVolumes(effectivePolicies(hypothetical, sel?.id))
  const chart = [
    { name: 'SIEM', Current: +before.siem.toFixed(1), Proposed: +after.siem.toFixed(1) },
    { name: 'S3 (raw)', Current: +before.s3.toFixed(1), Proposed: +after.s3.toFixed(1) },
    { name: 'Snowflake', Current: +before.analytics.toFixed(1), Proposed: +after.analytics.toFixed(1) },
  ]
  const siemDelta = after.siem - before.siem
  const src = sel ? sourceById(sel.sourceId) : undefined
  const counts = Object.fromEntries(POLICY_STATES.map((s) => [s, policies.filter((p) => p.state === s).length]))
  const shown = policies.filter((p) => stateFilter === 'all' || p.state === stateFilter)

  const saveAsDraft = () => {
    if (!sel || !draft) return
    const n = Math.max(...policies.map((p) => Number(p.id.slice(3)))) + 1
    addPolicy({ ...hypothetical.find((p) => p.id === sel.id)!, id: `RP-${String(n).padStart(4, '0')}`, state: 'draft', version: `${sel.version.replace('-draft', '')}-draft` })
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <PageHeader title="Routing Policies" subtitle="Versioned, approval-gated routing rules applied by Cribl. Every change here is simulated, and nothing is sent to a live system." />

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <button onClick={() => setStateFilter('all')} className={cx('btn', stateFilter === 'all' && 'btn-primary')}>All · {policies.length}</button>
        {POLICY_STATES.map((s, i) => (
          <div key={s} className="flex items-center gap-1.5">
            {i > 0 && i < 4 && <ChevronRight size={12} className="text-muted" />}
            {i === 4 && <span className="mx-1 h-4 w-px bg-line" />}
            <button onClick={() => setStateFilter(s)} className={cx('btn capitalize', stateFilter === s && 'btn-primary')}>
              <span className={cx('h-1.5 w-1.5 rounded-full', `bg-${STATE_TONE[s] === 'muted' ? 'muted' : STATE_TONE[s]}`)} />{s} · {counts[s]}
            </button>
          </div>
        ))}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="border-b border-line bg-raised/50 text-left text-[10.5px] uppercase tracking-wider text-muted">
            <tr>{['Policy', 'Source', 'Event type', 'Filter condition', 'Destinations', 'Raw copy', 'Transformation', 'Latency', 'State', 'Version', 'Detection dependency', 'Routed / day', ''].map((h) => <th key={h} className="whitespace-nowrap px-3 py-2 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const s = sourceById(p.sourceId)!
              return (
                <tr key={p.id} onClick={() => setSelId(p.id)} className={cx('cursor-pointer border-b border-line/60 hover:bg-raised/60', selId === p.id && 'bg-teal/5')}>
                  <td className="whitespace-nowrap px-3 py-2 font-mono font-medium">{p.id}</td>
                  <td className="whitespace-nowrap px-3 py-2">{s.name}</td>
                  <td className="px-3 py-2 text-muted"><div className="w-36 truncate" title={p.eventType}>{p.eventType}</div></td>
                  <td className="px-3 py-2"><code className="block w-64 truncate font-mono text-[10.5px] text-amber" title={p.filter}>{p.filter}</code></td>
                  <td className="px-3 py-2"><div className="flex gap-1">{p.destinations.map((d) => <Badge key={d} tone={d === 'c-splunk' || d === 'c-csngsiem' ? 'crit' : d.startsWith('z-') ? 'store' : 'warm'}>{nodeById(d)?.label.split(' ·')[0]}</Badge>)}</div></td>
                  <td className="px-3 py-2">{p.retainRaw ? 'Yes' : <span className="text-crit">No</span>}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-muted">{p.transformation}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-muted">{p.latency}</td>
                  <td className="px-3 py-2"><Badge tone={STATE_TONE[p.state]} className="capitalize">{p.state}</Badge></td>
                  <td className="px-3 py-2 font-mono">{p.version}</td>
                  <td className="px-3 py-2 text-muted"><div className="w-40 truncate" title={p.detectionDependency}>{p.detectionDependency}</div></td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-mono tabular-nums">{fmtGB(s.dailyGB * p.siemFraction)} SIEM</td>
                  <td className="whitespace-nowrap px-3 py-2" onClick={(e) => e.stopPropagation()}>
                    {NEXT_STATE[p.state] && <button className="btn !py-1" onClick={() => advance(p.id)}>{NEXT_LABEL[p.state]}</button>}
                    {p.state !== 'deployed' && p.state !== 'rejected' && <button className="ml-1 rounded p-1 text-muted hover:text-crit" onClick={() => reject(p.id)} aria-label="Reject" title="Reject"><X size={13} /></button>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {sel && draft && src && (
        <div className="mt-5 grid gap-4 lg:grid-cols-[380px_1fr]">
          <Section title={`Rule simulation · ${sel.id} (${src.name})`}>
            <div className="space-y-4">
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" className="accent-[rgb(var(--teal))]" checked={draft.siem} onChange={(e) => setDraft({ ...draft, siem: e.target.checked })} />
                Route matching events to SIEM
              </label>
              <Slider label="Share of source volume sent to SIEM" value={Math.round(draft.siemFraction * 100)} min={0} max={100} onChange={(v) => setDraft({ ...draft, siemFraction: v / 100 })} format={(v) => `${v}%`} />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" className="accent-[rgb(var(--teal))]" checked={draft.retainRaw} onChange={(e) => setDraft({ ...draft, retainRaw: e.target.checked })} />
                Retain raw copy in S3 (recommended)
              </label>
              {(src.detectionCritical && (draft.siemFraction < sel.siemFraction || !draft.siem)) && (
                <div className="flex gap-2 rounded-md border border-crit/40 bg-crit/5 p-2.5 text-[11px] text-crit">
                  <AlertTriangle size={13} className="mt-px shrink-0" />
                  This source is detection-critical. Reducing SIEM routing needs detection-engineering validation of: {sel.detectionDependency}.
                </div>
              )}
              {!draft.retainRaw && (
                <div className="flex gap-2 rounded-md border border-amber/40 bg-amber/5 p-2.5 text-[11px] text-amber">
                  <AlertTriangle size={13} className="mt-px shrink-0" />
                  Without a raw copy, replay and historical investigation of this data are not possible.
                </div>
              )}
              <div className="rounded-md bg-raised p-3 text-xs">
                <div className="flex justify-between"><span className="text-muted">SIEM volume change</span><span className={cx('font-mono', siemDelta > 0 ? 'text-crit' : 'text-store')}>{siemDelta >= 0 ? '+' : '−'}{fmtGB(Math.abs(siemDelta))}/day</span></div>
                <div className="flex justify-between"><span className="text-muted">Annual SIEM cost change</span><span className="font-mono">{siemDelta >= 0 ? '+' : '−'}{fmtUSD(Math.abs(siemDelta * 365 * siemPrice))}</span></div>
              </div>
              <button className="btn btn-primary w-full justify-center" onClick={saveAsDraft}><FilePlus2 size={13} />Save as draft policy</button>
            </div>
          </Section>
          <Section title="Destination volumes (GB/day)">
            <div className="h-72">
              <ResponsiveContainer>
                <BarChart data={chart} barGap={4}>
                  <CartesianGrid stroke="rgb(var(--line))" strokeDasharray="2 4" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} width={48} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgb(var(--raised))' }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Current" fill="rgb(var(--muted))" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="Proposed" fill="rgb(var(--teal))" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <Disclaimer>A hypothetical change to one policy, evaluated against the current policy of every other source. SIEM cost uses the illustrative price per GB from Cost & FinOps.</Disclaimer>
          </Section>
        </div>
      )}
    </div>
  )
}

import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { RotateCcw } from 'lucide-react'
import { useFabric } from '@/store/useFabric'
import { computeCostModels, lineTotal, DEFAULT_COST_INPUTS, RATES } from '@/utils/cost'
import { fmtGB, fmtUSD } from '@/data/derived'
import { Disclaimer, PageHeader, Section, Slider, Stat, cx } from '@/components/common/ui'
import type { CostLine } from '@/types'

const tooltipStyle = { background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 6, fontSize: 11 }
const LINES: { key: keyof CostLine; label: string; color: string }[] = [
  { key: 'siem', label: 'SIEM ingest', color: '#f87171' },
  { key: 'cribl', label: 'Cribl license', color: '#fbbf24' },
  { key: 'compute', label: 'AWS compute', color: '#fb923c' },
  { key: 'storage', label: 'Storage', color: '#4ade80' },
  { key: 'query', label: 'Query', color: '#60a5fa' },
  { key: 'ai', label: 'AI processing', color: '#a78bfa' },
  { key: 'transfer', label: 'Data transfer', color: '#94a3b8' },
]
const SHORT: Record<string, string> = { siem: 'SIEM-centric', lake: 'Cribl + AWS lake', securitylake: 'Cribl + Security Lake', icdf: 'ICDF' }
const axisTick = { fontSize: 11, fill: 'rgb(var(--muted))' }
const usdAxis = (v: number) => fmtUSD(v)

export function CostPage() {
  const i = useFabric((s) => s.costInputs)
  const setCost = useFabric((s) => s.setCost)
  const models = useMemo(() => computeCostModels(i), [i])
  const icdf = models.find((m) => m.id === 'icdf')!
  const baseline = models.find((m) => m.id === 'siem')!
  const y1 = icdf.perYear[0]
  const dailyGB = i.tbPerDay * 1000

  const stacked = models.map((m) => ({ name: SHORT[m.id], ...Object.fromEntries(LINES.map((l) => [l.key, Math.round(m.perYear[0][l.key])])) }))
  const tcoSeries = [1, 2, 3].map((y) => ({
    year: `Year ${y}`,
    ...Object.fromEntries(models.map((m) => [SHORT[m.id], Math.round(m.perYear.slice(0, y).reduce((a, l) => a + lineTotal(l), 0))])),
  }))

  return (
    <div className="h-full overflow-y-auto p-6">
      <PageHeader
        title="Cost & FinOps"
        subtitle="An interactive, illustrative cost model. Change the assumptions and every figure and chart recalculates immediately."
        actions={<button className="btn" onClick={() => setCost(DEFAULT_COST_INPUTS)}><RotateCcw size={13} />Reset assumptions</button>}
      />
      <Disclaimer>All costs are illustrative estimates based on configurable assumptions and example list prices. They are not quotes, and savings are not guaranteed. Validate against your negotiated SIEM, Cribl and AWS pricing.</Disclaimer>

      <div className="mt-4 grid gap-4 xl:grid-cols-[320px_1fr]">
        <Section title="Assumptions">
          <div className="space-y-4">
            <Slider label="Raw telemetry volume" value={i.tbPerDay} min={0.5} max={50} step={0.5} onChange={(v) => setCost({ tbPerDay: v })} format={(v) => `${v} TB/day`} />
            <Slider label="Compression ratio" value={i.compression} min={1} max={10} step={0.5} onChange={(v) => setCost({ compression: v })} format={(v) => `${v}:1`} />
            <Slider label="SIEM routing share" value={i.siemPct} min={0} max={100} onChange={(v) => setCost({ siemPct: v })} format={(v) => `${v}%`} />
            <Slider label="Raw data retention" value={i.retentionDays} min={30} max={2555} step={5} onChange={(v) => setCost({ retentionDays: v })} format={(v) => `${v} days`} />
            <Slider label="Annual telemetry growth" value={i.growthPct} min={0} max={60} onChange={(v) => setCost({ growthPct: v })} format={(v) => `${v}%`} />
            <Slider label="SIEM price (illustrative)" value={i.siemPricePerGB} min={0.1} max={3} step={0.05} onChange={(v) => setCost({ siemPricePerGB: v })} format={(v) => `$${v.toFixed(2)}/GB`} />
            <Slider label="Cribl license (illustrative)" value={i.criblPricePerGB} min={0.005} max={0.1} step={0.005} onChange={(v) => setCost({ criblPricePerGB: v })} format={(v) => `$${v.toFixed(3)}/GB`} />
            <Slider label="Agent-driven SIEM reduction (ICDF)" value={i.agentSiemReductionPct} min={0} max={40} onChange={(v) => setCost({ agentSiemReductionPct: v })} format={(v) => `${v}%`} />
            <div className="rounded-md bg-raised p-2.5 text-[10.5px] leading-relaxed text-muted">
              Fixed rates: compute ${RATES.computePerTB}/TB · Athena ${RATES.athenaPerTBScanned}/TB scanned · transfer ${RATES.transferPerGB}/GB · AI {fmtUSD(RATES.aiBaseMonthly)}/mo + ${RATES.aiPerGB}/GB · ICDF dedup {RATES.dedupReduction * 100}%. Edit them in <code className="font-mono">src/utils/cost.ts</code>.
            </div>
          </div>
        </Section>

        <div className="min-w-0 space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Incoming / day" value={fmtGB(dailyGB)} sub={`${fmtGB(dailyGB * 30)} / month`} tone="teal" />
            <Stat label="Retained in S3" value={`${icdf.storedTB.toFixed(0)} TB`} sub={`${i.retentionDays} d at ${i.compression}:1`} tone="store" />
            <Stat label="Routed to SIEM" value={`${fmtGB(icdf.siemGBPerDay)}/d`} sub={`${((icdf.siemGBPerDay / dailyGB) * 100).toFixed(1)}% after agent optimization`} tone="crit" />
            <Stat label="ICDF annual (year 1)" value={fmtUSD(icdf.annual)} sub={`3-yr TCO ${fmtUSD(icdf.tco3)}`} />
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
            {LINES.map((l) => (
              <div key={l.key} className="card px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-[10.5px] text-muted"><span className="h-2 w-2 rounded-sm" style={{ background: l.color }} />{l.label}</div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums">{fmtUSD(y1[l.key])}</div>
                <div className="text-[10px] text-muted">per year</div>
              </div>
            ))}
          </div>

          <div className="grid gap-4 2xl:grid-cols-2">
            <Section title="Annual cost by architecture (year 1)">
              <div className="h-72">
                <ResponsiveContainer>
                  <BarChart data={stacked}>
                    <CartesianGrid stroke="rgb(var(--line))" strokeDasharray="2 4" vertical={false} />
                    <XAxis dataKey="name" tick={axisTick} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={usdAxis} tick={axisTick} axisLine={false} tickLine={false} width={60} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => fmtUSD(Number(v))} cursor={{ fill: 'rgb(var(--raised))' }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {LINES.map((l) => <Bar key={l.key} dataKey={l.key} name={l.label} stackId="a" fill={l.color} isAnimationActive={false} />)}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Section>
            <Section title="Cumulative cost (3-year TCO, with growth)">
              <div className="h-72">
                <ResponsiveContainer>
                  <LineChart data={tcoSeries}>
                    <CartesianGrid stroke="rgb(var(--line))" strokeDasharray="2 4" vertical={false} />
                    <XAxis dataKey="year" tick={axisTick} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={usdAxis} tick={axisTick} axisLine={false} tickLine={false} width={60} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => fmtUSD(Number(v))} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {['#f87171', '#60a5fa', '#4ade80', '#a78bfa'].map((c, idx) => <Line key={c} dataKey={SHORT[models[idx].id]} stroke={c} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />)}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Section>
          </div>

          <Section title="Side-by-side comparison">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-left text-[10.5px] uppercase tracking-wider text-muted">
                  <tr><th className="py-2 font-medium">Line item (year 1)</th>{models.map((m) => <th key={m.id} className={cx('px-3 text-right font-medium', m.id === 'icdf' && 'text-ai')}>{m.name}</th>)}</tr>
                </thead>
                <tbody>
                  {LINES.map((l) => (
                    <tr key={l.key} className="border-t border-line/60">
                      <td className="py-1.5 text-muted">{l.label}</td>
                      {models.map((m) => <td key={m.id} className="px-3 text-right font-mono tabular-nums">{m.perYear[0][l.key] ? fmtUSD(m.perYear[0][l.key]) : '—'}</td>)}
                    </tr>
                  ))}
                  <tr className="border-t border-line/60"><td className="py-1.5 text-muted">SIEM volume / day</td>{models.map((m) => <td key={m.id} className="px-3 text-right font-mono tabular-nums">{fmtGB(m.siemGBPerDay)}</td>)}</tr>
                  <tr className="border-t border-line font-semibold"><td className="py-2">Annual operating cost</td>{models.map((m) => <td key={m.id} className="px-3 text-right font-mono tabular-nums">{fmtUSD(m.annual)}</td>)}</tr>
                  <tr className="font-semibold"><td className="py-1">Three-year TCO</td>{models.map((m) => <td key={m.id} className="px-3 text-right font-mono tabular-nums">{fmtUSD(m.tco3)}</td>)}</tr>
                  <tr className="text-muted"><td className="py-1">vs. SIEM-centric (3-yr)</td>{models.map((m) => {
                    const d = (m.tco3 - baseline.tco3) / baseline.tco3
                    return <td key={m.id} className={cx('px-3 text-right font-mono tabular-nums', d < 0 ? 'text-store' : d > 0 ? 'text-crit' : '')}>{m.id === 'siem' ? 'baseline' : `${d > 0 ? '+' : ''}${(d * 100).toFixed(0)}%`}</td>
                  })}</tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[11px] text-muted">
              The SIEM-centric model sends 100% of telemetry to the SIEM. The lake models send only the routed share, and the remaining data stays queryable in S3. ICDF adds agent-driven routing optimization (subject to human approval), deduplication, lifecycle tiering and AI processing cost.
            </p>
          </Section>
        </div>
      </div>
    </div>
  )
}

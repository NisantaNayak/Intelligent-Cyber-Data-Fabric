import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts'
import { Search, Archive, RefreshCw, Waypoints, ShieldCheck, Clock, CheckCircle2 } from 'lucide-react'
import { useFabric } from '@/store/useFabric'
import { STORAGE_TIERS, DATA_CLASSES } from '@/data/storage'
import { BRONZE_GB, SILVER_GB, GOLD_GB, QUARANTINE_GB, SIEM_GB, fmtGB, fmtUSD } from '@/data/derived'
import { Badge, Disclaimer, PageHeader, Section, Slider, Stat, cx } from '@/components/common/ui'

const tooltipStyle = { background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 6, fontSize: 11 }
const LAKE_TIERS = STORAGE_TIERS.filter((t) => t.id !== 'hot')

export function StoragePage() {
  const tierDays = useFabric((s) => s.tierDays)
  const setTierDays = useFabric((s) => s.setTierDays)
  const compression = useFabric((s) => s.costInputs.compression)
  const siemPrice = useFabric((s) => s.costInputs.siemPricePerGB)
  const [age, setAge] = useState(200)

  const lakeDays = LAKE_TIERS.reduce((a, t) => a + tierDays[t.id], 0)
  const accessibleDays = tierDays.warm + tierDays.ia + tierDays.cold

  const calc = useMemo(() => {
    const c = (gb: number) => gb / compression
    // GB resident per tier for raw data, steady state.
    const tierGB = Object.fromEntries(LAKE_TIERS.map((t) => [t.id, c(BRONZE_GB) * tierDays[t.id]]))
    const tierCost = Object.fromEntries(LAKE_TIERS.map((t) => [t.id, tierGB[t.id] * t.pricePerGBMonth]))
    const classes = {
      raw: c(BRONZE_GB) * accessibleDays,
      normalized: c(SILVER_GB) * 0.7 * Math.min(180, accessibleDays),
      curated: c(GOLD_GB) * Math.min(730, lakeDays),
      archived: c(BRONZE_GB) * tierDays.archive,
      quarantine: c(QUARANTINE_GB) * 30,
    }
    const classCost = {
      raw: tierCost.warm + tierCost.ia + tierCost.cold,
      normalized: classes.normalized * 0.023,
      curated: classes.curated * 0.023,
      archived: tierCost.archive,
      quarantine: classes.quarantine * 0.023,
    }
    const siemHotGB = SIEM_GB * tierDays.hot
    return { tierGB, tierCost, classes, classCost, siemHotGB }
  }, [tierDays, compression, accessibleDays, lakeDays])

  const totalTB = Object.values(calc.classes).reduce((a, b) => a + b, 0) / 1000
  const totalMonthly = Object.values(calc.classCost).reduce((a, b) => a + b, 0)
  const ageTier = age <= tierDays.warm ? 'warm' : age <= tierDays.warm + tierDays.ia ? 'ia' : age <= accessibleDays ? 'cold' : age <= lakeDays ? 'archive' : 'expired'
  const needsRestore = ageTier === 'archive'

  const chartData = LAKE_TIERS.map((t) => ({ name: t.service, tb: +(calc.tierGB[t.id] / 1000).toFixed(1), color: t.color }))

  return (
    <div className="h-full overflow-y-auto p-6">
      <PageHeader title="Storage & Retention" subtitle="Lifecycle tiering for retained telemetry. Retention periods are configurable examples, not universal compliance requirements. Confirm them with legal, privacy and compliance owners." />

      <Section title="Lifecycle (raw zone, days since ingestion)" right={<span className="text-xs text-muted">Total lake retention: <b className="text-fg">{lakeDays} days</b></span>}>
        <div className="mb-1 flex items-center gap-2 text-[11px] text-muted">
          <span className="w-28 shrink-0">SIEM (hot subset)</span>
          <div className="relative h-7 flex-1 overflow-hidden rounded bg-raised">
            <div className="flex h-full items-center rounded px-2 text-[10.5px] font-medium text-white" style={{ width: `${Math.max(6, (tierDays.hot / lakeDays) * 100)}%`, background: STORAGE_TIERS[0].color }}>{tierDays.hot}d</div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-muted">
          <span className="w-28 shrink-0">S3 / Glacier (all)</span>
          <div className="flex h-9 flex-1 overflow-hidden rounded">
            {LAKE_TIERS.map((t) => (
              <div key={t.id} className="flex min-w-0 flex-col justify-center border-r border-bg px-2 text-white transition-all" style={{ width: `${(tierDays[t.id] / lakeDays) * 100}%`, background: t.color }} title={`${t.service}: ${tierDays[t.id]} days`}>
                <span className="truncate text-[10.5px] font-semibold">{t.name}</span>
                <span className="truncate text-[10px] opacity-90">{tierDays[t.id]}d</span>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-5 grid gap-x-6 gap-y-4 md:grid-cols-3 xl:grid-cols-5">
          {STORAGE_TIERS.map((t) => (
            <div key={t.id}>
              <div className="mb-1 flex items-center gap-1.5 text-xs font-medium"><span className="h-2 w-2 rounded-full" style={{ background: t.color }} />{t.name}</div>
              <Slider label={t.service} value={tierDays[t.id]} min={t.id === 'hot' ? 7 : 0} max={t.id === 'archive' ? 2555 : 365} step={t.id === 'archive' ? 5 : 1} onChange={(v) => setTierDays(t.id, v)} format={(v) => `${v} d`} />
              <div className="mt-1 text-[10.5px] text-muted">{t.pricePerGBMonth ? `$${t.pricePerGBMonth}/GB-mo · ` : 'SIEM license · '}{t.retrieval}</div>
            </div>
          ))}
        </div>
      </Section>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Total stored (steady state)" value={`${totalTB.toFixed(0)} TB`} sub={`at ${compression}:1 compression`} tone="store" />
        <Stat label="Lake storage / month" value={fmtUSD(totalMonthly)} sub="illustrative list prices" />
        <Stat label="SIEM hot data" value={fmtGB(calc.siemHotGB)} sub={`${tierDays.hot} days × ${fmtGB(SIEM_GB)}/day`} tone="crit" />
        <Stat label="Hot retention as SIEM ingest" value={fmtUSD(SIEM_GB * 365 * siemPrice)} sub="per year · license-driven" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Section title="Storage by data class">
          <table className="w-full text-xs">
            <thead className="text-left text-[10.5px] uppercase tracking-wider text-muted"><tr><th className="py-1.5 font-medium">Class</th><th className="font-medium">Stored</th><th className="font-medium">Est. / month</th><th className="font-medium">Share</th></tr></thead>
            <tbody>
              {DATA_CLASSES.map((d) => {
                const gb = calc.classes[d.id]
                return (
                  <tr key={d.id} className="border-t border-line/60">
                    <td className="py-2"><span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: d.color }} />{d.name}</td>
                    <td className="font-mono tabular-nums">{fmtGB(gb)}</td>
                    <td className="font-mono tabular-nums">{fmtUSD(calc.classCost[d.id])}</td>
                    <td className="w-32"><div className="h-1.5 overflow-hidden rounded bg-line"><div className="h-full" style={{ width: `${(gb / (totalTB * 1000)) * 100}%`, background: d.color }} /></div></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Section>
        <Section title="Raw data resident per tier (TB)">
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={chartData}>
                <CartesianGrid stroke="rgb(var(--line))" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} interval={0} />
                <YAxis tick={{ fontSize: 10, fill: 'rgb(var(--muted))' }} axisLine={false} tickLine={false} width={40} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgb(var(--raised))' }} formatter={(v) => [`${v} TB`, 'Stored']} />
                <Bar dataKey="tb" radius={[3, 3, 0, 0]} isAnimationActive={false}>{chartData.map((d) => <Cell key={d.name} fill={d.color} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>

      <Section title="Restore & replay" className="mt-4">
        <Slider label="Age of requested data" value={age} min={1} max={Math.max(lakeDays + 30, 400)} onChange={setAge} format={(v) => `${v} days old`} />
        <div className="mt-2 text-xs">
          Located in: {ageTier === 'expired' ? <Badge tone="crit">Beyond retention (deleted per policy)</Badge> : <Badge tone={needsRestore ? 'ai' : 'store'}>{STORAGE_TIERS.find((t) => t.id === ageTier)?.service}</Badge>}
        </div>
        <ol className="mt-4 grid gap-2 md:grid-cols-6">
          {[
            { icon: Search, title: 'Request', text: 'Analyst scopes incident, time range and filter', on: true },
            { icon: Clock, title: 'Locate', text: 'Glue Catalog resolves partitions and tier', on: true },
            { icon: Archive, title: 'Restore', text: needsRestore ? 'Glacier restore: expedited minutes, standard 3–5 h, Deep Archive up to 48 h' : 'Not required, data is directly accessible', on: needsRestore, warn: needsRestore },
            { icon: Waypoints, title: 'Replay', text: 'Cribl replay collector reads S3 objects', on: ageTier !== 'expired' },
            { icon: ShieldCheck, title: 'Scoped index', text: 'Temporary, access-controlled SIEM index', on: ageTier !== 'expired' },
            { icon: RefreshCw, title: 'Expire', text: 'Index and restored copies are removed after the case closes', on: ageTier !== 'expired' },
          ].map((s, i) => (
            <li key={s.title} className={cx('rounded-lg border p-3', !s.on ? 'border-line opacity-40' : s.warn ? 'border-ai/50 bg-ai/5' : 'border-line bg-raised/50')}>
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <s.icon size={13} className={s.warn ? 'text-ai' : 'text-teal'} />
                <span className="font-mono text-[10px] text-muted">{i + 1}</span>{s.title}
                {s.on && !s.warn && <CheckCircle2 size={11} className="ml-auto text-store" />}
              </div>
              <p className="mt-1 text-[11px] leading-snug text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </Section>
      <div className="mt-3"><Disclaimer>Prices are illustrative S3 and Glacier list prices and exclude request, retrieval and monitoring fees. Check current AWS pricing for your region.</Disclaimer></div>
    </div>
  )
}

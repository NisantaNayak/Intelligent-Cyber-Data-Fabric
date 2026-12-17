import { useEffect, useState } from 'react'
import { Play, Pause, RotateCcw, AlertTriangle, CheckCircle2, Sparkles, Circle } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArchitectureCanvas } from '@/components/architecture/ArchitectureCanvas'
import { DetailPanel } from '@/components/architecture/DetailPanel'
import { useFabric, scenarioById } from '@/store/useFabric'
import { SCENARIOS } from '@/data/scenarios'
import { CATEGORIES, sourceById } from '@/data/sources'
import { Badge, Segmented, Slider, cx } from '@/components/common/ui'
import { generateEvent } from '@/simulation/engine'
import type { TelemetryEvent } from '@/types'

const TONE_ICON = { normal: Circle, warn: AlertTriangle, ok: CheckCircle2, ai: Sparkles }
const TONE_CLASS = { normal: 'text-teal', warn: 'text-amber', ok: 'text-store', ai: 'text-ai' }
const SEV_TONE = { info: 'muted', low: 'warm', medium: 'amber', high: 'crit', critical: 'crit' } as const

const tooltipStyle = { background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 6, fontSize: 11 }

function EventStream() {
  const status = useFabric((s) => s.sim.status)
  const sourceId = useFabric((s) => s.sim.sourceId)
  const [events, setEvents] = useState<TelemetryEvent[]>([])
  useEffect(() => {
    if (status !== 'running') return
    const id = setInterval(() => setEvents((e) => [generateEvent(Math.random() < 0.5 ? sourceId : undefined), ...e].slice(0, 14)), 700)
    return () => clearInterval(id)
  }, [status, sourceId])
  if (!events.length) return <div className="py-4 text-center text-xs text-muted">Start the simulation to stream synthetic events.</div>
  return (
    <ul className="space-y-1">
      {events.map((e) => (
        <li key={e.id} className="flex items-center gap-2 rounded bg-raised/60 px-2 py-1 text-[11px]">
          <Badge tone={SEV_TONE[e.severity]}>{e.severity}</Badge>
          <span className="w-20 shrink-0 truncate text-muted">{sourceById(e.sourceId)?.name}</span>
          <span className="truncate">{e.summary}</span>
          <span className={cx('ml-auto shrink-0 text-[10px]', e.detectionCritical ? 'text-crit' : 'text-store')}>{e.detectionCritical ? 'SIEM + S3' : 'S3 only'}</span>
        </li>
      ))}
    </ul>
  )
}

function SimulationPanel() {
  const sim = useFabric((s) => s.sim)
  const sources = useFabric((s) => s.sources)
  const filter = useFabric((s) => s.filter)
  const setFilter = useFabric((s) => s.setFilter)
  const { simSelectScenario, simStart, simPause, simRestart, simSetSpeed, simSetSource } = useFabric.getState()
  const sc = scenarioById(sim.scenarioId)
  const running = sim.status === 'running'
  const metrics = sim.metrics.map((m) => ({ ...m, t: +(m.t / 1000).toFixed(1) }))

  return (
    <div className="space-y-4 p-4">
      <div>
        <div className="label mb-2">Scenario</div>
        <div className="grid grid-cols-5 gap-1">
          {SCENARIOS.map((s) => (
            <button key={s.id} onClick={() => simSelectScenario(s.id)} className={cx('rounded-md border py-1.5 text-sm font-semibold', s.id === sim.scenarioId ? 'border-teal/60 bg-teal/10 text-teal' : 'border-line text-muted hover:text-fg')} title={s.name}>{s.code}</button>
          ))}
        </div>
        <div className="mt-2 text-sm font-semibold">{sc.name}</div>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{sc.summary}</p>
      </div>

      <div className="flex gap-1.5">
        <button className="btn btn-primary flex-1 justify-center" onClick={running ? simPause : simStart}>
          {running ? <><Pause size={13} />Pause</> : <><Play size={13} />{sim.status === 'paused' ? 'Resume' : 'Start'}</>}
        </button>
        <button className="btn flex-1 justify-center" onClick={simRestart}><RotateCcw size={13} />Restart</button>
      </div>

      <Slider label="Animation speed" value={sim.speed} min={0.25} max={3} step={0.25} onChange={simSetSpeed} format={(v) => `${v}×`} />

      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs">
          <span className="text-muted">Source application</span>
          <select className="input mt-1 w-full" value={sim.sourceId} onChange={(e) => simSetSource(e.target.value)}>
            {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="text-xs">
          <span className="text-muted">Telemetry category</span>
          <select className="input mt-1 w-full" value={filter.category} onChange={(e) => setFilter({ category: e.target.value })}>
            <option value="all">All</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
      </div>

      <div>
        <div className="label mb-2">Steps</div>
        <ol className="space-y-1">
          {sc.steps.map((st, i) => {
            const state = sim.status === 'idle' ? 'todo' : i < sim.stepIndex || sim.status === 'done' ? 'done' : i === sim.stepIndex ? 'current' : 'todo'
            const Icon = TONE_ICON[st.tone ?? 'normal']
            return (
              <li key={st.id} className={cx('rounded-md border px-2.5 py-2 transition-colors', state === 'current' ? 'border-teal/50 bg-teal/5' : 'border-transparent', state === 'todo' && 'opacity-50')}>
                <div className="flex items-center gap-2 text-xs font-medium">
                  <Icon size={13} className={TONE_CLASS[st.tone ?? 'normal']} />
                  <span className="font-mono text-[10px] text-muted">{i + 1}</span>
                  {st.title}
                </div>
                {state === 'current' && (
                  <>
                    <p className="mt-1 pl-[42px] text-[11px] leading-relaxed text-muted">{st.description}</p>
                    <div className="ml-[42px] mt-1.5 h-0.5 overflow-hidden rounded bg-line">
                      <div className="h-full bg-teal" style={{ width: `${Math.min(100, (sim.stepElapsed / st.durationMs) * 100)}%` }} />
                    </div>
                  </>
                )}
              </li>
            )
          })}
        </ol>
      </div>

      {sc.id === 'E' && (
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="label">Persistent queue depth</span>
            <Badge tone={sim.queuePct > 60 ? 'crit' : sim.queuePct > 20 ? 'amber' : 'store'}>{Math.round(sim.queuePct)}%{sim.queuePct > 60 ? ' · backpressure' : ''}</Badge>
          </div>
          <div className="h-28">
            <ResponsiveContainer>
              <AreaChart data={metrics}>
                <CartesianGrid stroke="rgb(var(--line))" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="t" hide />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: 'rgb(var(--muted))' }} width={28} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area type="monotone" dataKey="queue" stroke="rgb(var(--amber))" fill="rgb(var(--amber) / 0.2)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[10.5px] text-muted">Route isolation depends on available queue capacity and the backpressure setting (block versus drop) on each destination.</p>
        </div>
      )}

      <div>
        <div className="label mb-1">Throughput (MB/s, simulated)</div>
        <div className="h-32">
          <ResponsiveContainer>
            <LineChart data={metrics}>
              <CartesianGrid stroke="rgb(var(--line))" strokeDasharray="2 4" vertical={false} />
              <XAxis dataKey="t" hide />
              <YAxis tick={{ fontSize: 10, fill: 'rgb(var(--muted))' }} width={28} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line dataKey="ingest" name="Ingest" stroke="rgb(var(--teal))" dot={false} strokeWidth={2} isAnimationActive={false} />
              <Line dataKey="lake" name="→ S3" stroke="rgb(var(--store))" dot={false} strokeWidth={2} isAnimationActive={false} />
              <Line dataKey="siem" name="→ SIEM" stroke="rgb(var(--crit))" dot={false} strokeWidth={2} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <div className="label mb-2">Synthetic event stream</div>
        <EventStream />
      </div>

      {sim.log.length > 0 && (
        <div>
          <div className="label mb-2">Event log</div>
          <ul className="space-y-0.5 font-mono text-[10.5px]">
            {[...sim.log].reverse().map((l, i) => (
              <li key={i} className="flex gap-2"><span className="text-muted">{(l.t / 1000).toFixed(1)}s</span><span className={TONE_CLASS[l.tone]}>{l.text}</span></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function LiveFlowPage() {
  const [tab, setTab] = useState<'sim' | 'details'>('sim')
  const selection = useFabric((s) => s.selection)
  useEffect(() => { if (selection) setTab('details') }, [selection])
  return (
    <div className="flex h-full">
      <div className="min-w-0 flex-1"><ArchitectureCanvas compact /></div>
      <aside className="flex w-[380px] shrink-0 flex-col border-l border-line bg-surface">
        <div className="border-b border-line p-2">
          <Segmented value={tab} onChange={setTab} options={[{ value: 'sim', label: 'Simulation' }, { value: 'details', label: 'Details' }]} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{tab === 'sim' ? <SimulationPanel /> : <DetailPanel embedded />}</div>
      </aside>
    </div>
  )
}

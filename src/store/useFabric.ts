import { create } from 'zustand'
import type { Agent, AgentRecommendation, ApprovalStep, CostInputs, DataSource, Integration, Layer, RoutingPolicy, SimulationScenario } from '@/types'
import { SOURCES, sourceNodeId } from '@/data/sources'
import { POLICIES, NEXT_STATE } from '@/data/policies'
import { AGENTS, RECOMMENDATIONS, APPROVAL_FLOW, REC_EFFECTS } from '@/data/agents'
import { INTEGRATIONS } from '@/data/integrations'
import { SCENARIOS } from '@/data/scenarios'
import { STORAGE_TIERS } from '@/data/storage'
import { DEFAULT_COST_INPUTS } from '@/utils/cost'
import { dependencyClosure, sourcePath, unionPaths } from '@/utils/graph'
import { TOTAL_RAW_GB, SIEM_GB, BRONZE_GB } from '@/data/derived'

export type PageId = 'overview' | 'flow' | 'registry' | 'agents' | 'routing' | 'storage' | 'infra' | 'cost' | 'integrations' | 'settings'
export type Selection = { type: 'node' | 'edge'; id: string } | null
export type PathSet = { nodes: Set<string>; edges: Set<string>; label: string }
export type SimStatus = 'idle' | 'running' | 'paused' | 'done'
export interface LogEntry { t: number; text: string; tone: 'normal' | 'warn' | 'ok' | 'ai' }
export interface MetricSample { t: number; ingest: number; siem: number; lake: number; queue: number }

interface SimState {
  scenarioId: string
  status: SimStatus
  stepIndex: number
  stepElapsed: number
  speed: number
  sourceId: string
  clock: number
  queuePct: number
  active: { nodes: Set<string>; edges: Set<string>; down: Set<string> }
  log: LogEntry[]
  metrics: MetricSample[]
}

export interface FabricState {
  theme: 'dark' | 'light'
  environment: 'Production' | 'Staging' | 'Development'
  sidebarCollapsed: boolean
  presentation: boolean
  page: PageId
  selection: Selection
  highlight: PathSet | null
  filter: { sourceId: string; category: string }
  filterPath: PathSet | null
  flows: { realtime: boolean; batch: boolean; policy: boolean }
  showOptional: boolean
  collapsedLayers: Layer[]
  expandedNodes: string[]
  resetToken: number
  animationSpeed: number

  sources: DataSource[]
  policies: RoutingPolicy[]
  recommendations: AgentRecommendation[]
  agents: Agent[]
  integrations: Integration[]
  costInputs: CostInputs
  tierDays: Record<string, number>
  sim: SimState

  set: (p: Partial<FabricState>) => void
  navigate: (page: PageId) => void
  select: (s: Selection) => void
  highlightDependencies: (nodeId: string) => void
  highlightSource: (sourceId: string) => void
  clearHighlight: () => void
  setFilter: (f: Partial<FabricState['filter']>) => void
  toggleFlow: (k: keyof FabricState['flows']) => void
  toggleLayer: (l: Layer) => void
  toggleNodeExpanded: (id: string) => void
  resetView: () => void
  setCost: (p: Partial<CostInputs>) => void
  setTierDays: (id: string, days: number) => void
  advancePolicy: (id: string) => void
  rejectPolicy: (id: string) => void
  addPolicy: (p: RoutingPolicy) => void
  advanceRecommendation: (id: string) => void
  rejectRecommendation: (id: string) => void
  hydrate: (d: Partial<Pick<FabricState, 'sources' | 'policies' | 'recommendations' | 'agents' | 'integrations'>>) => void

  simSelectScenario: (id: string) => void
  simSetSource: (id: string) => void
  simStart: () => void
  simPause: () => void
  simRestart: () => void
  simSetSpeed: (s: number) => void
  simTick: (dtMs: number) => void
}

const scenarioById = (id: string): SimulationScenario => SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0]

function resolveStep(sc: SimulationScenario, idx: number, sourceId: string) {
  const step = sc.steps[idx]
  const sub = (x: string) => (x === '$src' ? sourceNodeId(sourceId) : x === '$srcEdge' ? `e-src-${sourceId}` : x)
  return { nodes: new Set(step.nodeIds.map(sub)), edges: new Set(step.edgeIds.map(sub)), down: new Set(step.down ?? []) }
}

const PAGE_IDS: PageId[] = ['overview', 'flow', 'registry', 'agents', 'routing', 'storage', 'infra', 'cost', 'integrations', 'settings']
export const pageFromHash = (): PageId | null => {
  const id = (typeof window !== 'undefined' ? window.location.hash.replace('#/', '') : '') as PageId
  return PAGE_IDS.includes(id) ? id : null
}

const EMPTY_ACTIVE = { nodes: new Set<string>(), edges: new Set<string>(), down: new Set<string>() }

const initialSim = (scenarioId = 'A'): SimState => ({
  scenarioId,
  status: 'idle',
  stepIndex: 0,
  stepElapsed: 0,
  speed: 1,
  sourceId: scenarioById(scenarioId).defaultSourceId,
  clock: 0,
  queuePct: 0,
  active: EMPTY_ACTIVE,
  log: [],
  metrics: [],
})

const bumpVersion = (v: string) => {
  const m = v.match(/^v(\d+)\.(\d+)/)
  return m ? `v${m[1]}.${Number(m[2]) + 1}` : v
}

export const useFabric = create<FabricState>((set, get) => ({
  theme: 'dark',
  environment: 'Production',
  sidebarCollapsed: false,
  presentation: false,
  page: pageFromHash() ?? 'overview',
  selection: null,
  highlight: null,
  filter: { sourceId: 'all', category: 'all' },
  filterPath: null,
  flows: { realtime: true, batch: true, policy: true },
  showOptional: true,
  collapsedLayers: [],
  expandedNodes: ['cribl'],
  resetToken: 0,
  animationSpeed: 1,

  sources: SOURCES,
  policies: POLICIES,
  recommendations: RECOMMENDATIONS,
  agents: AGENTS,
  integrations: INTEGRATIONS,
  costInputs: DEFAULT_COST_INPUTS,
  tierDays: Object.fromEntries(STORAGE_TIERS.map((t) => [t.id, t.defaultDays])),
  sim: initialSim(),

  set: (p) => set(p),
  navigate: (page) => set({ page }),
  select: (selection) => set({ selection }),
  highlightDependencies: (nodeId) => {
    // A source's dependencies are its routed path, not every route Cribl serves.
    const src = get().sources.find((s) => sourceNodeId(s.id) === nodeId)
    const c = src ? sourcePath(src.id) : dependencyClosure(nodeId)
    set({ highlight: { ...c, label: 'Upstream & downstream dependencies' } })
  },
  highlightSource: (sourceId) => {
    const p = sourcePath(sourceId)
    const name = get().sources.find((s) => s.id === sourceId)?.name ?? sourceId
    set({ highlight: { ...p, label: `${name} telemetry path` }, selection: { type: 'node', id: sourceNodeId(sourceId) } })
  },
  clearHighlight: () => set({ highlight: null }),
  setFilter: (f) => {
    const filter = { ...get().filter, ...f }
    const ids = get().sources
      .filter((s) => (filter.sourceId === 'all' || s.id === filter.sourceId) && (filter.category === 'all' || s.category === filter.category))
      .map((s) => s.id)
    const active = filter.sourceId !== 'all' || filter.category !== 'all'
    set({ filter, filterPath: active ? { ...unionPaths(ids), label: 'Filter' } : null })
  },
  toggleFlow: (k) => set({ flows: { ...get().flows, [k]: !get().flows[k] } }),
  toggleLayer: (l) => {
    const c = get().collapsedLayers
    set({ collapsedLayers: c.includes(l) ? c.filter((x) => x !== l) : [...c, l] })
  },
  toggleNodeExpanded: (id) => {
    const c = get().expandedNodes
    set({ expandedNodes: c.includes(id) ? c.filter((x) => x !== id) : [...c, id] })
  },
  resetView: () => {
    set({
      selection: null, highlight: null, filter: { sourceId: 'all', category: 'all' }, filterPath: null,
      flows: { realtime: true, batch: true, policy: true }, collapsedLayers: [], expandedNodes: ['cribl'], showOptional: true,
      resetToken: get().resetToken + 1,
    })
  },
  setCost: (p) => set({ costInputs: { ...get().costInputs, ...p } }),
  setTierDays: (id, days) => set({ tierDays: { ...get().tierDays, [id]: days } }),
  advancePolicy: (id) => {
    const target = get().policies.find((p) => p.id === id)
    const next = target && NEXT_STATE[target.state]
    if (!target || !next) return
    set({
      policies: get().policies
        // Deploying a policy supersedes the one previously deployed for that source.
        .filter((p) => !(next === 'deployed' && p.id !== id && p.sourceId === target.sourceId && p.state === 'deployed'))
        .map((p) => (p.id === id ? { ...p, state: next, version: next === 'deployed' ? bumpVersion(p.version) : p.version } : p)),
    })
  },
  rejectPolicy: (id) => set({ policies: get().policies.map((p) => (p.id === id ? { ...p, state: 'rejected' } : p)) }),
  addPolicy: (p) => set({ policies: [p, ...get().policies] }),
  advanceRecommendation: (id) => {
    const recs = get().recommendations
    const rec = recs.find((r) => r.id === id)
    if (!rec || rec.step === 'deployed' || rec.step === 'rejected') return
    const idx = APPROVAL_FLOW.indexOf(rec.step as (typeof APPROVAL_FLOW)[number])
    const step = APPROVAL_FLOW[idx + 1] as ApprovalStep
    let policies = get().policies
    if (step === 'deployed' && REC_EFFECTS[id]) {
      const eff = REC_EFFECTS[id]
      policies = policies.map((p) => (p.sourceId === eff.sourceId && p.state === 'deployed' ? { ...p, siemFraction: eff.siemFraction, version: bumpVersion(p.version), state: 'deployed' } : p))
    }
    set({
      policies,
      recommendations: recs.map((r) => (r.id === id ? { ...r, step, validated: step === 'approved' || step === 'deployed' } : r)),
    })
  },
  rejectRecommendation: (id) => set({ recommendations: get().recommendations.map((r) => (r.id === id ? { ...r, step: 'rejected', validated: false } : r)) }),
  hydrate: (d) => set(d),

  simSelectScenario: (id) => set({ sim: { ...initialSim(id), speed: get().sim.speed } }),
  simSetSource: (sourceId) => {
    const sim = get().sim
    set({ sim: { ...sim, sourceId, active: sim.status === 'idle' ? EMPTY_ACTIVE : resolveStep(scenarioById(sim.scenarioId), sim.stepIndex, sourceId) } })
  },
  simStart: () => {
    const sim = get().sim
    const sc = scenarioById(sim.scenarioId)
    if (sim.status === 'done' || sim.status === 'idle') {
      const fresh = { ...initialSim(sim.scenarioId), speed: sim.speed, sourceId: sim.sourceId }
      set({
        sim: {
          ...fresh, status: 'running', active: resolveStep(sc, 0, sim.sourceId),
          log: [{ t: 0, text: `Scenario ${sc.code} started · ${sc.steps[0].title}`, tone: 'normal' }],
        },
      })
    } else set({ sim: { ...sim, status: 'running' } })
  },
  simPause: () => set({ sim: { ...get().sim, status: 'paused' } }),
  simRestart: () => {
    const sim = get().sim
    set({ sim: { ...initialSim(sim.scenarioId), speed: sim.speed, sourceId: sim.sourceId } })
    get().simStart()
  },
  simSetSpeed: (speed) => set({ sim: { ...get().sim, speed } }),
  simTick: (dtMs) => {
    const sim = get().sim
    if (sim.status !== 'running') return
    const sc = scenarioById(sim.scenarioId)
    const dt = dtMs * sim.speed
    let { stepIndex, stepElapsed, log, active } = sim
    stepElapsed += dt
    let status: SimStatus = sim.status
    const step = sc.steps[stepIndex]
    if (stepElapsed >= step.durationMs) {
      if (stepIndex < sc.steps.length - 1) {
        stepIndex += 1
        stepElapsed = 0
        const ns = sc.steps[stepIndex]
        active = resolveStep(sc, stepIndex, sim.sourceId)
        log = [...log, { t: sim.clock + dt, text: ns.title, tone: ns.tone ?? 'normal' }].slice(-60)
      } else {
        status = 'done'
        stepElapsed = step.durationMs
        log = [...log, { t: sim.clock + dt, text: `Scenario ${sc.code} complete`, tone: 'ok' as const }].slice(-60)
      }
    }
    const cur = sc.steps[stepIndex]
    const prog = Math.min(1, stepElapsed / cur.durationMs)
    const queuePct = cur.queuePct ? cur.queuePct[0] + (cur.queuePct[1] - cur.queuePct[0]) * prog : sc.id === 'E' ? sim.queuePct : 0
    const clock = sim.clock + dt
    let metrics = sim.metrics
    const last = metrics[metrics.length - 1]
    if (!last || clock - last.t >= 500) {
      const jitter = () => 0.92 + Math.random() * 0.16
      const perSec = (gb: number) => (gb * 1024) / 86400 // MB/s
      const siemDown = active.down.has('c-splunk')
      metrics = [
        ...metrics,
        {
          t: clock,
          ingest: +(perSec(TOTAL_RAW_GB) * jitter()).toFixed(1),
          siem: siemDown ? 0 : +(perSec(SIEM_GB) * jitter() * (queuePct > 10 && cur.tone === 'ok' ? 1.8 : 1)).toFixed(1),
          lake: +(perSec(BRONZE_GB) * jitter()).toFixed(1),
          queue: +queuePct.toFixed(1),
        },
      ].slice(-80)
    }
    set({ sim: { ...sim, stepIndex, stepElapsed, status, log, active, clock, queuePct, metrics } })
  },
}))

export { scenarioById }

import { useMemo } from 'react'
import { ArrowRight, GitFork, X, Table2 } from 'lucide-react'
import { motion } from 'framer-motion'
import { useFabric } from '@/store/useFabric'
import { ARCH_EDGES, LAYER_META, edgeById, nodeById } from '@/data/architecture'
import { sourceById } from '@/data/sources'
import { BRONZE_GB, SILVER_GB, GOLD_GB, ARCHIVE_GB, QUARANTINE_GB, TOTAL_RAW_GB, fmtGB, fmtUSD } from '@/data/derived'
import { NodeIcon } from '@/utils/icons'
import { Badge, KV } from '@/components/common/ui'
import { computeCostModels, nodeMonthlyCost } from '@/utils/cost'
import { dependencyClosure, edgeVolumeGB, edgeVolumeLabel } from '@/utils/graph'
import { PATH_COLOR, PATH_LABEL } from '@/components/edges/FlowEdge'
import { CLASS_META } from '@/components/nodes/DataNodes'
import type { ArchitectureNode } from '@/types'

const ZONE_GB: Record<string, number> = { 'z-bronze': BRONZE_GB, 'z-silver': SILVER_GB, 'z-gold': GOLD_GB, 'z-archive': ARCHIVE_GB, 'z-quarantine': QUARANTINE_GB }

function nodeVolume(n: ArchitectureNode): string {
  if (n.sourceId) return `${fmtGB(sourceById(n.sourceId)!.dailyGB)}/day raw`
  if (n.id === 'cribl') return `${fmtGB(TOTAL_RAW_GB)}/day in-flight`
  if (ZONE_GB[n.id] != null) return `${fmtGB(ZONE_GB[n.id])}/day written`
  const inbound = ARCH_EDGES.filter((e) => e.target === n.id).map(edgeVolumeGB).filter((v): v is number => v != null)
  if (inbound.length) return `${fmtGB(inbound.reduce((a, b) => a + b, 0))}/day inbound`
  return n.layer === 'control' ? 'Metadata & samples only' : 'Event-driven / query-based'
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-line px-4 py-3">
      <div className="label mb-1.5">{title}</div>
      {children}
    </div>
  )
}

function Conn({ id, dir }: { id: string; dir: 'in' | 'out' }) {
  const e = edgeById(id)!
  const other = nodeById(dir === 'in' ? e.source : e.target)
  const select = useFabric((s) => s.select)
  return (
    <button className="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left text-xs hover:bg-raised" onClick={() => select({ type: 'edge', id })}>
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: PATH_COLOR[e.path] }} />
      <span className="truncate">{other?.label ?? (dir === 'in' ? e.source : e.target)}</span>
      <span className="ml-auto shrink-0 font-mono text-[10px] text-muted">{edgeVolumeLabel(e)}</span>
    </button>
  )
}

export function DetailPanel({ embedded = false }: { embedded?: boolean }) {
  const selection = useFabric((s) => s.selection)
  const select = useFabric((s) => s.select)
  const costInputs = useFabric((s) => s.costInputs)
  const highlightDependencies = useFabric((s) => s.highlightDependencies)
  const clearHighlight = useFabric((s) => s.clearHighlight)
  const highlight = useFabric((s) => s.highlight)
  const navigate = useFabric((s) => s.navigate)
  const icdf = useMemo(() => computeCostModels(costInputs).find((m) => m.id === 'icdf')!, [costInputs])

  if (!selection) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-8 text-center text-sm text-muted">
        <GitFork size={22} className="mb-3 text-teal" />
        <div className="font-medium text-fg">Select a component or connection</div>
        <p className="mt-1 text-xs">Details, volumes, latency, cost and security considerations appear here. Use “Highlight dependencies” to trace upstream and downstream impact.</p>
      </div>
    )
  }

  const Header = ({ icon, title, sub, badges }: { icon: React.ReactNode; title: string; sub: string; badges?: React.ReactNode }) => (
    <div className="flex items-start gap-3 px-4 py-3">
      <div className="mt-0.5 rounded-md border border-line bg-raised p-1.5">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-semibold leading-tight">{title}</div>
        <div className="mt-0.5 text-[11px] text-muted">{sub}</div>
        {badges && <div className="mt-1.5 flex flex-wrap gap-1">{badges}</div>}
      </div>
      {!embedded && <button className="rounded p-1 text-muted hover:bg-raised hover:text-fg" onClick={() => select(null)} aria-label="Close"><X size={14} /></button>}
    </div>
  )

  if (selection.type === 'edge') {
    const e = edgeById(selection.id)
    if (!e) return null
    const src = nodeById(e.source)
    const dst = nodeById(e.target)
    return (
      <motion.div key={e.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="h-full overflow-y-auto">
        <Header
          icon={<span className="block h-4 w-4 rounded-full" style={{ background: PATH_COLOR[e.path] }} />}
          title={e.label ?? `${src?.label} → ${dst?.label}`}
          sub={PATH_LABEL[e.path]}
          badges={<>{e.flowKind === 'policy' ? <Badge tone="ai">Control flow</Badge> : <Badge tone="teal">Telemetry</Badge>}{e.optional && <Badge>Optional</Badge>}</>}
        />
        <Block title="Direction">
          <div className="flex items-center gap-2 text-xs">
            <button className="truncate rounded border border-line px-2 py-1 hover:border-teal/60" onClick={() => select({ type: 'node', id: e.source })}>{src?.label}</button>
            <ArrowRight size={14} className="shrink-0 text-muted" />
            <button className="truncate rounded border border-line px-2 py-1 hover:border-teal/60" onClick={() => select({ type: 'node', id: e.target })}>{dst?.label}</button>
          </div>
        </Block>
        <Block title="Connection">
          <KV k="Data type" v={e.dataType} />
          <KV k="Format" v={e.format} />
          <KV k="Data volume" v={edgeVolumeLabel(e)} />
          <KV k="Latency category" v={e.latencyCategory} />
          <KV k="Destination" v={e.destination} />
        </Block>
        <Block title="Routing condition">
          <code className="block whitespace-pre-wrap rounded bg-raised px-2 py-1.5 font-mono text-[11px] text-amber">{e.routingCondition}</code>
        </Block>
      </motion.div>
    )
  }

  const n = nodeById(selection.id)
  if (!n) return null
  const inbound = ARCH_EDGES.filter((x) => x.target === n.id)
  const outbound = ARCH_EDGES.filter((x) => x.source === n.id)
  const closure = dependencyClosure(n.id)
  const downstream = [...closure.nodes].map(nodeById).filter((x): x is ArchitectureNode => !!x && x.layer === 'consumers' && x.id !== n.id)
  const cost = nodeMonthlyCost(n, icdf)
  const src = n.sourceId ? sourceById(n.sourceId) : undefined
  const meta = CLASS_META[n.kind]
  const isHighlighted = highlight?.label === 'Upstream & downstream dependencies' && highlight.nodes.has(n.id)

  return (
    <motion.div key={n.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="h-full overflow-y-auto">
      <Header
        icon={<NodeIcon iconKey={n.iconKey} size={18} />}
        title={n.label}
        sub={LAYER_META[n.layer].title}
        badges={<><Badge tone={meta.tone}>{meta.label}</Badge>{n.optional && <Badge>Optional</Badge>}{src?.detectionCritical && <Badge tone="crit">Detection-critical</Badge>}</>}
      />
      <div className="flex gap-1.5 px-4 pb-3">
        <button className="btn btn-primary" onClick={() => (isHighlighted ? clearHighlight() : highlightDependencies(n.id))}><GitFork size={13} />{isHighlighted ? 'Clear highlight' : 'Highlight dependencies'}</button>
        {src && <button className="btn" onClick={() => navigate('registry')}><Table2 size={13} />Registry</button>}
      </div>
      <Block title="Responsibility"><p className="text-xs leading-relaxed">{n.responsibility}</p></Block>
      <Block title="Profile">
        <KV k="Technology" v={n.technology} />
        <KV k="Data volume" v={nodeVolume(n)} />
        <KV k="Processing latency" v={n.latency} />
        <KV k="Data classification" v={n.classification} />
        <KV k="Retention" v={n.retention} />
        <KV k="Est. processing cost" v={cost > 0 ? <span>{fmtUSD(cost)}/mo <span className="text-muted">(illustrative)</span></span> : <span className="text-muted">Included elsewhere</span>} />
        {src && <><KV k="Owner" v={src.owner} /><KV k="Ingestion" v={src.ingestion} /><KV k="OCSF" v={src.ocsf} /></>}
      </Block>
      {n.awsResources.length > 0 && (
        <Block title="Associated AWS resources">
          <div className="flex flex-wrap gap-1">{n.awsResources.map((r) => <Badge key={r} tone="amber">{r}</Badge>)}</div>
        </Block>
      )}
      <Block title={`Inputs (${inbound.length})`}>{inbound.length ? inbound.slice(0, 16).map((e) => <Conn key={e.id} id={e.id} dir="in" />) : <div className="text-xs text-muted">Origin of data</div>}</Block>
      <Block title={`Outputs (${outbound.length})`}>{outbound.length ? outbound.map((e) => <Conn key={e.id} id={e.id} dir="out" />) : <div className="text-xs text-muted">Terminal consumer</div>}</Block>
      {downstream.length > 0 && (
        <Block title="Downstream consumers">
          <div className="flex flex-wrap gap-1">{downstream.map((d) => <button key={d.id} onClick={() => select({ type: 'node', id: d.id })}><Badge tone="warm">{d.label}</Badge></button>)}</div>
        </Block>
      )}
      <Block title="Security considerations">
        <ul className="list-disc space-y-1 pl-4 text-xs">{n.security.map((s) => <li key={s}>{s}</li>)}</ul>
      </Block>
    </motion.div>
  )
}

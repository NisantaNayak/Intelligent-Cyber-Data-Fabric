import { memo } from 'react'
import type { Node, NodeProps } from '@xyflow/react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { NodeShell, type ArchNodeData } from './shared'
import { NodeIcon } from '@/utils/icons'
import { Badge, StatusDot, cx } from '@/components/common/ui'
import { useFabric } from '@/store/useFabric'
import { CATEGORY_COLOR, sourceById } from '@/data/sources'
import { fmtGB, BRONZE_GB, SILVER_GB, GOLD_GB, ARCHIVE_GB, QUARANTINE_GB } from '@/data/derived'
import { ARCH_EDGES } from '@/data/architecture'
import type { FlowPath, ServiceClass } from '@/types'

type P = NodeProps<Node<ArchNodeData>>

function ExpandButton({ id }: { id: string }) {
  const expanded = useFabric((s) => s.expandedNodes.includes(id))
  const toggle = useFabric((s) => s.toggleNodeExpanded)
  return (
    <button
      className="nodrag rounded p-0.5 text-muted hover:bg-raised hover:text-fg"
      onClick={(e) => { e.stopPropagation(); toggle(id) }}
      aria-label={expanded ? 'Collapse node' : 'Expand node'}
    >
      {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
    </button>
  )
}

export const SourceNode = memo(function SourceNode({ id, data, selected }: P) {
  const s = sourceById(data.arch.sourceId!)!
  const expanded = useFabric((st) => st.expandedNodes.includes(id))
  return (
    <NodeShell id={id} selected={selected} width={230} accent={CATEGORY_COLOR[s.category]}>
      <div className="flex items-center gap-2 px-2.5 pt-2">
        <NodeIcon iconKey={data.arch.iconKey} size={15} />
        <span className="truncate text-[13px] font-semibold">{s.name}</span>
        <span className="ml-auto flex items-center gap-1">
          <StatusDot status={s.status} />
          <ExpandButton id={id} />
        </span>
      </div>
      <div className="flex items-center gap-1.5 px-2.5 pb-2 pt-1">
        <span className="font-mono text-[11px] tabular-nums text-teal">{fmtGB(s.dailyGB)}/d</span>
        <Badge>{s.ingestion}</Badge>
        {s.detectionCritical && <Badge tone="crit">Critical</Badge>}
      </div>
      {expanded && (
        <div className="space-y-0.5 border-t border-line px-2.5 py-1.5 text-[10.5px] text-muted">
          <div className="flex justify-between"><span>SIEM share</span><span className="text-fg">{Math.round(s.siemFraction * 100)}%</span></div>
          <div className="flex justify-between"><span>OCSF</span><span className="text-fg">{s.ocsf}</span></div>
          <div className="flex justify-between"><span>Latency</span><span className="text-fg">{s.latency}</span></div>
          <div className="flex justify-between"><span>Quality</span><span className="text-fg">{s.quality}</span></div>
        </div>
      )}
    </NodeShell>
  )
})

const ZONE_ACCENT: Record<string, string> = { 'z-bronze': '#c08457', 'z-silver': '#b8c2d0', 'z-gold': '#fbbf24', 'z-archive': '#a78bfa', 'z-quarantine': '#f87171' }
const ZONE_GB: Record<string, number> = { 'z-bronze': BRONZE_GB, 'z-silver': SILVER_GB, 'z-gold': GOLD_GB, 'z-archive': ARCHIVE_GB, 'z-quarantine': QUARANTINE_GB }

export const ZoneNode = memo(function ZoneNode({ id, data, selected }: P) {
  const a = data.arch
  const expanded = useFabric((st) => st.expandedNodes.includes(id))
  return (
    <NodeShell id={id} selected={selected} width={220} accent={ZONE_ACCENT[id]}>
      <div className="flex items-center gap-2 px-2.5 pt-2">
        <NodeIcon iconKey={id === 'z-archive' ? 'archive' : 's3'} size={15} />
        <span className="truncate text-[13px] font-semibold">{a.label}</span>
        <span className="ml-auto"><ExpandButton id={id} /></span>
      </div>
      <div className="truncate px-2.5 font-mono text-[10px] text-muted">{a.subtitle}</div>
      <div className="flex items-center gap-1.5 px-2.5 pb-2 pt-1.5">
        <span className="font-mono text-[11px] tabular-nums text-store">{fmtGB(ZONE_GB[id])}/d</span>
        <Badge tone="store">Persistent</Badge>
      </div>
      {expanded && <div className="border-t border-line px-2.5 py-1.5 text-[10.5px] leading-snug text-muted">{a.responsibility}<div className="mt-1 text-fg">{a.retention}</div></div>}
    </NodeShell>
  )
})

export const CLASS_META: Record<ServiceClass, { label: string; tone: 'store' | 'amber' | 'warm' | 'ai' | 'teal' | 'muted' | 'crit' }> = {
  storage: { label: 'Storage', tone: 'store' },
  compute: { label: 'Compute', tone: 'amber' },
  catalog: { label: 'Catalog', tone: 'warm' },
  governance: { label: 'Governance', tone: 'crit' },
  streaming: { label: 'Streaming', tone: 'teal' },
  source: { label: 'Source', tone: 'teal' },
  platform: { label: 'Platform', tone: 'amber' },
  consumer: { label: 'Consumer', tone: 'warm' },
  agent: { label: 'AI agent', tone: 'ai' },
  'ai-infra': { label: 'AI infra', tone: 'ai' },
  gate: { label: 'Governance', tone: 'ai' },
}

export const ServiceNode = memo(function ServiceNode({ id, data, selected }: P) {
  const a = data.arch
  const meta = CLASS_META[a.kind]
  return (
    <NodeShell id={id} selected={selected} width={a.width ?? 200} className={cx(a.optional && 'border-dashed')}>
      <div className="flex items-center gap-2 px-2.5 py-2">
        <NodeIcon iconKey={a.iconKey} size={15} />
        <div className="min-w-0">
          <div className="truncate text-[12.5px] font-semibold">{a.label}</div>
          <div className="mt-1 flex gap-1">
            <Badge tone={meta.tone}>{meta.label}</Badge>
            {a.optional && <Badge>Optional</Badge>}
          </div>
        </div>
      </div>
    </NodeShell>
  )
})

const PATH_BADGE: Partial<Record<FlowPath, [string, 'crit' | 'warm' | 'store']>> = { hot: ['Hot', 'crit'], warm: ['Warm', 'warm'], cold: ['Cold', 'store'] }

export const ConsumerNode = memo(function ConsumerNode({ id, data, selected }: P) {
  const a = data.arch
  const paths = [...new Set(ARCH_EDGES.filter((e) => e.target === id).map((e) => e.path))].filter((p) => PATH_BADGE[p])
  return (
    <NodeShell id={id} selected={selected} width={220}>
      <div className="flex items-center gap-2 px-2.5 py-2">
        <NodeIcon iconKey={a.iconKey} size={15} />
        <div className="min-w-0">
          <div className="truncate text-[12.5px] font-semibold">{a.label}</div>
          <div className="mt-1 flex gap-1">
            {paths.map((p) => <Badge key={p} tone={PATH_BADGE[p]![1]}>{PATH_BADGE[p]![0]}</Badge>)}
          </div>
        </div>
      </div>
    </NodeShell>
  )
})

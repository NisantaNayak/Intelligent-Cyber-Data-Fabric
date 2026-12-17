import { memo } from 'react'
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type Edge, type EdgeProps } from '@xyflow/react'
import { useFabric, type FabricState } from '@/store/useFabric'
import type { DataFlowEdge, FlowPath } from '@/types'
import { edgeVolumeGB } from '@/utils/graph'

export type FlowEdgeData = { flow: DataFlowEdge }
type EdgeVisual = 'normal' | 'active' | 'muted' | 'dim' | 'hl'

export const PATH_COLOR: Record<FlowPath, string> = {
  hot: 'rgb(var(--crit))',
  warm: 'rgb(var(--warm))',
  cold: 'rgb(var(--store))',
  policy: 'rgb(var(--ai))',
  observe: 'rgb(var(--ai))',
  replay: 'rgb(var(--amber))',
  source: 'rgb(var(--teal))',
  lineage: 'rgb(var(--muted))',
}

export const PATH_LABEL: Record<FlowPath, string> = {
  hot: 'Hot path · detection & response',
  warm: 'Warm path · near-real-time',
  cold: 'Cold path · historical analytics',
  policy: 'Policy / control flow',
  observe: 'Metadata & observation',
  replay: 'Restore & replay',
  source: 'Source ingestion',
  lineage: 'Zone lineage',
}

function edgeVisual(s: FabricState, id: string): EdgeVisual {
  const sim = s.sim
  if (sim.status === 'running' || sim.status === 'paused') return sim.active.edges.has(id) ? 'active' : 'muted'
  if (s.highlight) return s.highlight.edges.has(id) ? 'hl' : 'dim'
  if (s.filterPath) return s.filterPath.edges.has(id) ? 'normal' : 'dim'
  return 'normal'
}

const widthFor = (gb: number | null) => (gb == null ? 1.25 : Math.min(4.5, 1.25 + Math.log10(1 + gb) * 0.95))

export const FlowEdge = memo(function FlowEdge(props: EdgeProps<Edge<FlowEdgeData>>) {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected, markerEnd } = props
  const v = useFabric((s) => edgeVisual(s, id))
  const paused = useFabric((s) => s.sim.status === 'paused')
  const flow = data!.flow
  const [path, lx, ly] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 14, offset: 18 })
  const color = PATH_COLOR[flow.path]
  const isControl = flow.path === 'policy' || flow.path === 'observe'
  const w = widthFor(edgeVolumeGB(flow)) * (selected ? 1.6 : 1) * (v === 'active' ? 1.3 : 1)
  const opacity = v === 'dim' ? 0.08 : v === 'muted' ? 0.12 : v === 'active' || v === 'hl' ? 1 : flow.optional ? 0.45 : 0.7
  const dashClass = v === 'dim' || v === 'muted' ? '' : isControl ? 'edge-policy' : flow.optional ? 'edge-policy' : 'edge-flow'
  const showLabel = flow.label && (v === 'active' || v === 'hl' || selected || (v === 'normal' && (flow.path === 'policy' || flow.path === 'replay' || flow.path === 'hot')))

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        className={dashClass}
        style={{
          stroke: color,
          strokeWidth: w,
          opacity,
          strokeDasharray: isControl || flow.optional ? '3 6' : v === 'dim' || v === 'muted' ? undefined : '6 6',
          animationPlayState: paused ? 'paused' : 'running',
          transition: 'opacity .3s',
        }}
        interactionWidth={14}
      />
      {v === 'active' && !paused && (
        <circle r={4} fill={color}>
          <animateMotion dur="1.6s" repeatCount="indefinite" path={path} />
        </circle>
      )}
      {showLabel && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-none absolute rounded border bg-surface/95 px-1.5 py-0.5 text-[10px] font-medium"
            style={{ transform: `translate(-50%, -50%) translate(${lx}px, ${ly}px)`, borderColor: color, color, maxWidth: flow.path === 'policy' ? 420 : 180 }}
          >
            {flow.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
})

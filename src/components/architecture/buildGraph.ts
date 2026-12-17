import { MarkerType, type Edge, type Node } from '@xyflow/react'
import { ARCH_EDGES, ARCH_NODES, CATEGORY_LABELS, COL, CONTROL_Y, AGENT_Y, LAYER_META } from '@/data/architecture'
import { CATEGORY_COLOR } from '@/data/sources'
import type { FlowKind, Layer, SourceCategory } from '@/types'
import { rendererFor } from '@/components/nodes'
import { PATH_COLOR, type FlowEdgeData } from '@/components/edges/FlowEdge'

const HEADER_WIDTH: Record<Layer, number> = { sources: 230, cribl: 340, aws: COL.resB + 200 - COL.zones, consumers: COL.cons2 + 220 - COL.cons1, control: 2080 }

export interface BuildOptions {
  collapsedLayers: Layer[]
  flows: Record<FlowKind, boolean>
  showOptional: boolean
}

export function buildGraph({ collapsedLayers, flows, showOptional }: BuildOptions): { nodes: Node[]; edges: Edge[] } {
  const collapsed = new Set(collapsedLayers)
  const nodes: Node[] = []

  nodes.push({
    id: 'plane-control', type: 'plane', position: { x: -30, y: CONTROL_Y - 90 }, draggable: false, selectable: false, zIndex: -1,
    data: { width: 2170, height: collapsed.has('control') ? 80 : AGENT_Y - CONTROL_Y + 200, label: '' },
  })

  ;(Object.keys(LAYER_META) as Layer[]).forEach((layer) => {
    const m = LAYER_META[layer]
    nodes.push({
      id: `layer-${layer}`, type: 'layerHeader', draggable: false, selectable: false,
      position: { x: m.x, y: layer === 'control' ? m.y : -4 },
      data: { layer, title: m.title, subtitle: m.subtitle, color: m.color, hiddenCount: ARCH_NODES.filter((n) => n.layer === layer).length, width: HEADER_WIDTH[layer] },
    })
  })

  if (!collapsed.has('sources')) {
    CATEGORY_LABELS.forEach((c) =>
      nodes.push({ id: `cat-${c.category}`, type: 'categoryLabel', position: { x: COL.sources, y: c.y }, draggable: false, selectable: false, data: { label: c.category, color: CATEGORY_COLOR[c.category as SourceCategory] } }),
    )
  }

  const visible = new Set<string>()
  ARCH_NODES.forEach((n) => {
    if (collapsed.has(n.layer)) return
    if (n.optional && !showOptional) return
    visible.add(n.id)
    nodes.push({ id: n.id, type: rendererFor(n), position: n.position, data: { arch: n } })
  })

  const endpoint = (id: string) => {
    if (visible.has(id)) return id
    const n = ARCH_NODES.find((x) => x.id === id)
    if (n && collapsed.has(n.layer)) return `layer-${n.layer}`
    return null
  }

  const seen = new Set<string>()
  const edges: Edge[] = []
  for (const f of ARCH_EDGES) {
    if (!flows[f.flowKind]) continue
    if (f.optional && !showOptional) continue
    const s = endpoint(f.source)
    const t = endpoint(f.target)
    if (!s || !t || s === t) continue
    const key = `${s}|${t}|${f.path}`
    if (seen.has(key)) continue
    seen.add(key)
    const rerouted = s !== f.source || t !== f.target
    edges.push({
      id: f.id,
      source: s,
      target: t,
      sourceHandle: s.startsWith('layer-') ? 'r-out' : f.sourceHandle,
      targetHandle: t.startsWith('layer-') ? (rerouted && f.targetHandle.startsWith('b') ? 'b-in' : 'l-in') : f.targetHandle,
      type: 'flow',
      data: { flow: f } satisfies FlowEdgeData,
      markerEnd: { type: MarkerType.ArrowClosed, color: PATH_COLOR[f.path], width: 14, height: 14 },
      zIndex: f.path === 'policy' ? 1 : 0,
    })
  }
  return { nodes, edges }
}

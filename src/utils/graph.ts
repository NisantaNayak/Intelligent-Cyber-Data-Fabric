import type { DataFlowEdge } from '@/types'
import { ARCH_EDGES } from '@/data/architecture'
import { SOURCES, sourceById, sourceNodeId } from '@/data/sources'
import { ARCHIVE_GB, BRONZE_GB, CRITICAL_GB, GOLD_GB, QUARANTINE_GB, SIEM_GB, SILVER_GB, TOTAL_RAW_GB, fmtGB } from '@/data/derived'

const SIEM_DESTS = ['c-splunk', 'c-csngsiem']

export function edgeVolumeGB(edge: DataFlowEdge): number | null {
  const v = edge.volume
  if (typeof v === 'object') {
    if ('sourceId' in v) return sourceById(v.sourceId)?.dailyGB ?? 0
    return SOURCES.reduce((a, s) => {
      const dests = s.destinations.filter((d) => SIEM_DESTS.includes(d))
      return dests.includes(v.dest) ? a + (s.dailyGB * s.siemFraction) / dests.length : a
    }, 0)
  }
  const map: Record<string, number | null> = { all: TOTAL_RAW_GB, siem: SIEM_GB, lake: BRONZE_GB, silver: SILVER_GB, gold: GOLD_GB, critical: CRITICAL_GB, quarantine: QUARANTINE_GB, archive: ARCHIVE_GB, none: null }
  return map[v]
}

export function edgeVolumeLabel(edge: DataFlowEdge): string {
  const gb = edgeVolumeGB(edge)
  if (gb == null) return edge.path === 'policy' || edge.path === 'observe' ? 'Control / metadata only' : 'Event-driven (low volume)'
  return `${fmtGB(gb)}/day`
}

/** Upstream + downstream closure of a node across telemetry edges (control edges excluded unless the node is in the control plane). */
export function dependencyClosure(nodeId: string, edges: DataFlowEdge[] = ARCH_EDGES): { nodes: Set<string>; edges: Set<string> } {
  const nodes = new Set<string>([nodeId])
  const edgeSet = new Set<string>()
  const isControl = (e: DataFlowEdge) => e.flowKind === 'policy'
  const startIsControl = edges.some((e) => isControl(e) && (e.source === nodeId || e.target === nodeId)) && !edges.some((e) => !isControl(e) && (e.source === nodeId || e.target === nodeId))
  const usable = edges.filter((e) => (startIsControl ? true : !isControl(e)) && e.path !== 'replay')

  const walk = (dir: 'down' | 'up') => {
    const queue = [nodeId]
    const seen = new Set([nodeId])
    while (queue.length) {
      const cur = queue.shift()!
      for (const e of usable) {
        const from = dir === 'down' ? e.source : e.target
        const to = dir === 'down' ? e.target : e.source
        if (from !== cur) continue
        edgeSet.add(e.id)
        if (!seen.has(to)) {
          seen.add(to)
          nodes.add(to)
          if (!(dir === 'up' && to === 'cribl')) queue.push(to)
        }
      }
    }
  }
  walk('down')
  walk('up')
  // Upstream of Cribl, include only the sources routed to this component (all of them if none is specific).
  if (nodes.has('cribl') && nodeId !== 'cribl') {
    const feeding = SOURCES.filter((s) => s.pathNodeIds.includes(nodeId))
    const keep = new Set((feeding.length ? feeding : SOURCES).map((s) => s.id))
    SOURCES.forEach((s) => {
      if (keep.has(s.id)) nodes.add(sourceNodeId(s.id))
      else edgeSet.delete(`e-src-${s.id}`)
      if (keep.has(s.id)) edgeSet.add(`e-src-${s.id}`)
    })
  }
  return { nodes, edges: edgeSet }
}

/** Path for a given source: its curated node list plus the edges connecting those nodes. */
export function sourcePath(sourceId: string, edges: DataFlowEdge[] = ARCH_EDGES) {
  const s = sourceById(sourceId)
  if (!s) return { nodes: new Set<string>(), edges: new Set<string>() }
  const nodes = new Set<string>([sourceNodeId(sourceId), ...s.pathNodeIds])
  const edgeIds = new Set(
    edges.filter((e) => nodes.has(e.source) && nodes.has(e.target) && e.flowKind !== 'policy' && e.path !== 'replay' && (e.path !== 'source' || e.source === sourceNodeId(sourceId))).map((e) => e.id),
  )
  return { nodes, edges: edgeIds }
}

export function unionPaths(sourceIds: string[]) {
  const nodes = new Set<string>()
  const edges = new Set<string>()
  sourceIds.forEach((id) => {
    const p = sourcePath(id)
    p.nodes.forEach((n) => nodes.add(n))
    p.edges.forEach((e) => edges.add(e))
  })
  return { nodes, edges }
}

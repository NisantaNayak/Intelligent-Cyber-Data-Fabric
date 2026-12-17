import { SourceNode, ZoneNode, ServiceNode, ConsumerNode } from './DataNodes'
import { CriblNode } from './CriblNode'
import { AgentNode, GateNode, InfraNode } from './ControlNodes'
import { LayerHeaderNode, CategoryLabelNode, PlaneNode } from './StructureNodes'
import type { ArchitectureNode } from '@/types'

export const nodeTypes = {
  source: SourceNode,
  zone: ZoneNode,
  service: ServiceNode,
  consumer: ConsumerNode,
  cribl: CriblNode,
  agent: AgentNode,
  gate: GateNode,
  infra: InfraNode,
  layerHeader: LayerHeaderNode,
  categoryLabel: CategoryLabelNode,
  plane: PlaneNode,
}

/** Maps a domain node onto its React Flow renderer. */
export function rendererFor(n: ArchitectureNode): keyof typeof nodeTypes {
  if (n.id === 'cribl') return 'cribl'
  if (n.id.startsWith('z-')) return 'zone'
  switch (n.kind) {
    case 'source': return 'source'
    case 'consumer': return 'consumer'
    case 'agent': return 'agent'
    case 'gate': return 'gate'
    case 'ai-infra': return 'infra'
    default: return 'service'
  }
}

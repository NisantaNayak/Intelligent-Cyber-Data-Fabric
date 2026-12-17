import { memo } from 'react'
import type { Node, NodeProps } from '@xyflow/react'
import { ShieldCheck } from 'lucide-react'
import { NodeShell, type ArchNodeData } from './shared'
import { NodeIcon } from '@/utils/icons'
import { useFabric } from '@/store/useFabric'
import { Badge, cx } from '@/components/common/ui'

type P = NodeProps<Node<ArchNodeData>>

const STATUS_TONE = { idle: 'muted', running: 'teal', 'waiting-approval': 'amber', attention: 'crit' } as const
const STATUS_LABEL = { idle: 'Idle', running: 'Running', 'waiting-approval': 'Awaiting approval', attention: 'Attention' }

export const AgentNode = memo(function AgentNode({ id, data, selected }: P) {
  const agent = useFabric((s) => s.agents.find((a) => a.id === id))
  return (
    <NodeShell id={id} selected={selected} width={235} accent="rgb(var(--ai))" className="bg-ai/[0.04]">
      <div className="flex items-center gap-2 px-2.5 pt-2">
        <NodeIcon iconKey="agent" size={15} />
        <span className="truncate text-[12.5px] font-semibold">{data.arch.label}</span>
      </div>
      <div className="flex items-center gap-1.5 px-2.5 pb-2 pt-1.5">
        {agent && <Badge tone={STATUS_TONE[agent.status]}>{STATUS_LABEL[agent.status]}</Badge>}
        {agent && <span className="whitespace-nowrap text-[10.5px] text-muted">{agent.findings} findings</span>}
        
      </div>
    </NodeShell>
  )
})

const STEPS = ['Recommendation', 'Simulation', 'Validation', 'Human Approval', 'Deployment']

export const GateNode = memo(function GateNode({ id, selected }: P) {
  const pending = useFabric((s) => s.recommendations.filter((r) => !['deployed', 'rejected'].includes(r.step)).length)
  const simGateStep = useFabric((s) => {
    if (s.sim.status !== 'running' && s.sim.status !== 'paused') return -1
    if (!s.sim.active.nodes.has('gate')) return -1
    if (s.sim.active.edges.has('e-gate-cribl')) return 4
    return s.sim.scenarioId === 'D' && s.sim.stepIndex === 5 ? 3 : 0
  })
  return (
    <NodeShell id={id} selected={selected} width={520} className="border-ai/50 bg-ai/[0.05]">
      <div className="flex items-center gap-2 px-3 pt-2.5">
        <ShieldCheck size={16} className="text-ai" />
        <span className="text-[13px] font-semibold">Governance Gate</span>
        <Badge tone="ai" className="ml-auto">{pending} open recommendations</Badge>
      </div>
      <div className="flex items-center gap-1 px-3 py-2">
        {STEPS.map((s, i) => (
          <div key={s} className="flex flex-1 items-center gap-1">
            <div className={cx('flex-1 rounded border px-1.5 py-1 text-center text-[10px] font-medium', i === 3 ? 'border-amber/50 text-amber' : 'border-ai/40 text-ai', simGateStep >= i && 'bg-ai/20')}>{s}</div>
            {i < STEPS.length - 1 && <span className="text-[10px] text-ai">→</span>}
          </div>
        ))}
      </div>
      <div className="px-3 pb-2.5 text-[10.5px] text-muted">Agents cannot discard detection-critical telemetry or deploy production routing changes.</div>
    </NodeShell>
  )
})

export const InfraNode = memo(function InfraNode({ id, data, selected }: P) {
  return (
    <NodeShell id={id} selected={selected} width={220} className="border-ai/30">
      <div className="flex items-center gap-2 px-2.5 py-2.5">
        <NodeIcon iconKey={data.arch.iconKey} size={15} />
        <span className="truncate text-[12.5px] font-semibold">{data.arch.label}</span>
        <Badge tone="ai" className="ml-auto">AI infra</Badge>
      </div>
    </NodeShell>
  )
})

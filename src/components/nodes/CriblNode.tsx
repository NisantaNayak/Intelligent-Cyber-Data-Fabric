import { memo } from 'react'
import type { Node, NodeProps } from '@xyflow/react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { NodeShell, type ArchNodeData } from './shared'
import { NodeIcon } from '@/utils/icons'
import { useFabric } from '@/store/useFabric'
import { CRIBL_STAGES } from '@/data/architecture'
import { TOTAL_RAW_GB, SIEM_GB, BRONZE_GB, fmtGB } from '@/data/derived'
import { Badge, cx } from '@/components/common/ui'

const TONE: Record<string, string> = { teal: 'bg-teal', amber: 'bg-amber', crit: 'bg-crit', warm: 'bg-warm', store: 'bg-store' }

export const CriblNode = memo(function CriblNode({ id, selected }: NodeProps<Node<ArchNodeData>>) {
  const expanded = useFabric((s) => s.expandedNodes.includes(id))
  const toggle = useFabric((s) => s.toggleNodeExpanded)
  const queue = useFabric((s) => (s.sim.scenarioId === 'E' && s.sim.status !== 'idle' ? s.sim.queuePct : 0))
  const replaying = useFabric((s) => s.sim.status === 'running' && s.sim.active.edges.has('e-replay-bronze'))

  return (
    <NodeShell id={id} selected={selected} width={340} accent="rgb(var(--amber))">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
        <NodeIcon iconKey="cribl" size={18} />
        <div>
          <div className="text-sm font-semibold">Cribl Stream</div>
          <div className="text-[10.5px] text-muted">Telemetry management · in-flight only, not storage</div>
        </div>
        <button className="nodrag ml-auto rounded p-1 text-muted hover:bg-raised hover:text-fg" onClick={(e) => { e.stopPropagation(); toggle(id) }} aria-label="Toggle Cribl stages">
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
      </div>
      <div className="grid grid-cols-3 gap-px border-b border-line bg-line text-center">
        {[['In', TOTAL_RAW_GB, 'text-teal'], ['→ SIEM', SIEM_GB, 'text-crit'], ['→ S3', BRONZE_GB, 'text-store']].map(([l, v, c]) => (
          <div key={l as string} className="bg-surface py-1.5">
            <div className="text-[9.5px] uppercase tracking-wider text-muted">{l}</div>
            <div className={cx('font-mono text-xs font-medium tabular-nums', c as string)}>{fmtGB(v as number)}/d</div>
          </div>
        ))}
      </div>
      {expanded ? (
        <ol className="space-y-1 p-2.5">
          {CRIBL_STAGES.map((st, i) => (
            <li key={st.id} className={cx('rounded-md border border-line bg-raised/60 px-2.5 py-1.5', st.id === 'replay' && replaying && 'border-store')}>
              <div className="flex items-center gap-2">
                <span className={cx('h-1.5 w-1.5 rounded-full', TONE[st.tone])} />
                <span className="font-mono text-[10px] text-muted">{String(i + 1).padStart(2, '0')}</span>
                <span className="text-[12px] font-medium">{st.name}</span>
                {st.id === 'pq' && queue > 0 && <Badge tone={queue > 60 ? 'crit' : 'amber'} className="ml-auto">{Math.round(queue)}% full</Badge>}
              </div>
              <div className="pl-[30px] text-[10.5px] text-muted">{st.detail}</div>
              {st.id === 'pq' && queue > 0 && (
                <div className="ml-[30px] mt-1 h-1 overflow-hidden rounded bg-line">
                  <div className={cx('h-full transition-all', queue > 60 ? 'bg-crit' : 'bg-amber')} style={{ width: `${queue}%` }} />
                </div>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <div className="flex flex-wrap gap-1 p-2.5">
          {CRIBL_STAGES.map((st) => (
            <span key={st.id} className="inline-flex items-center gap-1 rounded border border-line bg-raised px-1.5 py-0.5 text-[10px]">
              <span className={cx('h-1 w-1 rounded-full', TONE[st.tone])} />
              {st.name}
            </span>
          ))}
        </div>
      )}
    </NodeShell>
  )
})

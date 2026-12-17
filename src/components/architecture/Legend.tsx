import { PATH_COLOR, PATH_LABEL } from '@/components/edges/FlowEdge'
import type { FlowPath } from '@/types'

const ORDER: FlowPath[] = ['source', 'hot', 'warm', 'cold', 'lineage', 'replay', 'policy']

export function Legend() {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-line bg-surface px-3 py-1.5 text-[11px] text-muted">
      {ORDER.map((p) => (
        <span key={p} className="inline-flex items-center gap-1.5">
          <svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke={PATH_COLOR[p]} strokeWidth="2.5" strokeDasharray={p === 'policy' ? '3 4' : '6 4'} /></svg>
          {PATH_LABEL[p]}
        </span>
      ))}
      <span className="ml-auto hidden xl:inline">Line weight ∝ daily volume · dashed border = optional component</span>
    </div>
  )
}

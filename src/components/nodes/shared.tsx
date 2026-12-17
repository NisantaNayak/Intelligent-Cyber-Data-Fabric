import { Handle, Position } from '@xyflow/react'
import type { ReactNode } from 'react'
import { useFabric, type FabricState } from '@/store/useFabric'
import { cx } from '@/components/common/ui'
import type { ArchitectureNode } from '@/types'

export type ArchNodeData = { arch: ArchitectureNode }
export type Visual = 'normal' | 'active' | 'down' | 'muted' | 'dim' | 'hl'

export function nodeVisual(s: FabricState, id: string): Visual {
  const sim = s.sim
  if (sim.status === 'running' || sim.status === 'paused') {
    if (sim.active.down.has(id)) return 'down'
    if (sim.active.nodes.has(id)) return 'active'
    return 'muted'
  }
  if (s.highlight) return s.highlight.nodes.has(id) ? 'hl' : 'dim'
  if (s.filterPath) return s.filterPath.nodes.has(id) ? 'normal' : 'dim'
  return 'normal'
}

export const useNodeVisual = (id: string) => useFabric((s) => nodeVisual(s, id))

const VISUAL: Record<Visual, string> = {
  normal: '',
  active: 'ring-2 ring-teal shadow-[0_0_0_4px_rgb(var(--teal)/0.12)]',
  down: 'ring-2 ring-crit opacity-90',
  muted: 'opacity-40',
  dim: 'opacity-20',
  hl: 'ring-1 ring-teal/70',
}

const hStyle = (pct?: number) => ({ opacity: 0, width: 6, height: 6, minWidth: 0, minHeight: 0, ...(pct != null ? { left: `${pct}%` } : {}) })

/** Eight invisible handles: every side has an in (target) and out (source) handle. */
export function Handles() {
  return (
    <>
      <Handle type="target" id="l-in" position={Position.Left} style={hStyle()} isConnectable={false} />
      <Handle type="source" id="l-out" position={Position.Left} style={hStyle()} isConnectable={false} />
      <Handle type="target" id="r-in" position={Position.Right} style={hStyle()} isConnectable={false} />
      <Handle type="source" id="r-out" position={Position.Right} style={hStyle()} isConnectable={false} />
      <Handle type="target" id="t-in" position={Position.Top} style={hStyle(35)} isConnectable={false} />
      <Handle type="source" id="t-out" position={Position.Top} style={hStyle(65)} isConnectable={false} />
      <Handle type="target" id="b-in" position={Position.Bottom} style={hStyle(35)} isConnectable={false} />
      <Handle type="source" id="b-out" position={Position.Bottom} style={hStyle(65)} isConnectable={false} />
    </>
  )
}

export function NodeShell({ id, selected, width, accent, children, className }: { id: string; selected?: boolean; width?: number; accent?: string; children: ReactNode; className?: string }) {
  const v = useNodeVisual(id)
  return (
    <div
      className={cx('relative rounded-lg border border-line bg-surface text-fg transition-[opacity,box-shadow] duration-300', VISUAL[v], selected && 'outline outline-2 outline-offset-2 outline-teal/80', className)}
      style={{ width, borderLeft: accent ? `3px solid ${accent}` : undefined }}
    >
      <Handles />
      {v === 'down' && <span className="absolute -top-2 right-2 rounded bg-crit px-1.5 py-0.5 text-[9px] font-bold text-white">UNAVAILABLE</span>}
      {children}
    </div>
  )
}

import { memo } from 'react'
import type { Node, NodeProps } from '@xyflow/react'
import { Minimize2, Maximize2 } from 'lucide-react'
import { Handles, useNodeVisual } from './shared'
import { useFabric } from '@/store/useFabric'
import { cx } from '@/components/common/ui'
import type { Layer } from '@/types'

export type LayerHeaderData = { layer: Layer; title: string; subtitle: string; color: string; hiddenCount: number; width: number }

export const LayerHeaderNode = memo(function LayerHeaderNode({ id, data }: NodeProps<Node<LayerHeaderData>>) {
  const collapsed = useFabric((s) => s.collapsedLayers.includes(data.layer))
  const toggle = useFabric((s) => s.toggleLayer)
  const v = useNodeVisual(id)
  return (
    <div
      className={cx('relative rounded-md border px-3 py-2 transition-opacity', collapsed ? 'border-line bg-surface' : 'border-transparent bg-transparent', (v === 'dim' || v === 'muted') && !collapsed && 'opacity-60')}
      style={{ width: data.width, borderTop: `2px solid rgb(var(--${data.color}))` }}
    >
      <Handles />
      <div className="flex items-center gap-2">
        <div className="min-w-0">
          <div className="truncate text-[13px] font-semibold tracking-tight">{data.title}</div>
          <div className="truncate text-[10.5px] text-muted">{collapsed ? `${data.hiddenCount} components collapsed` : data.subtitle}</div>
        </div>
        <button
          className="nodrag ml-auto rounded p-1 text-muted hover:bg-raised hover:text-fg"
          onClick={(e) => { e.stopPropagation(); toggle(data.layer) }}
          aria-label={collapsed ? 'Expand layer' : 'Collapse layer'}
          title={collapsed ? 'Expand layer' : 'Collapse layer'}
        >
          {collapsed ? <Maximize2 size={13} /> : <Minimize2 size={13} />}
        </button>
      </div>
    </div>
  )
})

export type CategoryLabelData = { label: string; color: string }
export const CategoryLabelNode = memo(function CategoryLabelNode({ data }: NodeProps<Node<CategoryLabelData>>) {
  return (
    <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-muted" style={{ width: 230 }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: data.color }} />
      {data.label}
    </div>
  )
})

export type PlaneData = { width: number; height: number; label: string }
/** Background band behind the control plane so it reads as spanning the architecture. */
export const PlaneNode = memo(function PlaneNode({ data }: NodeProps<Node<PlaneData>>) {
  return <div className="rounded-xl border border-dashed border-ai/30 bg-ai/[0.03]" style={{ width: data.width, height: data.height }} />
})

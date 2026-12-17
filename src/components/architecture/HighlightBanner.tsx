import { X } from 'lucide-react'
import { useFabric } from '@/store/useFabric'

export function HighlightBanner() {
  const highlight = useFabric((s) => s.highlight)
  const filterActive = useFabric((s) => !!s.filterPath)
  const setFilter = useFabric((s) => s.setFilter)
  const clear = useFabric((s) => s.clearHighlight)
  const simActive = useFabric((s) => s.sim.status === 'running' || s.sim.status === 'paused')
  if (simActive || (!highlight && !filterActive)) return null
  return (
    <div className="flex items-center gap-2 rounded-full border border-teal/40 bg-surface/95 py-1 pl-3 pr-1 text-xs shadow-lg">
      <span className="h-1.5 w-1.5 rounded-full bg-teal" />
      <span>{highlight ? highlight.label : 'Filtered view'}</span>
      <span className="text-muted">· {highlight ? highlight.nodes.size : ''} {highlight ? 'components' : ''}</span>
      <button className="rounded-full p-1 text-muted hover:bg-raised hover:text-fg" onClick={() => (highlight ? clear() : setFilter({ sourceId: 'all', category: 'all' }))} aria-label="Clear highlight">
        <X size={12} />
      </button>
    </div>
  )
}

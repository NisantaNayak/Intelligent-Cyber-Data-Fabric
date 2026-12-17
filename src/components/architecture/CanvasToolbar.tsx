import { useState } from 'react'
import { useReactFlow } from '@xyflow/react'
import { Download, Expand, Layers, Maximize, RotateCcw, ZoomIn, ZoomOut, Filter } from 'lucide-react'
import { useFabric } from '@/store/useFabric'
import { Toggle, cx } from '@/components/common/ui'
import { CATEGORIES } from '@/data/sources'
import { LAYER_META } from '@/data/architecture'
import type { Layer } from '@/types'

export function CanvasToolbar({ onExport, onFullscreen, compact }: { onExport: (f: 'png' | 'svg') => void; onFullscreen: () => void; compact?: boolean }) {
  const rf = useReactFlow()
  const flows = useFabric((s) => s.flows)
  const toggleFlow = useFabric((s) => s.toggleFlow)
  const showOptional = useFabric((s) => s.showOptional)
  const set = useFabric((s) => s.set)
  const filter = useFabric((s) => s.filter)
  const setFilter = useFabric((s) => s.setFilter)
  const sources = useFabric((s) => s.sources)
  const collapsed = useFabric((s) => s.collapsedLayers)
  const toggleLayer = useFabric((s) => s.toggleLayer)
  const resetView = useFabric((s) => s.resetView)
  const [menu, setMenu] = useState<null | 'layers' | 'export'>(null)

  const iconBtn = 'btn !px-2'
  return (
    <div className="relative z-10 flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line bg-surface px-3 py-1.5">
      <button className={iconBtn} onClick={() => rf.zoomIn({ duration: 200 })} title="Zoom in" aria-label="Zoom in"><ZoomIn size={14} /></button>
      <button className={iconBtn} onClick={() => rf.zoomOut({ duration: 200 })} title="Zoom out" aria-label="Zoom out"><ZoomOut size={14} /></button>
      <button className={iconBtn} onClick={() => rf.fitView({ padding: 0.06, duration: 300 })} title="Fit to screen" aria-label="Fit to screen"><Maximize size={14} /></button>
      <button className={iconBtn} onClick={onFullscreen} title="Full screen" aria-label="Full screen"><Expand size={14} /></button>
      <span className="mx-0.5 h-5 w-px bg-line" />
      <Toggle checked={flows.realtime} onChange={() => toggleFlow('realtime')} label="Real-time" color="rgb(var(--crit))" />
      <Toggle checked={flows.batch} onChange={() => toggleFlow('batch')} label="Batch" color="rgb(var(--store))" />
      <Toggle checked={flows.policy} onChange={() => toggleFlow('policy')} label="Policy" color="rgb(var(--ai))" />
      {!compact && <Toggle checked={showOptional} onChange={() => set({ showOptional: !showOptional })} label="Optional" color="rgb(var(--muted))" />}
      <span className="mx-0.5 h-5 w-px bg-line" />
      <Filter size={13} className="text-muted" />
      <select className="input !py-1" value={filter.sourceId} onChange={(e) => setFilter({ sourceId: e.target.value })} aria-label="Filter by application">
        <option value="all">All applications</option>
        {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <select className="input !py-1" value={filter.category} onChange={(e) => setFilter({ category: e.target.value })} aria-label="Filter by category">
        <option value="all">All categories</option>
        {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <span className="mx-0.5 h-5 w-px bg-line" />
      <div className="relative">
        <button className={cx('btn', menu === 'layers' && 'border-teal/60')} onClick={() => setMenu(menu === 'layers' ? null : 'layers')}><Layers size={13} />Layers</button>
        {menu === 'layers' && (
          <div className="absolute left-0 top-9 z-20 w-64 rounded-md border border-line bg-surface p-1.5 shadow-xl">
            {(Object.keys(LAYER_META) as Layer[]).map((l) => (
              <label key={l} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs hover:bg-raised">
                <input type="checkbox" checked={!collapsed.includes(l)} onChange={() => toggleLayer(l)} className="accent-[rgb(var(--teal))]" />
                {LAYER_META[l].title}
              </label>
            ))}
          </div>
        )}
      </div>
      <div className="relative">
        <button className={cx('btn', menu === 'export' && 'border-teal/60')} onClick={() => setMenu(menu === 'export' ? null : 'export')}><Download size={13} />Export</button>
        {menu === 'export' && (
          <div className="absolute left-0 top-9 z-20 w-32 rounded-md border border-line bg-surface p-1.5 shadow-xl">
            {(['png', 'svg'] as const).map((f) => (
              <button key={f} className="block w-full rounded px-2 py-1.5 text-left text-xs hover:bg-raised" onClick={() => { setMenu(null); onExport(f) }}>Export {f.toUpperCase()}</button>
            ))}
          </div>
        )}
      </div>
      <button className="btn" onClick={resetView} title="Reset visualization"><RotateCcw size={13} />Reset</button>
    </div>
  )
}

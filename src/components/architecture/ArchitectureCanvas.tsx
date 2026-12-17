import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  Background, BackgroundVariant, Panel, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow, getNodesBounds, getViewportForBounds,
  type Node, type NodeMouseHandler, type EdgeMouseHandler,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { toPng, toSvg } from 'html-to-image'
import { useFabric } from '@/store/useFabric'
import { nodeTypes } from '@/components/nodes'
import { FlowEdge } from '@/components/edges/FlowEdge'
import { buildGraph } from './buildGraph'
import { CanvasToolbar } from './CanvasToolbar'
import { Legend } from './Legend'
import { HighlightBanner } from './HighlightBanner'

const edgeTypes = { flow: FlowEdge }
const STRUCTURAL = new Set(['layerHeader', 'categoryLabel', 'plane'])

function CanvasInner({ compact = false }: { compact?: boolean }) {
  const collapsedLayers = useFabric((s) => s.collapsedLayers)
  const flows = useFabric((s) => s.flows)
  const showOptional = useFabric((s) => s.showOptional)
  const resetToken = useFabric((s) => s.resetToken)
  const animationSpeed = useFabric((s) => s.animationSpeed * s.sim.speed)
  const select = useFabric((s) => s.select)
  const selection = useFabric((s) => s.selection)
  const containerRef = useRef<HTMLDivElement>(null)
  const flowRef = useRef<HTMLDivElement>(null)
  const rf = useReactFlow()

  const built = useMemo(() => buildGraph({ collapsedLayers, flows, showOptional }), [collapsedLayers, flows, showOptional])
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(built.nodes)

  useEffect(() => setNodes(built.nodes), [built.nodes, setNodes])
  useEffect(() => {
    const t = setTimeout(() => rf.fitView({ padding: 0.04, duration: 400 }), 60)
    return () => clearTimeout(t)
  }, [resetToken, collapsedLayers, rf])

  // Refit when the canvas area changes size (fonts loading, presentation mode, sidebar).
  useEffect(() => {
    const el = flowRef.current
    if (!el) return
    let t: ReturnType<typeof setTimeout>
    const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => rf.fitView({ padding: 0.04 }), 120) })
    ro.observe(el)
    return () => { clearTimeout(t); ro.disconnect() }
  }, [rf])

  const edges = useMemo(
    () => built.edges.map((e) => ({ ...e, selected: selection?.type === 'edge' && selection.id === e.id })),
    [built.edges, selection],
  )
  const nodesWithSel = useMemo(
    () => nodes.map((n) => (n.selected === (selection?.type === 'node' && selection.id === n.id) ? n : { ...n, selected: selection?.type === 'node' && selection.id === n.id })),
    [nodes, selection],
  )

  const onNodeClick: NodeMouseHandler = useCallback((_, n) => { if (!STRUCTURAL.has(n.type ?? '')) select({ type: 'node', id: n.id }) }, [select])
  const onEdgeClick: EdgeMouseHandler = useCallback((_, e) => select({ type: 'edge', id: e.id }), [select])

  const exportImage = useCallback(async (format: 'png' | 'svg') => {
    const vp = containerRef.current?.querySelector<HTMLElement>('.react-flow__viewport')
    if (!vp) return
    const bounds = getNodesBounds(rf.getNodes())
    const width = Math.min(4096, Math.ceil(bounds.width + 160))
    const height = Math.min(4096, Math.ceil(bounds.height + 160))
    const view = getViewportForBounds(bounds, width, height, 0.1, 2, 0.04)
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().split(' ').join(',')
    const opts = { backgroundColor: `rgb(${bg})`, width, height, style: { width: `${width}px`, height: `${height}px`, transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` } }
    const url = format === 'png' ? await toPng(vp, opts) : await toSvg(vp, opts)
    const a = document.createElement('a')
    a.href = url
    a.download = `icdf-architecture.${format}`
    a.click()
  }, [rf])

  const fullscreen = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    if (document.fullscreenElement) document.exitFullscreen()
    else el.requestFullscreen?.()
  }, [])

  return (
    <div ref={containerRef} className="flex h-full w-full flex-col bg-bg" style={{ ['--flow-speed' as string]: `${1 / Math.max(0.1, animationSpeed)}s` }}>
      <CanvasToolbar onExport={exportImage} onFullscreen={fullscreen} compact={compact} />
      <div ref={flowRef} className="relative min-h-0 flex-1">
        <ReactFlow
          nodes={nodesWithSel}
          edges={edges}
          onNodesChange={onNodesChange}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodeClick={onNodeClick}
          onEdgeClick={onEdgeClick}
          onPaneClick={() => select(null)}
          fitView
          fitViewOptions={{ padding: 0.04 }}
          minZoom={0.12}
          maxZoom={2}
          nodesConnectable={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="rgb(var(--line))" />
          <Panel position="top-center"><HighlightBanner /></Panel>
        </ReactFlow>
      </div>
      <Legend />
    </div>
  )
}

export function ArchitectureCanvas(props: { compact?: boolean }) {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  )
}

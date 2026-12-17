import { Suspense, lazy, useEffect, type ComponentType } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AppLayout } from '@/layouts/AppLayout'
import { useFabric, pageFromHash, type PageId } from '@/store/useFabric'
import { useSimulationClock } from '@/simulation/engine'
import { api } from '@/services/api'
const OverviewPage = lazy(() => import('@/pages/OverviewPage').then((m) => ({ default: m.OverviewPage })))
const LiveFlowPage = lazy(() => import('@/pages/LiveFlowPage').then((m) => ({ default: m.LiveFlowPage })))
const RegistryPage = lazy(() => import('@/pages/RegistryPage').then((m) => ({ default: m.RegistryPage })))
const AgentsPage = lazy(() => import('@/pages/AgentsPage').then((m) => ({ default: m.AgentsPage })))
const RoutingPage = lazy(() => import('@/pages/RoutingPage').then((m) => ({ default: m.RoutingPage })))
const StoragePage = lazy(() => import('@/pages/StoragePage').then((m) => ({ default: m.StoragePage })))
const InfraPage = lazy(() => import('@/pages/InfraPage').then((m) => ({ default: m.InfraPage })))
const CostPage = lazy(() => import('@/pages/CostPage').then((m) => ({ default: m.CostPage })))
const IntegrationsPage = lazy(() => import('@/pages/IntegrationsPage').then((m) => ({ default: m.IntegrationsPage })))
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))

const PAGES: Record<PageId, ComponentType> = {
  overview: OverviewPage,
  flow: LiveFlowPage,
  registry: RegistryPage,
  agents: AgentsPage,
  routing: RoutingPage,
  storage: StoragePage,
  infra: InfraPage,
  cost: CostPage,
  integrations: IntegrationsPage,
  settings: SettingsPage,
}

export default function App() {
  const page = useFabric((s) => s.page)
  const theme = useFabric((s) => s.theme)
  const navigate = useFabric((s) => s.navigate)
  const hydrate = useFabric((s) => s.hydrate)
  const presentation = useFabric((s) => s.presentation)
  const set = useFabric((s) => s.set)
  useSimulationClock()

  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])

  // Hash-based navigation so pages are linkable and browser back works.
  useEffect(() => {
    const fromHash = () => {
      const id = pageFromHash()
      if (id) navigate(id)
    }
    window.addEventListener('hashchange', fromHash)
    return () => window.removeEventListener('hashchange', fromHash)
  }, [navigate])
  useEffect(() => { if (window.location.hash !== `#/${page}`) window.history.pushState(null, '', `#/${page}`) }, [page])

  // Leave presentation mode when the user exits browser full screen with Esc.
  useEffect(() => {
    const onFs = () => { if (!document.fullscreenElement && presentation) set({ presentation: false }) }
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [presentation, set])

  useEffect(() => {
    Promise.all([api.getSources(), api.getPolicies(), api.getRecommendations(), api.getAgents(), api.getIntegrations()])
      .then(([sources, policies, recommendations, agents, integrations]) => hydrate({ sources, policies, recommendations, agents, integrations }))
      .catch((err) => console.warn('ICDF: backend unavailable, using bundled mock data', err))
  }, [hydrate])

  const Page = PAGES[page]
  return (
    <AppLayout>
      <AnimatePresence mode="wait">
        <motion.div key={page} className="h-full" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          <Suspense fallback={<div className="p-6 text-xs text-muted">Loading…</div>}><Page /></Suspense>
        </motion.div>
      </AnimatePresence>
    </AppLayout>
  )
}

import type { ReactNode } from 'react'
import {
  Network, Activity, Table2, Bot, Route, HardDrive, Cloud, DollarSign, Plug, Settings, ChevronsLeft, ChevronsRight,
  Moon, Sun, Presentation, Pause, Play, Square,
} from 'lucide-react'
import { useFabric, scenarioById, type PageId } from '@/store/useFabric'
import { cx } from '@/components/common/ui'
import { API_MODE } from '@/services/api'

export const NAV: { id: PageId; label: string; icon: typeof Network }[] = [
  { id: 'overview', label: 'Architecture Overview', icon: Network },
  { id: 'flow', label: 'Live Data Flow', icon: Activity },
  { id: 'registry', label: 'Telemetry Registry', icon: Table2 },
  { id: 'agents', label: 'Agentic Intelligence', icon: Bot },
  { id: 'routing', label: 'Routing Policies', icon: Route },
  { id: 'storage', label: 'Storage & Retention', icon: HardDrive },
  { id: 'infra', label: 'AWS Infrastructure', icon: Cloud },
  { id: 'cost', label: 'Cost & FinOps', icon: DollarSign },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'settings', label: 'Settings', icon: Settings },
]

function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="7" fill="rgb(var(--raised))" stroke="rgb(var(--line))" />
        <circle cx="8" cy="16" r="3" fill="rgb(var(--teal))" />
        <circle cx="24" cy="8" r="3" fill="rgb(var(--ai))" />
        <circle cx="24" cy="24" r="3" fill="rgb(var(--store))" />
        <path d="M11 16h6l4-7M17 16l4 7" stroke="rgb(var(--teal))" strokeWidth="1.8" fill="none" />
      </svg>
      {!compact && (
        <div className="leading-tight">
          <div className="text-[13px] font-semibold tracking-tight">Intelligent Cyber Data Fabric</div>
          <div className="text-[10px] text-muted">ICDF · Architecture & simulation</div>
        </div>
      )}
    </div>
  )
}

function SimStatus() {
  const sim = useFabric((s) => s.sim)
  const start = useFabric((s) => s.simStart)
  const pause = useFabric((s) => s.simPause)
  const navigate = useFabric((s) => s.navigate)
  const sc = scenarioById(sim.scenarioId)
  const color = sim.status === 'running' ? 'bg-teal' : sim.status === 'paused' ? 'bg-amber' : sim.status === 'done' ? 'bg-store' : 'bg-muted'
  const label = sim.status === 'idle' ? 'Simulation idle' : sim.status === 'done' ? `Scenario ${sc.code} complete` : `Scenario ${sc.code} · ${sc.steps[sim.stepIndex].title}`
  return (
    <div className="flex items-center gap-1 rounded-full border border-line bg-raised py-0.5 pl-3 pr-1 text-xs">
      <span className={cx('h-1.5 w-1.5 rounded-full', color, sim.status === 'running' && 'pulse')} />
      <button className="max-w-[260px] truncate px-1.5 hover:text-teal" onClick={() => navigate('flow')} title="Open Live Data Flow">{label}</button>
      <button className="rounded-full p-1 text-muted hover:bg-surface hover:text-fg" onClick={sim.status === 'running' ? pause : start} aria-label={sim.status === 'running' ? 'Pause simulation' : 'Start simulation'}>
        {sim.status === 'running' ? <Pause size={12} /> : <Play size={12} />}
      </button>
    </div>
  )
}

export function AppLayout({ children }: { children: ReactNode }) {
  const page = useFabric((s) => s.page)
  const navigate = useFabric((s) => s.navigate)
  const collapsed = useFabric((s) => s.sidebarCollapsed)
  const presentation = useFabric((s) => s.presentation)
  const theme = useFabric((s) => s.theme)
  const env = useFabric((s) => s.environment)
  const set = useFabric((s) => s.set)

  const togglePresentation = () => {
    const next = !presentation
    set({ presentation: next, sidebarCollapsed: next ? true : collapsed })
    if (next) document.documentElement.requestFullscreen?.().catch(() => {})
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  }

  return (
    <div className="flex h-full overflow-hidden">
      {!presentation && (
        <aside className={cx('flex shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200', collapsed ? 'w-[60px]' : 'w-[236px]')}>
          <div className="flex h-14 items-center border-b border-line px-3.5"><Logo compact={collapsed} /></div>
          <nav className="flex-1 space-y-0.5 overflow-y-auto p-2" aria-label="Primary">
            {NAV.map((n) => (
              <button
                key={n.id}
                onClick={() => navigate(n.id)}
                title={collapsed ? n.label : undefined}
                aria-current={page === n.id ? 'page' : undefined}
                className={cx('flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors', page === n.id ? 'bg-teal/10 font-medium text-teal' : 'text-muted hover:bg-raised hover:text-fg')}
              >
                <n.icon size={16} className="shrink-0" />
                {!collapsed && <span className="truncate">{n.label}</span>}
              </button>
            ))}
          </nav>
          <button className="m-2 flex items-center justify-center gap-2 rounded-md p-2 text-xs text-muted hover:bg-raised hover:text-fg" onClick={() => set({ sidebarCollapsed: !collapsed })} aria-label="Toggle sidebar">
            {collapsed ? <ChevronsRight size={15} /> : <><ChevronsLeft size={15} /> Collapse</>}
          </button>
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-4">
          {presentation ? <Logo /> : <div className="text-sm font-semibold">{NAV.find((n) => n.id === page)?.label}</div>}
          <div className="ml-auto flex items-center gap-2">
            <SimStatus />
            <select className="input" value={env} onChange={(e) => set({ environment: e.target.value as typeof env })} aria-label="Environment">
              <option>Production</option><option>Staging</option><option>Development</option>
            </select>
            <span className="hidden rounded border border-line px-1.5 py-1 font-mono text-[10px] uppercase text-muted lg:inline" title="Data source mode">{API_MODE} data</span>
            <button className="btn !px-2" onClick={() => set({ theme: theme === 'dark' ? 'light' : 'dark' })} aria-label="Toggle theme" title="Toggle theme">
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <button className={cx('btn', presentation && 'btn-primary')} onClick={togglePresentation} title="Presentation mode">
              {presentation ? <Square size={13} /> : <Presentation size={14} />}
              <span className="hidden md:inline">{presentation ? 'Exit' : 'Present'}</span>
            </button>
          </div>
        </header>
        {presentation && (
          <div className="flex gap-1 overflow-x-auto border-b border-line bg-surface px-3 py-1.5">
            {NAV.slice(0, 9).map((n) => (
              <button key={n.id} onClick={() => navigate(n.id)} className={cx('whitespace-nowrap rounded px-2.5 py-1 text-xs', page === n.id ? 'bg-teal/10 text-teal' : 'text-muted hover:text-fg')}>{n.label}</button>
            ))}
          </div>
        )}
        <main className="min-h-0 flex-1 overflow-hidden">{children}</main>
      </div>
    </div>
  )
}

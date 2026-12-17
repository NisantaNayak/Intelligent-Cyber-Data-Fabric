import { useFabric } from '@/store/useFabric'
import { API_MODE } from '@/services/api'
import { PageHeader, Section, Segmented, Slider, KV, Disclaimer } from '@/components/common/ui'
import { TOTAL_RAW_GB, SIEM_PCT, AVG_COMPRESSION, fmtGB } from '@/data/derived'
import { SOURCES } from '@/data/sources'
import { ARCH_NODES, ARCH_EDGES } from '@/data/architecture'

export function SettingsPage() {
  const theme = useFabric((s) => s.theme)
  const env = useFabric((s) => s.environment)
  const speed = useFabric((s) => s.animationSpeed)
  const showOptional = useFabric((s) => s.showOptional)
  const set = useFabric((s) => s.set)
  const resetView = useFabric((s) => s.resetView)

  return (
    <div className="h-full overflow-y-auto p-6">
      <PageHeader title="Settings" subtitle="Presentation preferences, data source mode and model assumptions." />
      <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
        <Section title="Appearance">
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between"><span className="text-muted">Theme</span><Segmented value={theme} onChange={(v) => set({ theme: v })} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} /></div>
            <div className="flex items-center justify-between"><span className="text-muted">Environment label</span><Segmented value={env} onChange={(v) => set({ environment: v })} options={[{ value: 'Production', label: 'Prod' }, { value: 'Staging', label: 'Staging' }, { value: 'Development', label: 'Dev' }]} /></div>
            <Slider label="Ambient flow animation speed" value={speed} min={0.25} max={3} step={0.25} onChange={(v) => set({ animationSpeed: v })} format={(v) => `${v}×`} />
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-[rgb(var(--teal))]" checked={showOptional} onChange={() => set({ showOptional: !showOptional })} />Show optional components (Kinesis, Security Lake)</label>
            <button className="btn" onClick={resetView}>Reset architecture view</button>
          </div>
        </Section>
        <Section title="Data source">
          <KV k="Mode" v={API_MODE === 'mock' ? 'Mock (bundled simulated data)' : 'HTTP backend'} />
          <KV k="Configure via" v={<code className="font-mono">VITE_API_BASE_URL, VITE_USE_MOCK</code>} />
          <KV k="Service contract" v={<code className="font-mono">src/services/api.ts</code>} />
          <div className="mt-3"><Disclaimer>All telemetry, organizations, owners and figures are fictional. No credentials or real security telemetry are included.</Disclaimer></div>
        </Section>
        <Section title="Model baseline (derived from the central dataset)">
          <KV k="Sources" v={SOURCES.length} />
          <KV k="Total raw volume" v={`${fmtGB(TOTAL_RAW_GB)}/day`} />
          <KV k="Weighted SIEM share" v={`${SIEM_PCT.toFixed(1)}%`} />
          <KV k="Weighted compression" v={`${AVG_COMPRESSION.toFixed(1)}:1`} />
          <KV k="Architecture nodes / edges" v={`${ARCH_NODES.length} / ${ARCH_EDGES.length}`} />
        </Section>
        <Section title="Governance principles">
          <ul className="list-disc space-y-1.5 pl-4 text-xs text-muted">
            <li>Cribl routes and buffers data. It is not a system of record.</li>
            <li>Detection-critical telemetry can go to both the SIEM and the lake. These destinations are not mutually exclusive.</li>
            <li>AI agents only recommend. Deployment requires simulation, validation and human approval.</li>
            <li>Retention periods are examples. Confirm them with compliance owners.</li>
            <li>Every cost figure is illustrative.</li>
          </ul>
        </Section>
      </div>
    </div>
  )
}

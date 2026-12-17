import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Loader2, Network, PlugZap } from 'lucide-react'
import { useFabric } from '@/store/useFabric'
import { api, API_MODE } from '@/services/api'
import { NodeIcon } from '@/utils/icons'
import { nodeById } from '@/data/architecture'
import { Badge, PageHeader, Segmented, StatusDot, cx } from '@/components/common/ui'
import type { Integration } from '@/types'

const DIR_ICON = { inbound: ArrowDownLeft, outbound: ArrowUpRight, bidirectional: ArrowLeftRight }
const PATH_TONE = { hot: 'crit', warm: 'warm', cold: 'store', policy: 'ai', source: 'teal', replay: 'amber', lineage: 'muted', observe: 'ai', 'n/a': 'muted' } as const

export function IntegrationsPage() {
  const integrations = useFabric((s) => s.integrations)
  const select = useFabric((s) => s.select)
  const navigate = useFabric((s) => s.navigate)
  const highlightDependencies = useFabric((s) => s.highlightDependencies)
  const [type, setType] = useState<'all' | Integration['type']>('all')
  const [tests, setTests] = useState<Record<string, { loading?: boolean; ok?: boolean; msg?: string }>>({})

  const test = async (id: string) => {
    setTests((t) => ({ ...t, [id]: { loading: true } }))
    const r = await api.testIntegration(id)
    setTests((t) => ({ ...t, [id]: { ok: r.ok, msg: `${r.message} · ${r.latencyMs} ms` } }))
  }
  const show = (i: Integration) => {
    if (!i.nodeId) return
    select({ type: 'node', id: i.nodeId })
    highlightDependencies(i.nodeId)
    navigate('overview')
  }
  const shown = integrations.filter((i) => type === 'all' || i.type === type)

  return (
    <div className="h-full overflow-y-auto p-6">
      <PageHeader
        title="Integrations"
        subtitle={`Connectors to sources, destinations, automation and AWS services. Running in ${API_MODE} mode: connection tests are simulated, and each integration lists the backend adapter to implement for live connectivity.`}
        actions={<Segmented value={type} onChange={setType} options={[{ value: 'all', label: 'All' }, { value: 'Source', label: 'Sources' }, { value: 'Destination', label: 'Destinations' }, { value: 'Automation', label: 'Automation' }, { value: 'Analytics', label: 'Analytics' }, { value: 'Platform', label: 'Platform' }]} />}
      />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {shown.map((i) => {
          const Dir = DIR_ICON[i.direction]
          const t = tests[i.id]
          return (
            <div key={i.id} className="card flex flex-col p-3.5">
              <div className="flex items-center gap-2">
                <NodeIcon iconKey={i.nodeId ? nodeById(i.nodeId)?.iconKey ?? 'box' : 'box'} size={16} />
                <span className="truncate text-[13px] font-semibold">{i.name}</span>
                <span className="ml-auto"><StatusDot status={i.status} label /></span>
              </div>
              <p className="mt-1.5 line-clamp-2 min-h-[32px] text-[11.5px] text-muted">{i.description}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1">
                <Badge><Dir size={10} />{i.direction}</Badge>
                <Badge>{i.type}</Badge>
                <Badge>{i.protocol}</Badge>
                {i.path !== 'n/a' && <Badge tone={PATH_TONE[i.path]}>{i.path}</Badge>}
              </div>
              <div className="mt-2 truncate font-mono text-[10.5px] text-muted" title={i.backendAdapter}>src/services/{i.backendAdapter}</div>
              <div className="mt-auto flex items-center gap-1.5 pt-3">
                <button className="btn" onClick={() => test(i.id)} disabled={t?.loading}>{t?.loading ? <Loader2 size={12} className="animate-spin" /> : <PlugZap size={12} />}Test</button>
                {i.nodeId && <button className="btn" onClick={() => show(i)}><Network size={12} />Show</button>}
                {t && !t.loading && <span className={cx('truncate text-[10.5px]', t.ok ? 'text-store' : 'text-crit')}>{t.msg}</span>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

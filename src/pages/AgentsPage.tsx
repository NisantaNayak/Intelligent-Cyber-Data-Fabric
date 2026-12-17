import { useState } from 'react'
import { motion } from 'framer-motion'
import { Bot, Check, ShieldCheck, Sparkles, X, AlertTriangle, FlaskConical, UserCheck, Rocket } from 'lucide-react'
import { useFabric } from '@/store/useFabric'
import { APPROVAL_FLOW } from '@/data/agents'
import { sourceById } from '@/data/sources'
import { fmtUSD } from '@/data/derived'
import { Badge, PageHeader, Section, Segmented, cx, Disclaimer } from '@/components/common/ui'
import type { AgentRecommendation } from '@/types'

const STATUS = { idle: ['Idle', 'muted'], running: ['Running', 'teal'], 'waiting-approval': ['Awaiting approval', 'amber'], attention: ['Needs attention', 'crit'] } as const
const KIND_LABEL: Record<AgentRecommendation['kind'], string> = { usage: 'Low detection usage', ocsf: 'OCSF mapping', duplicates: 'Duplicates', schema: 'Schema change', retention: 'Retention', siem: 'SIEM ingestion' }
const NEXT_ACTION: Record<string, { label: string; icon: typeof Check }> = {
  recommended: { label: 'Run simulation', icon: FlaskConical },
  simulated: { label: 'Validate (detection eng.)', icon: ShieldCheck },
  validated: { label: 'Approve (human)', icon: UserCheck },
  approved: { label: 'Deploy via Cribl', icon: Rocket },
}
const STEP_LABEL = ['Recommendation', 'Simulation', 'Validation', 'Human approval', 'Deployment']

function Stepper({ step }: { step: AgentRecommendation['step'] }) {
  const idx = step === 'rejected' ? -1 : APPROVAL_FLOW.indexOf(step as (typeof APPROVAL_FLOW)[number])
  return (
    <div className="flex items-center gap-1">
      {STEP_LABEL.map((l, i) => (
        <div key={l} className="flex flex-1 items-center gap-1">
          <div className={cx('flex-1 rounded border px-1 py-1 text-center text-[10px] font-medium', i <= idx ? (i === 3 ? 'border-amber/60 bg-amber/10 text-amber' : 'border-ai/60 bg-ai/15 text-ai') : 'border-line text-muted', step === 'rejected' && 'opacity-40')}>
            {i <= idx && <Check size={9} className="mr-0.5 inline" />}{l}
          </div>
          {i < 4 && <span className="text-[10px] text-muted">→</span>}
        </div>
      ))}
    </div>
  )
}

function RecommendationDetail({ rec }: { rec: AgentRecommendation }) {
  const advance = useFabric((s) => s.advanceRecommendation)
  const reject = useFabric((s) => s.rejectRecommendation)
  const agents = useFabric((s) => s.agents)
  const agent = agents.find((a) => a.id === rec.agentId)
  const next = NEXT_ACTION[rec.step]
  return (
    <motion.div key={rec.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cx('rounded-lg border p-4', rec.validated ? 'border-store/50 bg-store/[0.03]' : 'border-dashed border-ai/50 bg-ai/[0.03]')}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] text-muted">{rec.id}</span>
        {rec.validated ? <Badge tone="store"><ShieldCheck size={10} />Validated policy</Badge> : <Badge tone="ai"><Sparkles size={10} />AI recommendation · not yet validated</Badge>}
        {rec.step === 'deployed' && <Badge tone="teal">Deployed</Badge>}
        {rec.step === 'rejected' && <Badge tone="crit">Rejected</Badge>}
        <span className="ml-auto text-[11px] text-muted">{agent?.name} · confidence {(rec.confidence * 100).toFixed(0)}%</span>
      </div>
      <h3 className="mt-2 text-base font-semibold">{rec.title}</h3>
      <div className="mt-0.5 text-xs text-muted">Source: {sourceById(rec.sourceId)?.name} · {KIND_LABEL[rec.kind]}</div>

      <div className="mt-4"><Stepper step={rec.step} /></div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <div className="label mb-1.5">Supporting evidence</div>
          <ul className="list-disc space-y-1 pl-4 text-xs">{rec.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
        <div>
          <div className="label mb-1.5">Proposed change</div>
          <p className="text-xs leading-relaxed">{rec.proposedChange}</p>
        </div>
        <div>
          <div className="label mb-1.5">Limitations</div>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted">{rec.limitations.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
        <div className="space-y-3">
          <div>
            <div className="label mb-1">Estimated annual savings</div>
            <div className="text-lg font-semibold tabular-nums">{rec.estimatedSavingsUSD > 0 ? fmtUSD(rec.estimatedSavingsUSD) : '—'} <span className="text-[11px] font-normal text-muted">illustrative, not guaranteed</span></div>
          </div>
          <div>
            <div className="label mb-1">Detection dependencies</div>
            <div className="flex items-start gap-1.5 text-xs"><AlertTriangle size={13} className="mt-px shrink-0 text-amber" />{rec.detectionDependencies}</div>
          </div>
        </div>
      </div>

      {next && (
        <div className="mt-4 flex items-center gap-2 border-t border-line pt-3">
          <button className="btn btn-primary" onClick={() => advance(rec.id)}><next.icon size={13} />{next.label}</button>
          <button className="btn" onClick={() => reject(rec.id)}><X size={13} />Reject</button>
          <span className="ml-auto text-[11px] text-muted">{rec.step === 'validated' ? 'A human approver must record this decision.' : 'All actions are simulated.'}</span>
        </div>
      )}
    </motion.div>
  )
}

export function AgentsPage() {
  const agents = useFabric((s) => s.agents)
  const recs = useFabric((s) => s.recommendations)
  const [agentId, setAgentId] = useState<string | null>(null)
  const [view, setView] = useState<'all' | 'ai' | 'validated'>('all')
  const [recId, setRecId] = useState(recs[0]?.id)
  const agent = agents.find((a) => a.id === agentId)
  const visible = recs.filter((r) => (view === 'all' || (view === 'validated') === r.validated) && (!agentId || r.agentId === agentId))
  const rec = recs.find((r) => r.id === recId) ?? visible[0]

  return (
    <div className="h-full overflow-y-auto p-6">
      <PageHeader
        title="Agentic Intelligence"
        subtitle="Agents analyze representative samples, schemas, profiling statistics, detection dependencies and real usage metrics. They recommend changes; people approve them; Cribl deploys them."
      />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {agents.map((a) => {
          const [label, tone] = STATUS[a.status]
          const own = recs.filter((r) => r.agentId === a.id)
          const pending = own.filter((r) => !['deployed', 'rejected'].includes(r.step)).length
          return (
            <button
              key={a.id}
              onClick={() => setAgentId(agentId === a.id ? null : a.id)}
              className={cx('card p-3.5 text-left transition-colors hover:border-ai/50', agentId === a.id && 'border-ai/70 bg-ai/[0.04]')}
            >
              <div className="flex items-center gap-2">
                <Bot size={16} className="text-ai" />
                <span className="text-[13px] font-semibold">{a.name}</span>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[11.5px] text-muted">{a.responsibility}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <Badge tone={tone}>{label}</Badge>
                <span className="text-[11px] text-muted">{a.findings} findings · {own.length} {own.length === 1 ? 'recommendation' : 'recommendations'}</span>
              </div>
              <div className="mt-2 flex justify-between text-[11px]"><span className="text-muted">Last run</span><span>{a.lastExecution}</span></div>
              <div className="flex justify-between text-[11px]"><span className="text-muted">Impact</span><span>{a.estimatedImpact}</span></div>
              <div className="flex justify-between text-[11px]"><span className="text-muted">Approval</span><span>{pending ? `${pending} pending` : 'None pending'}</span></div>
            </button>
          )
        })}
      </div>

      {agent && (
        <Section title={agent.name} className="mt-3" right={<button className="text-xs text-muted hover:text-fg" onClick={() => setAgentId(null)}>Clear</button>}>
          <div className="grid gap-4 text-xs md:grid-cols-3">
            <div><div className="label mb-1">Input data</div><ul className="list-disc space-y-0.5 pl-4">{agent.inputs.map((i) => <li key={i}>{i}</li>)}</ul></div>
            <div><div className="label mb-1">AWS resources</div><div className="flex flex-wrap gap-1">{agent.awsResources.map((r) => <Badge key={r} tone="amber">{r}</Badge>)}</div></div>
            <div><div className="label mb-1">Guardrails</div><p className="text-muted">Read-only access via Lake Formation. No write access to production Cribl config. It cannot drop detection-critical telemetry.</p></div>
          </div>
        </Section>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Recommendation center</h2>
        <Segmented value={view} onChange={setView} options={[{ value: 'all', label: 'All' }, { value: 'ai', label: 'AI recommendations' }, { value: 'validated', label: 'Validated policies' }]} />
      </div>
      <div className="mt-3 grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className="space-y-1.5">
          {visible.map((r) => (
            <button key={r.id} onClick={() => setRecId(r.id)} className={cx('w-full rounded-lg border p-3 text-left transition-colors', rec?.id === r.id ? 'border-teal/60 bg-teal/5' : 'border-line bg-surface hover:border-line/80', !r.validated && 'border-dashed')}>
              <div className="flex items-center gap-1.5">
                {r.validated ? <ShieldCheck size={12} className="text-store" /> : <Sparkles size={12} className="text-ai" />}
                <span className="font-mono text-[10px] text-muted">{r.id}</span>
                <Badge className="ml-auto" tone={r.step === 'rejected' ? 'crit' : r.step === 'deployed' ? 'teal' : r.step === 'approved' ? 'store' : 'muted'}>{r.step}</Badge>
              </div>
              <div className="mt-1 text-[12.5px] font-medium leading-snug">{r.title}</div>
              <div className="mt-1 text-[11px] text-muted">{sourceById(r.sourceId)?.name} · {r.estimatedSavingsUSD ? `${fmtUSD(r.estimatedSavingsUSD)}/yr est.` : 'Quality / fidelity'}</div>
            </button>
          ))}
          {!visible.length && <div className="text-xs text-muted">No recommendations match this view.</div>}
        </div>
        <div className="space-y-3">
          {rec && <RecommendationDetail rec={rec} />}
          <Disclaimer>Recommendations are AI-generated from simulated evidence. Savings are illustrative. Detection-critical telemetry is never removed without detection-engineering validation and human approval.</Disclaimer>
        </div>
      </div>
    </div>
  )
}

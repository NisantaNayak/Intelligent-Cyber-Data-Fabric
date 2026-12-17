import { useState } from 'react'
import { KeyRound, Lock, Server, HardDrive, Eye, Plug, Shield, Users, Brain, Search, Workflow, Zap, Archive, FlaskConical, Network, type LucideIcon } from 'lucide-react'
import { ArchitectureCanvas } from '@/components/architecture/ArchitectureCanvas'
import { Badge, PageHeader, Segmented, cx } from '@/components/common/ui'

interface Item { id: string; label: string; icon: LucideIcon; tone: string; detail: string }
const it = (id: string, label: string, icon: LucideIcon, tone: string, detail: string): Item => ({ id, label, icon, tone, detail })

const SHARED = {
  kms: it('kms', 'AWS KMS (CMKs per zone)', KeyRound, 'text-amber', 'Customer-managed keys per data zone with key policies restricting use to approved roles. Automatic rotation is enabled.'),
  secrets: it('secrets', 'Secrets Manager', Lock, 'text-amber', 'Source API tokens, HEC tokens and Cribl credentials, with rotation where supported. Nothing is stored in config repositories.'),
  cw: it('cw', 'CloudWatch', Eye, 'text-warm', 'Metrics, logs and alarms for Cribl workers, Lambda, Glue and queue depth. These feed the Pipeline Monitoring Agent.'),
  iam: it('iam', 'IAM roles', Users, 'text-crit', 'A dedicated role per workload (cribl-worker, glue-etl, lambda-normalizer, agent-readonly), with permission boundaries and SCPs.'),
}

const ACCOUNTS: { id: string; name: string; purpose: string; color: string; items: Item[]; vpc?: boolean }[] = [
  {
    id: 'security', name: 'Security tooling account', purpose: 'Delegated admin for native AWS security services', color: '#f87171',
    items: [
      it('gd', 'GuardDuty / Security Hub (delegated admin)', Shield, 'text-crit', 'Organization-wide findings, exported to S3 and collected by Cribl.'),
      it('trail', 'CloudTrail organization trail', Eye, 'text-crit', 'Management and data events delivered to a central bucket.'),
      it('sl', 'Amazon Security Lake (optional)', HardDrive, 'text-store', 'Native OCSF ingestion for AWS sources. Subscriber access is granted to the platform account.'),
      SHARED.iam,
    ],
  },
  {
    id: 'platform', name: 'Cyber data platform account', purpose: 'Cribl workers, data zones and processing', color: '#2dd4bf', vpc: true,
    items: [
      it('s3', 'S3 buckets: raw · normalized · curated · quarantine', HardDrive, 'text-store', 'Bucket per zone with SSE-KMS, Block Public Access, TLS-only policies, access logging, and optional Object Lock on raw.'),
      it('glue', 'Glue ETL + Data Catalog', Workflow, 'text-amber', 'Normalization, profiling and Iceberg compaction jobs.'),
      it('lambda', 'Lambda + SQS', Zap, 'text-amber', 'Warm-path processors triggered by S3 notifications.'),
      it('sfn', 'Step Functions + EventBridge', Workflow, 'text-amber', 'Restore, replay and onboarding orchestration.'),
      SHARED.kms, SHARED.secrets, SHARED.cw, SHARED.iam,
    ],
  },
  {
    id: 'analytics', name: 'Analytics account', purpose: 'Governed consumption and the agentic control plane', color: '#60a5fa',
    items: [
      it('lf', 'Lake Formation (cross-account grants)', Lock, 'text-crit', 'Tag-based access control. Column- and row-level filters for analysts, agents and Snowflake.'),
      it('athena', 'Athena workgroups', Search, 'text-warm', 'Separate workgroups with scan limits for hunting, assistants and agents.'),
      it('bedrock', 'Bedrock agents + metadata registry', Brain, 'text-ai', 'Agents run with read-only, Lake Formation-scoped roles. Recommendations are stored in DynamoDB.'),
      it('snow', 'Snowflake via PrivateLink', Plug, 'text-warm', 'Reads external Iceberg tables through the catalog integration.'),
      SHARED.cw, SHARED.iam,
    ],
  },
  {
    id: 'archive', name: 'Archive account', purpose: 'Isolated long-term retention', color: '#a78bfa',
    items: [
      it('glacier', 'Glacier Flexible / Deep Archive buckets', Archive, 'text-ai', 'Replicated from the platform account. Object Lock in compliance mode where required.'),
      it('scp', 'SCP: deny delete / deny KMS disable', Shield, 'text-crit', 'Prevents tampering even by administrators of other accounts.'),
      SHARED.kms,
    ],
  },
  {
    id: 'dev', name: 'Development & testing', purpose: 'Pipeline and policy validation with synthetic data', color: '#fbbf24',
    items: [
      it('devcribl', 'Cribl dev worker group', Server, 'text-amber', 'Validates pipelines and routing changes before promotion through Git.'),
      it('synthetic', 'Synthetic telemetry generators', FlaskConical, 'text-amber', 'No production data. Used for agent simulation steps.'),
      SHARED.iam,
    ],
  },
]

const AZS = ['us-east-1a', 'us-east-1b', 'us-east-1c']
const workerItem = (i: number, az: string) =>
  it(`w${i}`, `Workers ×${i === 2 ? 3 : 4}`, Server, 'text-amber', `Worker group "security-prod" nodes in ${az}. They scale on CPU and queue depth. Persistent queues use encrypted EBS (KMS).`)
const LEADER = it('leader', 'Leader (HA)', Server, 'text-amber', 'Config management and Git-backed approvals. A standby leader runs in AZ-b. Workers pull approved config only.')
const ENDPOINTS = ['S3 (gateway)', 'SQS', 'Glue', 'Athena', 'KMS', 'Secrets Manager', 'STS', 'CloudWatch Logs']

function Chip({ item, selected, onClick }: { item: Item; selected: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cx('flex w-full items-center gap-2 rounded-md border bg-surface px-2.5 py-1.5 text-left text-[11.5px] transition-colors', selected ? 'border-teal/70' : 'border-line hover:border-line/80 hover:bg-raised')}>
      <item.icon size={13} className={item.tone} />
      <span className="truncate">{item.label}</span>
    </button>
  )
}

function DeploymentView() {
  const [sel, setSel] = useState<Item | null>(null)
  return (
    <div className="flex h-full">
      <div className="min-w-0 flex-1 overflow-y-auto p-6 pt-0">
        <div className="rounded-xl border border-dashed border-line p-4">
          <div className="mb-3 flex items-center gap-2 text-xs text-muted"><Network size={13} />AWS Organization · SCP guardrails · CloudTrail org trail</div>
          <div className="grid gap-4 xl:grid-cols-[1fr_1.6fr_1fr]">
            {[ACCOUNTS[0], ACCOUNTS[1], ACCOUNTS[2]].map((a) => (
              <div key={a.id} className="rounded-lg border-2 p-3" style={{ borderColor: `${a.color}55` }}>
                <div className="text-[13px] font-semibold" style={{ color: a.color }}>{a.name}</div>
                <div className="mb-3 text-[11px] text-muted">{a.purpose}</div>
                {a.vpc && (
                  <div className="mb-3 rounded-lg border border-warm/40 bg-warm/[0.03] p-2.5">
                    <div className="mb-2 flex items-center justify-between text-[11px]"><span className="font-medium text-warm">VPC 10.40.0.0/16 · private subnets only</span><Badge tone="warm">No internet ingress</Badge></div>
                    <div className="grid grid-cols-3 gap-2">
                      {AZS.map((az, i) => (
                        <div key={az} className="rounded-md border border-dashed border-line p-2">
                          <div className="mb-1.5 font-mono text-[10px] text-muted">{az}</div>
                          <Chip item={workerItem(i, az)} selected={sel?.id === `w${i}`} onClick={() => setSel(workerItem(i, az))} />
                          {i === 0 && <div className="mt-1.5"><Chip item={LEADER} selected={sel?.id === 'leader'} onClick={() => setSel(LEADER)} /></div>}
                        </div>
                      ))}
                    </div>
                    <div className="mt-2">
                      <div className="mb-1 text-[10.5px] text-muted">Private endpoints (PrivateLink)</div>
                      <div className="flex flex-wrap gap-1">{ENDPOINTS.map((e) => <Badge key={e} tone="warm">{e}</Badge>)}</div>
                    </div>
                  </div>
                )}
                <div className="space-y-1.5">{a.items.map((i) => <Chip key={i.id + a.id} item={i} selected={sel?.id === i.id} onClick={() => setSel(i)} />)}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {[ACCOUNTS[3], ACCOUNTS[4]].map((a) => (
              <div key={a.id} className="rounded-lg border-2 p-3" style={{ borderColor: `${a.color}55` }}>
                <div className="text-[13px] font-semibold" style={{ color: a.color }}>{a.name}</div>
                <div className="mb-3 text-[11px] text-muted">{a.purpose}</div>
                <div className="grid gap-1.5 sm:grid-cols-2">{a.items.map((i) => <Chip key={i.id + a.id} item={i} selected={sel?.id === i.id} onClick={() => setSel(i)} />)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <aside className="w-[300px] shrink-0 border-l border-line bg-surface p-4">
        {sel ? (
          <>
            <div className="flex items-center gap-2"><sel.icon size={16} className={sel.tone} /><span className="text-sm font-semibold">{sel.label}</span></div>
            <p className="mt-2 text-xs leading-relaxed">{sel.detail}</p>
          </>
        ) : (
          <div className="text-xs text-muted">Select an infrastructure component to see its configuration and security controls.</div>
        )}
        <div className="mt-6 space-y-2 border-t border-line pt-4 text-[11px] text-muted">
          <div className="label">Cross-cutting controls</div>
          <p>Encryption at rest (KMS) and in transit (TLS 1.2+) everywhere.</p>
          <p>Cross-account access goes through Lake Formation grants and role assumption. There are no IAM users.</p>
          <p>All infrastructure is defined as code. Cribl config is Git-backed and approval-gated.</p>
        </div>
      </aside>
    </div>
  )
}

export function InfraPage() {
  const [view, setView] = useState<'deploy' | 'logical'>('deploy')
  return (
    <div className="flex h-full flex-col">
      <div className="p-6 pb-4">
        <PageHeader
          title="AWS Infrastructure"
          subtitle="Logical account boundaries, network isolation and security controls for the platform."
          actions={<Segmented size="md" value={view} onChange={setView} options={[{ value: 'deploy', label: 'Infrastructure deployment' }, { value: 'logical', label: 'Logical architecture' }]} />}
        />
      </div>
      <div className="min-h-0 flex-1">{view === 'deploy' ? <DeploymentView /> : <ArchitectureCanvas compact />}</div>
    </div>
  )
}

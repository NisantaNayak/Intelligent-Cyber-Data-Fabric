import type { PolicyState, RoutingPolicy } from '@/types'
import { SOURCES } from './sources'

const STATE_BY_SOURCE: Record<string, PolicyState> = { apps: 'draft', azure: 'review', sccm: 'approved', forescout: 'review' }

const FILTERS: Record<string, [string, string, string]> = {
  crowdstrike: ['DetectionSummaryEvent, ProcessRollup2', "event_simpleName in ('DetectionSummaryEvent') OR severity >= 'medium'", 'Endpoint detection rules (42)'],
  paloalto: ['TRAFFIC, THREAT, URL', "type = 'THREAT' OR (type = 'TRAFFIC' AND action = 'deny' AND zone = 'untrust')", 'Network IDS & C2 rules (18)'],
  okta: ['system.log', "eventType like 'user.authentication.%' OR outcome.result = 'FAILURE'", 'Identity rules (27)'],
  ad: ['Security 4624/4625/4672/4720', 'EventCode in (4625, 4672, 4720, 4728) OR (4624 AND LogonType = 10)', 'Privileged access rules (15)'],
  qualys: ['HostDetection', "severity >= 4 AND status = 'Active'", 'Vuln-exploit correlation (3)'],
  'servicenow-src': ['incident, change_request, cmdb_ci', "table = 'incident' AND category = 'security'", 'Case linkage (2)'],
  aws: ['CloudTrail, GuardDuty', "source in ('guardduty', 'vpcflow') OR eventName in (ConsoleLogin, CreateAccessKey, PutBucketPolicy)", 'Cloud control-plane rules (21)'],
  azure: ['Activity, SignInLogs', "category = 'SignInLogs' AND riskLevel != 'none'", 'Cloud identity rules (11)'],
  infoblox: ['DNS query, DHCP', "rpz_hit = true OR qtype = 'TXT' AND length(qname) > 60", 'DNS tunneling rule (2)'],
  forescout: ['Device classification', "compliance = 'non-compliant'", 'Rogue device rule (1)'],
  sccm: ['Inventory, patch state', 'none (context only)', 'None'],
  jamf: ['Computer inventory', "filevault_status != 'enabled'", 'Compliance rule (1)'],
  cmdb: ['cmdb_ci, rel_ci', 'none (context only)', 'None'],
  apps: ['app.audit', "action in ('admin.grant','export') — proposed", 'Pending use case discovery'],
}

export const POLICIES: RoutingPolicy[] = SOURCES.map((s, i) => {
  const [eventType, filter, dep] = FILTERS[s.id]
  const siemDest = s.destinations.filter((d) => d === 'c-splunk' || d === 'c-csngsiem')
  return {
    id: `RP-${String(101 + i).padStart(4, '0')}`,
    sourceId: s.id,
    eventType,
    filter,
    destinations: siemDest.length ? [...siemDest, 'z-bronze'] : ['z-bronze', ...s.destinations.filter((d) => d !== 'z-bronze')],
    retainRaw: true,
    transformation: s.ocsf === 'Mapped' ? 'Parse → dedupe → enrich → OCSF' : s.ocsf === 'Partial' ? 'Parse → enrich → partial OCSF' : 'Parse only (OCSF pending)',
    latency: s.latency,
    state: STATE_BY_SOURCE[s.id] ?? 'deployed',
    version: s.policyVersion,
    detectionDependency: dep,
    siemFraction: s.siemFraction,
  }
})

const RANK: Record<PolicyState, number> = { deployed: 4, approved: 3, review: 2, draft: 1, rejected: 0 }

/**
 * The one policy that counts for each source: the furthest along its lifecycle.
 * Pass `preferId` to evaluate a specific policy in place of its source's current one.
 */
export function effectivePolicies(policies: RoutingPolicy[], preferId?: string): RoutingPolicy[] {
  const bySource = new Map<string, RoutingPolicy>()
  for (const p of policies) {
    if (p.state === 'rejected' && p.id !== preferId) continue
    const cur = bySource.get(p.sourceId)
    if (!cur || p.id === preferId || (cur.id !== preferId && RANK[p.state] > RANK[cur.state])) bySource.set(p.sourceId, p)
  }
  return [...bySource.values()]
}

export const POLICY_STATES: PolicyState[] = ['draft', 'review', 'approved', 'deployed', 'rejected']
export const NEXT_STATE: Partial<Record<PolicyState, PolicyState>> = { draft: 'review', review: 'approved', approved: 'deployed' }

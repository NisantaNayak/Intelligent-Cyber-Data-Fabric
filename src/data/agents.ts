import type { Agent, AgentRecommendation } from '@/types'
import { DEFAULT_COST_INPUTS } from '@/utils/cost'
import { fmtGB } from './derived'
import { sourceById } from './sources'
import { STORAGE_TIERS } from './storage'

/** Policy change applied when a routing recommendation is deployed (simulated). */
export const REC_EFFECTS: Record<string, { sourceId: string; siemFraction: number }> = {
  'REC-2041': { sourceId: 'paloalto', siemFraction: 0.06 },
  'REC-2046': { sourceId: 'aws', siemFraction: 0.045 },
}

/* Savings and volumes below derive from the central dataset and default cost assumptions. */
const siemCost = (gbPerDay: number) => gbPerDay * 365 * DEFAULT_COST_INPUTS.siemPricePerGB
const siemGB = (id: string) => sourceById(id)!.dailyGB * sourceById(id)!.siemFraction
const removedGB = (recId: string) => {
  const { sourceId, siemFraction } = REC_EFFECTS[recId]
  return sourceById(sourceId)!.dailyGB * (sourceById(sourceId)!.siemFraction - siemFraction)
}
const removedPct = (recId: string) => Math.round((removedGB(recId) / siemGB(REC_EFFECTS[recId].sourceId)) * 100)
const AZURE_DUPLICATES = 0.078

/** Annual saving from tiering one year of DNS data (30 d Standard, 60 d IA, rest Glacier IR) vs. all S3 Standard. */
const dnsTieringSaving = () => {
  const s = sourceById('infoblox')!
  const price = (id: string) => STORAGE_TIERS.find((t) => t.id === id)!.pricePerGBMonth
  const perDay = (s.dailyGB * s.retainFraction) / DEFAULT_COST_INPUTS.compression
  return perDay * 12 * (365 * price('warm') - (30 * price('warm') + 60 * price('ia') + 275 * price('cold')))
}

const RES = ['Amazon Bedrock', 'AWS Lambda', 'AWS Step Functions', 'Amazon Athena', 'Metadata registry']

export const AGENTS: Agent[] = [
  { id: 'a-discovery', name: 'Data Discovery Agent', responsibility: 'Detects new sources, event types and schema shapes from representative samples landing in Bronze.', status: 'running', inputs: ['Cribl samples (masked)', 'Bronze object metadata', 'Glue crawler output'], awsResources: RES, lastExecution: '6 min ago', findings: 3, estimatedImpact: 'Onboarding time −60% (est.)' },
  { id: 'a-quality', name: 'Data Quality Agent', responsibility: 'Profiles completeness, timeliness, duplication and parse failures per source.', status: 'attention', inputs: ['Glue profiling stats', 'Quarantine counts', 'Cribl drop metrics'], awsResources: RES, lastExecution: '14 min ago', findings: 5, estimatedImpact: 'Duplicate volume −4% (est.)' },
  { id: 'a-ocsf', name: 'OCSF Mapping Agent', responsibility: 'Proposes OCSF class/field mappings and flags missing required attributes.', status: 'waiting-approval', inputs: ['Silver schemas', 'OCSF schema 1.x', 'Sample events'], awsResources: RES, lastExecution: '32 min ago', findings: 7, estimatedImpact: 'Mapping coverage 71% → 88%' },
  { id: 'a-usecase', name: 'Use Case Discovery Agent', responsibility: 'Links detection rules, saved searches and dashboards to the exact fields and sources they rely on.', status: 'idle', inputs: ['SIEM rule definitions', 'Search audit logs', 'Torq workflow references'], awsResources: RES, lastExecution: '2 h ago', findings: 4, estimatedImpact: 'Detection dependency map: 139 rules' },
  { id: 'a-routing', name: 'Routing Recommendation Agent', responsibility: 'Recommends destination, filter and latency class per event type, preserving detection dependencies.', status: 'waiting-approval', inputs: ['Use-case dependency map', 'Volume by event type', 'Current policies'], awsResources: RES, lastExecution: '41 min ago', findings: 3, estimatedImpact: 'SIEM ingest −8 to −14% (est.)' },
  { id: 'a-cost', name: 'Cost Optimization Agent', responsibility: 'Models cost impact of routing, storage and compute alternatives using configured price assumptions.', status: 'running', inputs: ['Cost model assumptions', 'Destination volumes', 'Athena scan metrics'], awsResources: RES, lastExecution: '3 min ago', findings: 2, estimatedImpact: 'Illustrative only' },
  { id: 'a-retention', name: 'Retention Analysis Agent', responsibility: 'Analyzes access patterns by age to propose lifecycle tier transitions within policy bounds.', status: 'idle', inputs: ['S3 access logs', 'Athena query history', 'Retention policy register'], awsResources: RES, lastExecution: '5 h ago', findings: 2, estimatedImpact: 'Storage −18% (est.)' },
  { id: 'a-monitor', name: 'Pipeline Monitoring Agent', responsibility: 'Watches throughput, persistent-queue depth, backpressure and schema drift; raises incidents.', status: 'running', inputs: ['Cribl metrics', 'CloudWatch', 'EventBridge schema events'], awsResources: [...RES, 'Amazon CloudWatch'], lastExecution: 'Continuous', findings: 1, estimatedImpact: 'MTTD pipeline issues < 5 min' },
]

export const RECOMMENDATIONS: AgentRecommendation[] = [
  {
    id: 'REC-2041', agentId: 'a-routing', kind: 'usage', sourceId: 'paloalto', step: 'recommended', confidence: 0.82, validated: false,
    title: 'High-volume TRAFFIC deny logs with limited detection usage',
    evidence: [`Internet-scan TRAFFIC/deny events = ${removedPct('REC-2041')}% of Palo Alto SIEM volume (≈${fmtGB(removedGB('REC-2041'))}/day)`, 'Referenced by 2 of 139 SIEM rules over 90 days (both use only src/dst/port)', 'Analyst searches against this subset: 14 in 90 days'],
    proposedChange: 'Send 5-minute summaries of internet-scan TRAFFIC/deny events to the SIEM and keep full-fidelity events in S3 (Bronze + Silver). THREAT events are unchanged. Retain raw copy for replay.',
    limitations: ['Usage window may miss rare investigations', 'Two dependent rules must be rewritten as summary searches or Athena-based detections', 'Replay latency for historical searches (minutes)'],
    estimatedSavingsUSD: siemCost(removedGB('REC-2041')), detectionDependencies: 'Rules NET-014, NET-022 reference this subset — require detection-engineering review.',
  },
  {
    id: 'REC-2042', agentId: 'a-ocsf', kind: 'ocsf', sourceId: 'ad', step: 'simulated', confidence: 0.9, validated: false,
    title: 'Missing OCSF field mappings for Active Directory logon events',
    evidence: ['4624/4625 events missing actor.user.domain and src_endpoint.ip in 23% of records', 'Class 3002 (Authentication) required attributes incomplete'],
    proposedChange: 'Add Cribl pipeline functions to extract TargetDomainName and IpAddress into OCSF actor/src_endpoint fields.',
    limitations: ['Legacy DCs emit IpAddress as "-" for local logons', 'Requires regression test against 6 identity detections'],
    estimatedSavingsUSD: 0, detectionDependencies: 'Improves IDN-003, IDN-011 fidelity; no rule removals.',
  },
  {
    id: 'REC-2043', agentId: 'a-quality', kind: 'duplicates', sourceId: 'azure', step: 'validated', confidence: 0.94, validated: false,
    title: 'Duplicate Azure Activity records from overlapping diagnostic settings',
    evidence: ['7.8% of records share identical correlationId + operationName + timestamp', 'Two diagnostic settings export the same subscription'],
    proposedChange: 'Enable Cribl dedup on (correlationId, operationName, eventTimestamp) with 10-minute window; remove redundant diagnostic setting.',
    limitations: ['Dedup window memory per worker', 'Legitimate retries with identical fields would be merged'],
    estimatedSavingsUSD: siemCost(siemGB('azure') * AZURE_DUPLICATES), detectionDependencies: 'None affected — duplicates are exact.',
  },
  {
    id: 'REC-2044', agentId: 'a-discovery', kind: 'schema', sourceId: 'crowdstrike', step: 'recommended', confidence: 0.77, validated: false,
    title: 'Unexpected schema change in CrowdStrike ProcessRollup2',
    evidence: ['New nested field ParentProcessTree[] appeared 2 days ago in 100% of events', 'Parser emitting 0.4% quarantine records since change'],
    proposedChange: 'Update parser to flatten ParentProcessTree into OCSF process.parent_process chain; release quarantined records via replay.',
    limitations: ['Vendor documentation not yet published', 'Field cardinality increases event size by ~6%'],
    estimatedSavingsUSD: 0, detectionDependencies: 'Endpoint rules EDR-* parse parent process — validate before deploy.',
  },
  {
    id: 'REC-2045', agentId: 'a-retention', kind: 'retention', sourceId: 'infoblox', step: 'approved', confidence: 0.88, validated: true,
    title: 'Infrequently accessed historical DNS data',
    evidence: ['0.3% of Athena scans touch DNS partitions older than 90 days', 'No restores of DNS data > 180 days in the past year'],
    proposedChange: 'Transition DNS Bronze partitions to S3 Standard-IA at 30 days and Glacier IR at 90 days (retention unchanged).',
    limitations: ['Retrieval fees for Glacier IR', 'Retention period remains governed by policy owner, not the agent'],
    estimatedSavingsUSD: dnsTieringSaving(), detectionDependencies: 'None — historical tier only.',
  },
  {
    id: 'REC-2046', agentId: 'a-cost', kind: 'siem', sourceId: 'aws', step: 'recommended', confidence: 0.71, validated: false,
    title: 'Reduce premium SIEM ingestion of VPC Flow logs',
    evidence: [`Accepted VPC Flow records = ${removedPct('REC-2046')}% of AWS SIEM volume (≈${fmtGB(removedGB('REC-2046'))}/day)`, 'Detections use only rejected flows to known-bad ranges', 'Athena can serve accepted-flow investigations'],
    proposedChange: 'Forward only REJECT flows + threat-intel matches to SIEM; aggregate ACCEPT flows into 5-minute summaries; full fidelity stays in S3.',
    limitations: ['Summaries lose per-packet timing', 'Requires threat-intel lookup at Cribl', 'Savings depend on configured SIEM price'],
    estimatedSavingsUSD: siemCost(removedGB('REC-2046')), detectionDependencies: 'CLD-007, CLD-019 — confirm summary fields satisfy logic.',
  },
]

export const APPROVAL_FLOW = ['recommended', 'simulated', 'validated', 'approved', 'deployed'] as const

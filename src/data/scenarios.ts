import type { SimulationScenario } from '@/types'

/** Tokens: `$src` → selected source node, `$srcEdge` → its ingestion edge. */
export const SCENARIOS: SimulationScenario[] = [
  {
    id: 'A', code: 'A', name: 'CrowdStrike detection', defaultSourceId: 'crowdstrike',
    summary: 'An endpoint detection reaches the SIEM in seconds while a copy lands in S3; Torq enriches and opens a ServiceNow incident.',
    steps: [
      { id: 'a1', title: 'Detection generated', description: 'The sensor raises a high-severity detection on a finance laptop.', nodeIds: ['$src'], edgeIds: [], durationMs: 1800 },
      { id: 'a2', title: 'Ingested by Cribl', description: 'Event streams into the Cribl worker group.', nodeIds: ['$src', 'cribl'], edgeIds: ['$srcEdge'], durationMs: 2000 },
      { id: 'a3', title: 'Classified detection-critical', description: 'Cribl parses, enriches with asset context, maps to OCSF and tags it detection-critical.', nodeIds: ['cribl'], edgeIds: [], durationMs: 2000 },
      { id: 'a4', title: 'Fan-out: SIEM + S3', description: 'The same event goes to the SIEM (hot path) and a raw copy goes to S3 Bronze. These destinations are not mutually exclusive.', nodeIds: ['cribl', 'c-csngsiem', 'c-splunk', 'z-bronze'], edgeIds: ['e-cribl-csngsiem', 'e-cribl-splunk', 'e-cribl-bronze'], durationMs: 2600, tone: 'ok' },
      { id: 'a5', title: 'SIEM triggers Torq', description: 'The correlation rule fires and a webhook starts a Torq workflow.', nodeIds: ['c-csngsiem', 'c-torq'], edgeIds: ['e-csngsiem-torq', 'e-splunk-torq'], durationMs: 2000 },
      { id: 'a6', title: 'Context retrieval', description: 'Torq pulls asset owner, criticality and open vulnerabilities from Gold.', nodeIds: ['z-gold', 'c-torq'], edgeIds: ['e-gold-torq'], durationMs: 2000 },
      { id: 'a7', title: 'Incident created', description: 'Torq creates or updates a ServiceNow security incident with enriched context.', nodeIds: ['c-torq', 'c-servicenow'], edgeIds: ['e-torq-servicenow'], durationMs: 2200, tone: 'ok' },
    ],
  },
  {
    id: 'B', code: 'B', name: 'Palo Alto high-volume telemetry', defaultSourceId: 'paloalto',
    summary: 'Only the approved detection-critical subset goes to the SIEM; everything authorized is retained in S3; agents recommend optimizations.',
    steps: [
      { id: 'b1', title: 'Firewall logs generated', description: 'TRAFFIC, THREAT and URL logs arrive over syslog at high volume.', nodeIds: ['$src', 'cribl'], edgeIds: ['$srcEdge'], durationMs: 2000 },
      { id: 'b2', title: 'Parse & classify', description: 'Cribl classifies THREAT and deny events as detection-critical. Allowed traffic is classed as investigative.', nodeIds: ['cribl'], edgeIds: [], durationMs: 1800 },
      { id: 'b3', title: 'Critical subset → SIEM', description: 'Only the approved subset goes to Splunk under policy RP-0102.', nodeIds: ['cribl', 'c-splunk'], edgeIds: ['e-cribl-splunk'], durationMs: 2200, tone: 'ok' },
      { id: 'b4', title: 'All authorized data → S3', description: 'The full-fidelity raw copy lands in Bronze and is normalized into Silver for Athena.', nodeIds: ['z-bronze', 'r-sqs', 'r-lambda', 'z-silver'], edgeIds: ['e-cribl-bronze', 'e-bronze-sqs', 'e-sqs-lambda', 'e-lambda-silver'], durationMs: 2600 },
      { id: 'b5', title: 'Agents analyze', description: 'Agents compare samples, volume by event type and SIEM rule usage over 90 days.', nodeIds: ['i-registry', 'a-usecase', 'a-routing', 'a-retention', 'a-cost'], edgeIds: ['e-cribl-registry'], durationMs: 2600, tone: 'ai' },
      { id: 'b6', title: 'Recommendation pending approval', description: 'REC-2041 is submitted to the Governance Gate. Nothing changes in production until a human approves it.', nodeIds: ['gate', 'a-routing', 'a-retention'], edgeIds: ['e-a-routing-gate', 'e-a-retention-gate', 'e-a-cost-gate'], durationMs: 2600, tone: 'ai' },
    ],
  },
  {
    id: 'C', code: 'C', name: 'Historical investigation', defaultSourceId: 'paloalto',
    summary: 'An analyst needs 9-month-old firewall events: data is located, restored from archive if necessary, and replayed into a scoped SIEM index.',
    steps: [
      { id: 'c1', title: 'Analyst request', description: 'The SOC analyst requests firewall events for INC-48213 (host 10.20.4.17, last 270 days).', nodeIds: ['c-servicenow', 'c-splunk'], edgeIds: [], durationMs: 1800 },
      { id: 'c2', title: 'Locate data', description: 'Catalog lookup shows that days 0–180 are in accessible S3 and days 181–270 are archived.', nodeIds: ['r-catalog', 'r-athena', 'z-bronze', 'z-archive'], edgeIds: [], durationMs: 2000 },
      { id: 'c3', title: 'Restore required', description: 'Step Functions requests a Glacier restore for the archived partitions. Standard retrieval takes hours, so replay waits for it.', nodeIds: ['z-archive', 'r-stepfn'], edgeIds: [], durationMs: 2800, tone: 'warn' },
      { id: 'c4', title: 'Replay through Cribl', description: 'Cribl replays the approved time range and filter from S3 and the restored objects.', nodeIds: ['z-archive', 'z-bronze', 'cribl'], edgeIds: ['e-replay-archive', 'e-replay-bronze'], durationMs: 2600 },
      { id: 'c5', title: 'Scoped investigation index', description: 'Events are forwarded to a temporary, access-scoped SIEM index that expires after the investigation.', nodeIds: ['cribl', 'c-splunk'], edgeIds: ['e-cribl-splunk'], durationMs: 2200, tone: 'ok' },
    ],
  },
  {
    id: 'D', code: 'D', name: 'New source onboarding', defaultSourceId: 'apps',
    summary: 'A new application lands in Bronze by default; Glue and agents profile it; a human approves the recommended policy before Cribl applies it.',
    steps: [
      { id: 'd1', title: 'New source connects', description: 'Application webhooks begin sending to a Cribl HTTP source.', nodeIds: ['$src', 'cribl'], edgeIds: ['$srcEdge'], durationMs: 2000 },
      { id: 'd2', title: 'Landing zone by default', description: 'Unknown data goes to Bronze only. It is not sent to the SIEM until a policy exists.', nodeIds: ['cribl', 'z-bronze'], edgeIds: ['e-cribl-bronze'], durationMs: 2000 },
      { id: 'd3', title: 'Glue profiles', description: 'Crawlers and profiling jobs infer schema, cardinality and null rates.', nodeIds: ['z-bronze', 'r-glue', 'r-catalog'], edgeIds: ['e-bronze-glue'], durationMs: 2200 },
      { id: 'd4', title: 'Discovery & mapping agents', description: 'The agents identify 6 event types and propose OCSF classes 6003 (API Activity) and 3001 (Account Change).', nodeIds: ['a-discovery', 'a-ocsf', 'i-registry', 'i-bedrock'], edgeIds: ['e-cribl-registry', 'e-a-discovery-gate', 'e-a-ocsf-gate', 'e-bedrock-gate'], durationMs: 2600, tone: 'ai' },
      { id: 'd5', title: 'Routing recommendation', description: 'Recommendation: admin.grant and export go to the SIEM, everything goes to S3, latency class near-real-time.', nodeIds: ['a-routing', 'gate'], edgeIds: ['e-a-routing-gate'], durationMs: 2200, tone: 'ai' },
      { id: 'd6', title: 'Human approval', description: 'The data owner and a detection engineer approve policy RP-0114 v1.0 after reviewing the simulation results.', nodeIds: ['gate'], edgeIds: [], durationMs: 2200, tone: 'warn' },
      { id: 'd7', title: 'Cribl applies policy', description: 'The approved config is committed and deployed to the worker group. Routes are now active.', nodeIds: ['gate', 'cribl', 'c-splunk', 'z-bronze'], edgeIds: ['e-gate-cribl', 'e-cribl-splunk', 'e-cribl-bronze'], durationMs: 2600, tone: 'ok' },
    ],
  },
  {
    id: 'E', code: 'E', name: 'Destination outage', defaultSourceId: 'paloalto',
    summary: 'The SIEM becomes unavailable: persistent queues absorb data, backpressure builds, retries continue, and the queue drains on recovery.',
    steps: [
      { id: 'e1', title: 'Normal operation', description: 'Hot and lake routes are flowing normally.', nodeIds: ['cribl', 'c-splunk', 'z-bronze'], edgeIds: ['e-cribl-splunk', 'e-cribl-bronze'], durationMs: 1800, queuePct: [0, 4] },
      { id: 'e2', title: 'SIEM unavailable', description: 'Splunk HEC returns 503 / connection refused. Cribl marks the destination unhealthy.', nodeIds: ['c-splunk'], edgeIds: [], durationMs: 2200, queuePct: [4, 28], tone: 'warn', down: ['c-splunk', 'c-torq'] },
      { id: 'e3', title: 'Persistent queue engaged', description: 'The destination PQ buffers to disk. Retries use exponential backoff. Backpressure warnings appear.', nodeIds: ['cribl'], edgeIds: [], durationMs: 2800, queuePct: [28, 74], tone: 'warn', down: ['c-splunk', 'c-torq'] },
      { id: 'e4', title: 'Impact on other routes', description: 'The S3 route keeps flowing. Isolation depends on PQ capacity and configuration; if queues fill with backpressure set to block, upstream sources can be affected.', nodeIds: ['cribl', 'z-bronze'], edgeIds: ['e-cribl-bronze'], durationMs: 3000, queuePct: [74, 86], tone: 'warn', down: ['c-splunk', 'c-torq'] },
      { id: 'e5', title: 'Recovery & drain', description: 'The SIEM recovers. The queue drains at a rate-limited pace to avoid overwhelming the indexers.', nodeIds: ['cribl', 'c-splunk'], edgeIds: ['e-cribl-splunk'], durationMs: 3000, queuePct: [86, 8], tone: 'ok' },
      { id: 'e6', title: 'Post-incident', description: 'The Pipeline Monitoring Agent records the queue peak and the zero-loss outcome, and recommends a PQ capacity review.', nodeIds: ['a-monitor', 'gate'], edgeIds: ['e-a-monitor-gate'], durationMs: 2200, queuePct: [8, 0], tone: 'ai' },
    ],
  },
]

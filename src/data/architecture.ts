import type { ArchitectureNode, CostGroup, DataFlowEdge, FlowKind, FlowPath, Layer, ServiceClass } from '@/types'
import { CATEGORIES, SOURCES, sourceNodeId } from './sources'

/* ---------------------------------------------------------------- layout */
export const COL = { sources: 0, cribl: 380, zones: 880, resA: 1210, resB: 1440, cons1: 1800, cons2: 2080 }
export const CONTROL_Y = 1440
export const AGENT_Y = 1650

export const LAYER_META: Record<Layer, { title: string; subtitle: string; x: number; y: number; color: string }> = {
  sources: { title: '1 · Data Sources', subtitle: '14 applications · 7 categories', x: COL.sources, y: 0, color: 'teal' },
  cribl: { title: '2 · Cribl Telemetry Management', subtitle: 'Collect · shape · route · replay', x: COL.cribl, y: 0, color: 'amber' },
  aws: { title: '3 · AWS Data Foundation', subtitle: 'Zones · compute · catalog · governance', x: COL.zones, y: 0, color: 'store' },
  consumers: { title: '4 · Consumption & Integrations', subtitle: 'Detect · analyze · automate · respond', x: COL.cons1, y: 0, color: 'warm' },
  control: { title: '5 · Agentic Intelligence & Control Plane', subtitle: 'Agents recommend; humans approve; Cribl deploys', x: 0, y: CONTROL_Y - 70, color: 'ai' },
}

/* ---------------------------------------------------------------- node builder */
type NodeOpts = Partial<ArchitectureNode> & {
  id: string; label: string; layer: Layer; kind: ServiceClass; iconKey: string; x: number; y: number
  responsibility: string; technology: string; costGroup?: CostGroup; costShare?: number
}
const n = (o: NodeOpts): ArchitectureNode => ({
  awsResources: [], classification: 'Internal', retention: 'n/a', latency: 'n/a', security: [],
  costGroup: 'none', costShare: 0, ...o, position: { x: o.x, y: o.y },
})

const INGEST_FORMAT: Record<string, string> = {
  Streaming: 'JSON (event stream)', Syslog: 'Syslog RFC 5424 / CEF', 'REST API': 'JSON over HTTPS (polled)',
  Webhooks: 'JSON webhook (push)', Batch: 'CSV / JSON batch extract', S3: 'gzip JSON / Parquet objects',
}

/* ---------------------------------------------------------------- Layer 1: sources (grouped by category) */
export const CATEGORY_LABELS: { category: string; y: number }[] = []
const sourceNodes: ArchitectureNode[] = []
{
  let y = 70
  for (const cat of CATEGORIES) {
    const members = SOURCES.filter((s) => s.category === cat)
    if (!members.length) continue
    CATEGORY_LABELS.push({ category: cat, y })
    y += 26
    for (const s of members) {
      sourceNodes.push(
        n({
          id: sourceNodeId(s.id), label: s.name, layer: 'sources', kind: 'source', iconKey: s.id, x: COL.sources, y,
          sourceId: s.id, subtitle: s.category,
          responsibility: `Source of record for ${s.eventCategory}.`,
          technology: `${s.name} via ${s.ingestion}`,
          classification: s.detectionCritical ? 'Confidential · detection-critical' : 'Internal · context',
          retention: s.retention, latency: s.latency,
          awsResources: s.ingestion === 'S3' ? ['S3 (source export bucket)', 'SQS notifications'] : [],
          security: ['Least-privilege API / syslog credentials in Secrets Manager', 'TLS in transit', `Owner: ${s.owner}`],
          costGroup: 'transfer', costShare: s.dailyGB,
        }),
      )
      y += 70
    }
    y += 10
  }
}

/* ---------------------------------------------------------------- Layer 2: Cribl */
export const CRIBL_STAGES = [
  { id: 'collect', name: 'Source collection', detail: 'Syslog, HTTP, API collectors, S3 pull, Kafka/Kinesis', tone: 'teal' },
  { id: 'parse', name: 'Parsing', detail: 'Field extraction, timestamp normalization', tone: 'amber' },
  { id: 'transform', name: 'Transformation', detail: 'Drop noise fields, reshape, mask PII', tone: 'amber' },
  { id: 'classify', name: 'Classification', detail: 'Tag detection-critical vs. investigative vs. context', tone: 'crit' },
  { id: 'dedup', name: 'Deduplication', detail: 'Suppress repeated events within window', tone: 'amber' },
  { id: 'enrich', name: 'Enrichment', detail: 'Asset, identity, geo, threat-intel lookups', tone: 'amber' },
  { id: 'ocsf', name: 'OCSF mapping', detail: 'Map to OCSF classes for lake & SIEM parity', tone: 'amber' },
  { id: 'pq', name: 'Persistent queues', detail: 'Disk-backed buffering per destination', tone: 'warm' },
  { id: 'route', name: 'Routing engine', detail: 'Policy-driven fan-out to many destinations', tone: 'teal' },
  { id: 'replay', name: 'Replay engine', detail: 'Re-ingest from S3 into scoped SIEM indexes', tone: 'store' },
] as const

const criblNode = n({
  id: 'cribl', label: 'Cribl Stream', layer: 'cribl', kind: 'platform', iconKey: 'cribl', x: COL.cribl, y: 260, width: 340,
  subtitle: 'Distributed worker groups · no permanent storage',
  responsibility: 'Primary telemetry collection, shaping and routing tier. Sends one event to many destinations simultaneously; buffers in persistent queues but is not a system of record.',
  technology: 'Cribl Stream leader + worker groups on EC2 / EKS across AZs',
  awsResources: ['EC2 / EKS worker groups', 'NLB (syslog/HTTP)', 'EBS (persistent queues)', 'Secrets Manager', 'KMS'],
  classification: 'Transient (in-flight only)', retention: 'None (queues drain on recovery)', latency: '< 2 s p95 routing',
  security: ['mTLS between leader and workers', 'Secrets in AWS Secrets Manager', 'Git-backed config with change approval', 'PII masking before egress'],
  costGroup: 'cribl', costShare: 1,
})

/* ---------------------------------------------------------------- Layer 3: AWS */
const zone = (id: string, label: string, y: number, subtitle: string, responsibility: string, retention: string, classification: string, costShare: number) =>
  n({
    id, label, layer: 'aws', kind: 'storage', iconKey: 's3', x: COL.zones, y, width: 220, subtitle, responsibility,
    technology: 'Amazon S3 + Apache Iceberg tables', retention, classification, latency: 'Seconds to minutes',
    awsResources: ['Amazon S3', 'AWS KMS (SSE-KMS)', 'Glue Data Catalog', 'Lake Formation permissions'],
    security: ['Bucket policies deny non-TLS', 'SSE-KMS with per-zone keys', 'Object Lock on raw zone (optional)', 'Lake Formation column/row-level access'],
    costGroup: 'storage', costShare,
  })

const awsZones = [
  zone('z-bronze', 'Bronze · Raw Landing', 90, 's3://icdf-raw/', 'Immutable raw copy of every authorized event as received from Cribl. Enables replay and forensic fidelity.', 'Example: 365 days, then archive', 'Confidential', 0.46),
  zone('z-silver', 'Silver · Normalized', 280, 's3://icdf-normalized/ (OCSF)', 'OCSF-normalized, deduplicated security events queryable via Athena.', 'Example: 180 days', 'Confidential', 0.24),
  zone('z-gold', 'Gold · Curated Intelligence', 470, 's3://icdf-curated/', 'Curated asset, identity, vulnerability and posture datasets for analytics and automation context.', 'Example: 730 days', 'Confidential · business context', 0.06),
  zone('z-archive', 'Archive · Historical', 660, 'Glacier IR / Deep Archive', 'Lifecycle-transitioned historical data. Restoration may be required before replay.', 'Example: up to 7 years', 'Confidential', 0.22),
  zone('z-quarantine', 'Quarantine', 850, 's3://icdf-quarantine/', 'Invalid, unparseable or unclassified events held for review. Never silently dropped.', 'Example: 30 days', 'Restricted (unknown content)', 0.02),
]

const res = (id: string, label: string, kind: ServiceClass, x: number, y: number, iconKey: string, responsibility: string, extra: Partial<NodeOpts> = {}) =>
  n({
    id, label, layer: 'aws', kind, iconKey, x, y, width: 200, responsibility, technology: label,
    awsResources: [label], latency: kind === 'streaming' ? '< 1 s' : kind === 'compute' ? 'Seconds' : 'n/a',
    security: ['IAM role per workload', 'VPC endpoints (PrivateLink)', 'CloudTrail data events'],
    ...extra,
  })

const awsResources = [
  res('r-sqs', 'Amazon SQS', 'streaming', COL.resA, 100, 'sqs', 'Buffers S3 object-created notifications for warm-path processing.', { costGroup: 'compute', costShare: 0.05 }),
  res('r-lambda', 'AWS Lambda', 'compute', COL.resA, 200, 'lambda', 'Event-driven parsing, partitioning and Silver writes for near-real-time data.', { costGroup: 'compute', costShare: 0.25 }),
  res('r-glue', 'AWS Glue', 'compute', COL.resA, 320, 'glue', 'Batch ETL, profiling and OCSF normalization jobs; compaction of Iceberg tables.', { costGroup: 'compute', costShare: 0.45 }),
  res('r-iceberg', 'Apache Iceberg', 'catalog', COL.resA, 470, 'iceberg', 'Open table format for Silver/Gold: ACID, schema evolution, time travel.', { technology: 'Apache Iceberg on S3', awsResources: ['S3', 'Glue Data Catalog'] }),
  res('r-catalog', 'Glue Data Catalog', 'catalog', COL.resA, 570, 'catalog', 'Central schema and partition metadata for all zones.', { costGroup: 'compute', costShare: 0.02 }),
  res('r-lakeformation', 'AWS Lake Formation', 'governance', COL.resA, 670, 'lakeformation', 'Fine-grained access control, tag-based policies and cross-account sharing.'),
  res('r-kinesis', 'Amazon Kinesis', 'streaming', COL.resA, 800, 'kinesis', 'Optional streaming backbone for sub-second fan-out to AWS consumers.', { optional: true, costGroup: 'compute', costShare: 0.08 }),
  res('r-eventbridge', 'Amazon EventBridge', 'streaming', COL.resB, 100, 'eventbridge', 'Routes pipeline, schema-change and lifecycle events to automation.', { costGroup: 'compute', costShare: 0.02 }),
  res('r-stepfn', 'AWS Step Functions', 'compute', COL.resB, 200, 'stepfunctions', 'Orchestrates restore, replay and onboarding workflows.', { costGroup: 'compute', costShare: 0.03 }),
  res('r-athena', 'Amazon Athena', 'compute', COL.resB, 320, 'athena', 'Serverless SQL over Silver/Gold Iceberg tables for investigation and hunting.', { costGroup: 'query', costShare: 1 }),
  res('r-s3', 'Amazon S3', 'storage', COL.resB, 640, 's3', 'Persistent object storage hosting every data zone, with lifecycle tiering.', { costGroup: 'none', retention: 'Per-zone lifecycle policy', classification: 'Confidential' }),
  res('r-securitylake', 'Amazon Security Lake', 'storage', COL.resB, 800, 'securitylake', 'Optional native AWS telemetry integration (OCSF Parquet) for AWS-sourced logs.', { optional: true }),
]

/* ---------------------------------------------------------------- Layer 4: consumers */
const cons = (id: string, label: string, x: number, y: number, iconKey: string, responsibility: string, technology: string, extra: Partial<NodeOpts> = {}) =>
  n({
    id, label, layer: 'consumers', kind: 'consumer', iconKey, x, y, width: 220, responsibility, technology,
    security: ['Scoped service credentials', 'Data minimization per use case', 'Audit logging of access'], ...extra,
  })

const consumers = [
  cons('c-splunk', 'Splunk', COL.cons1, 90, 'splunk', 'Primary SIEM for correlation searches and SOC alerting.', 'Splunk Enterprise Security', { costGroup: 'siem', costShare: 0.62, latency: 'Real-time', retention: 'Example: 30–90 days hot' }),
  cons('c-csngsiem', 'CrowdStrike Falcon NG-SIEM', COL.cons1, 190, 'crowdstrike', 'Next-gen SIEM for endpoint-centric detections and XDR correlation.', 'Falcon Next-Gen SIEM', { costGroup: 'siem', costShare: 0.38, latency: 'Real-time', retention: 'Example: 90 days' }),
  cons('c-hunting', 'Threat Hunting', COL.cons1, 330, 'hunting', 'Hypothesis-driven hunts over long-horizon normalized data.', 'Notebooks + Athena SQL'),
  cons('c-ai', 'AI Assistants', COL.cons1, 430, 'ai', 'Natural-language investigation over governed, curated datasets.', 'Bedrock-backed assistants with Lake Formation-scoped access'),
  cons('c-snowflake', 'Snowflake', COL.cons1, 540, 'snowflake', 'Analytical warehouse for posture, reporting and asset intelligence (reads Iceberg).', 'Snowflake + external Iceberg tables'),
  cons('c-cip', 'Cyber Intelligence Platform', COL.cons1, 650, 'cip', 'Risk scoring and executive cyber posture insights.', 'Internal platform'),
  cons('c-torq', 'Torq', COL.cons2, 140, 'torq', 'Hyperautomation: enrichment, containment and case workflows triggered by SIEM alerts.', 'Torq workflows'),
  cons('c-servicenow', 'ServiceNow ITSM / SIR', COL.cons2, 280, 'servicenow', 'Incident response case management and change records.', 'ServiceNow Security Incident Response'),
  cons('c-powerbi', 'Power BI', COL.cons2, 470, 'powerbi', 'Dashboards for CISO, FinOps and compliance reporting.', 'Power BI (Snowflake connector)'),
  cons('c-other', 'Other Enterprise Apps', COL.cons2, 590, 'apps', 'Governed data products for GRC, IT ops and data science.', 'Snowflake data sharing / Athena'),
]

/* ---------------------------------------------------------------- Layer 5: control plane */
export const AGENT_IDS = ['a-discovery', 'a-quality', 'a-ocsf', 'a-usecase', 'a-routing', 'a-cost', 'a-retention', 'a-monitor']
const AGENT_LABELS: Record<string, [string, string]> = {
  'a-discovery': ['Data Discovery Agent', 'Identifies new sources, event types and schemas from representative samples.'],
  'a-quality': ['Data Quality Agent', 'Profiles completeness, timeliness, duplication and parsing errors.'],
  'a-ocsf': ['OCSF Mapping Agent', 'Proposes OCSF class and field mappings; flags gaps.'],
  'a-usecase': ['Use Case Discovery Agent', 'Correlates detection rules and searches with the fields they actually use.'],
  'a-routing': ['Routing Recommendation Agent', 'Recommends destination, filter and latency class per event type.'],
  'a-cost': ['Cost Optimization Agent', 'Models SIEM, storage and compute cost impact of policy options.'],
  'a-retention': ['Retention Analysis Agent', 'Analyzes access patterns to propose lifecycle tiering.'],
  'a-monitor': ['Pipeline Monitoring Agent', 'Watches throughput, queues, drops and schema drift.'],
}
const agents = AGENT_IDS.map((id, i) =>
  n({
    id, label: AGENT_LABELS[id][0], layer: 'control', kind: 'agent', iconKey: 'agent', x: 20 + i * 255, y: AGENT_Y, width: 235,
    responsibility: AGENT_LABELS[id][1] + ' Recommends only — cannot discard detection-critical telemetry or deploy changes.',
    technology: 'Amazon Bedrock agent · Lambda tools · Step Functions',
    awsResources: ['Amazon Bedrock', 'AWS Lambda', 'AWS Step Functions', 'Amazon Athena', 'Metadata registry (DynamoDB)'],
    classification: 'Metadata & samples only', latency: 'Scheduled / event-driven',
    security: ['Read-only data access via Lake Formation', 'No write access to Cribl production config', 'Prompt/response logging', 'Sample-based (PII masked)'],
    costGroup: 'ai', costShare: 1 / 8 * 0.7,
  }),
)

const ctl = (id: string, label: string, x: number, kind: ServiceClass, iconKey: string, responsibility: string, extra: Partial<NodeOpts> = {}) =>
  n({ id, label, layer: 'control', kind, iconKey, x, y: CONTROL_Y, width: 220, responsibility, technology: label, awsResources: [label], ...extra })

const controlInfra = [
  ctl('i-registry', 'Metadata Registry', 0, 'ai-infra', 'registry', 'Source inventory, schemas, profiling stats, detection dependencies and usage metrics.', { technology: 'DynamoDB + Glue Data Catalog', awsResources: ['Amazon DynamoDB', 'Glue Data Catalog'] }),
  ctl('gate', 'Governance Gate', 500, 'gate', 'gate', 'Every agent recommendation passes Recommendation → Simulation → Validation → Human Approval → Deployment. Only approved policies reach Cribl.', { width: 520, technology: 'Step Functions approval workflow + Git-backed Cribl config', awsResources: ['AWS Step Functions', 'Amazon EventBridge', 'Amazon SNS'], security: ['Separation of duties', 'Detection-engineering sign-off for detection-critical sources', 'Rollback to previous policy version'] }),
  ctl('i-bedrock', 'Amazon Bedrock', 1100, 'ai-infra', 'bedrock', 'Foundation models for schema reasoning, summarization and recommendation drafting.', { costGroup: 'ai', costShare: 0.3 }),
  ctl('i-lambda', 'Lambda (agent tools)', 1350, 'ai-infra', 'lambda', 'Tool functions: sample retrieval, profiling, cost modeling.'),
  ctl('i-stepfn', 'Step Functions', 1600, 'ai-infra', 'stepfunctions', 'Schedules and orchestrates agent runs.'),
  ctl('i-athena', 'Athena (profiling)', 1850, 'ai-infra', 'athena', 'Profiling and usage-metric queries over Silver/Gold.'),
]

export const ARCH_NODES: ArchitectureNode[] = [...sourceNodes, criblNode, ...awsZones, ...awsResources, ...consumers, ...agents, ...controlInfra]
export const nodeById = (id: string) => ARCH_NODES.find((x) => x.id === id)

/* ---------------------------------------------------------------- edges */
type EOpts = Omit<DataFlowEdge, 'id' | 'sourceHandle' | 'targetHandle' | 'flowKind'> & { sh?: string; th?: string; flowKind?: FlowKind }
const KIND_BY_PATH: Record<FlowPath, FlowKind> = { hot: 'realtime', warm: 'realtime', cold: 'batch', replay: 'batch', lineage: 'batch', source: 'realtime', policy: 'policy', observe: 'policy' }
const e = (id: string, o: EOpts): DataFlowEdge => ({
  id, sourceHandle: o.sh ?? 'r-out', targetHandle: o.th ?? 'l-in', flowKind: o.flowKind ?? KIND_BY_PATH[o.path], ...o,
})

const sourceEdges = SOURCES.map((s) =>
  e(`e-src-${s.id}`, {
    source: sourceNodeId(s.id), target: 'cribl', path: 'source',
    flowKind: ['Batch', 'S3', 'REST API'].includes(s.ingestion) ? 'batch' : 'realtime',
    dataType: s.eventCategory, format: INGEST_FORMAT[s.ingestion], routingCondition: 'All authorized events',
    latencyCategory: s.latency, destination: 'Cribl Stream (source collection)', volume: { sourceId: s.id },
  }),
)

const flowEdges: DataFlowEdge[] = [
  // Hot path
  e('e-cribl-splunk', { source: 'cribl', target: 'c-splunk', path: 'hot', label: 'Hot · detection-critical', dataType: 'Detection-critical subset (OCSF + CIM)', format: 'HEC JSON', routingCondition: 'classification = detection-critical AND policy approved', latencyCategory: 'Real-time (<5s)', destination: 'Splunk ES indexes', volume: { dest: 'c-splunk' } }),
  e('e-cribl-csngsiem', { source: 'cribl', target: 'c-csngsiem', path: 'hot', dataType: 'Endpoint & identity detections', format: 'HEC-compatible JSON', routingCondition: 'source in (CrowdStrike, Okta) AND severity ≥ low', latencyCategory: 'Real-time (<5s)', destination: 'Falcon NG-SIEM', volume: { dest: 'c-csngsiem' } }),
  e('e-splunk-torq', { source: 'c-splunk', target: 'c-torq', path: 'hot', dataType: 'Notable events / alerts', format: 'Webhook JSON', routingCondition: 'Alert severity ≥ medium', latencyCategory: 'Real-time', destination: 'Torq workflow trigger', volume: 'none' }),
  e('e-csngsiem-torq', { source: 'c-csngsiem', target: 'c-torq', path: 'hot', dataType: 'Detections', format: 'Webhook JSON', routingCondition: 'Detection status = new', latencyCategory: 'Real-time', destination: 'Torq workflow trigger', volume: 'none' }),
  e('e-torq-servicenow', { source: 'c-torq', target: 'c-servicenow', sh: 'b-out', th: 't-in', path: 'hot', label: 'Incident response', dataType: 'Enriched incident', format: 'ServiceNow Table API', routingCondition: 'Workflow decision = open/update case', latencyCategory: 'Real-time', destination: 'ServiceNow SIR', volume: 'none' }),
  // Lake landing (all retained data, including copies of SIEM-bound critical data)
  e('e-cribl-bronze', { source: 'cribl', target: 'z-bronze', path: 'warm', label: 'Raw copy · all authorized data', dataType: 'All authorized telemetry incl. SIEM-bound copies', format: 'gzip JSON (raw)', routingCondition: 'retainRaw = true (default for all approved sources)', latencyCategory: 'Near-real-time (<5m)', destination: 's3://icdf-raw/', volume: 'lake' }),
  e('e-cribl-quarantine', { source: 'cribl', target: 'z-quarantine', path: 'lineage', label: 'Invalid / unclassified', dataType: 'Unparseable or unclassified events', format: 'Raw + error metadata', routingCondition: 'parse_error OR classification = unknown', latencyCategory: 'Near-real-time', destination: 's3://icdf-quarantine/', volume: 'quarantine' }),
  e('e-cribl-kinesis', { source: 'cribl', target: 'r-kinesis', path: 'warm', optional: true, label: 'Optional stream', dataType: 'Selected real-time streams', format: 'JSON records', routingCondition: 'Consumers requiring sub-second AWS processing', latencyCategory: 'Real-time', destination: 'Kinesis Data Streams', volume: 'none' }),
  // Warm path
  e('e-bronze-sqs', { source: 'z-bronze', target: 'r-sqs', path: 'warm', dataType: 'S3 object-created notifications', format: 'S3 event JSON', routingCondition: 'prefix = raw/', latencyCategory: 'Seconds', destination: 'SQS queue', volume: 'none' }),
  e('e-sqs-lambda', { source: 'r-sqs', target: 'r-lambda', sh: 'b-out', th: 't-in', path: 'warm', dataType: 'Batch of object keys', format: 'SQS messages', routingCondition: 'Batch size 10 / 30s window', latencyCategory: 'Seconds', destination: 'Lambda processors', volume: 'none' }),
  e('e-lambda-silver', { source: 'r-lambda', target: 'z-silver', sh: 'l-out', th: 'r-in', path: 'warm', label: 'Normalize (OCSF)', dataType: 'OCSF-normalized events', format: 'Parquet (Iceberg)', routingCondition: 'Near-real-time sources', latencyCategory: 'Near-real-time (<5m)', destination: 'Silver Iceberg tables', volume: 'silver' }),
  e('e-lambda-athena', { source: 'r-lambda', target: 'r-athena', path: 'warm', dataType: 'Partition registration', format: 'Glue API', routingCondition: 'New partitions', latencyCategory: 'Seconds', destination: 'Athena / Glue catalog', volume: 'none' }),
  e('e-athena-hunting', { source: 'r-athena', target: 'c-hunting', path: 'warm', label: 'Investigation', dataType: 'Query results', format: 'SQL result sets', routingCondition: 'Analyst query (Lake Formation scoped)', latencyCategory: 'Interactive (seconds)', destination: 'Threat hunting workbench', volume: 'none' }),
  e('e-athena-ai', { source: 'r-athena', target: 'c-ai', path: 'warm', dataType: 'Governed query results', format: 'SQL result sets', routingCondition: 'Assistant tool call, row/column filtered', latencyCategory: 'Interactive', destination: 'AI assistants', volume: 'none' }),
  // Cold path
  e('e-bronze-glue', { source: 'z-bronze', target: 'r-glue', path: 'cold', dataType: 'Raw batch partitions', format: 'gzip JSON', routingCondition: 'Hourly / daily batch', latencyCategory: 'Batch (hours)', destination: 'Glue ETL jobs', volume: 'lake' }),
  e('e-glue-silver', { source: 'r-glue', target: 'z-silver', sh: 'l-out', th: 'r-in', path: 'cold', dataType: 'Normalized batch data', format: 'Parquet (Iceberg)', routingCondition: 'Batch sources', latencyCategory: 'Batch (hours)', destination: 'Silver tables', volume: 'none' }),
  e('e-silver-gold', { source: 'z-silver', target: 'z-gold', sh: 'b-out', th: 't-in', path: 'lineage', label: 'Curate & join', dataType: 'Curated asset/identity/vuln entities', format: 'Iceberg', routingCondition: 'Daily curation jobs', latencyCategory: 'Batch (hours)', destination: 'Gold tables', volume: 'gold' }),
  e('e-bronze-silver', { source: 'z-bronze', target: 'z-silver', sh: 'b-out', th: 't-in', path: 'lineage', label: 'Parse · dedupe · OCSF', dataType: 'Lineage: raw → normalized', format: 'Iceberg', routingCondition: 'Validated records', latencyCategory: 'Minutes–hours', destination: 'Silver', volume: 'silver' }),
  e('e-glue-iceberg', { source: 'r-glue', target: 'r-iceberg', sh: 'b-out', th: 't-in', path: 'cold', dataType: 'Table commits & compaction', format: 'Iceberg metadata', routingCondition: 'Job completion', latencyCategory: 'Batch', destination: 'Iceberg tables', volume: 'none' }),
  e('e-gold-iceberg', { source: 'z-gold', target: 'r-iceberg', path: 'cold', dataType: 'Curated tables', format: 'Iceberg', routingCondition: 'Always', latencyCategory: 'Batch', destination: 'Iceberg', volume: 'gold' }),
  e('e-iceberg-snowflake', { source: 'r-iceberg', target: 'c-snowflake', path: 'cold', label: 'Historical analytics', dataType: 'Iceberg tables (external)', format: 'Parquet / Iceberg', routingCondition: 'Catalog-integrated read', latencyCategory: 'Batch (hours)', destination: 'Snowflake', volume: 'gold' }),
  e('e-snowflake-powerbi', { source: 'c-snowflake', target: 'c-powerbi', path: 'cold', dataType: 'Posture & FinOps marts', format: 'SQL', routingCondition: 'Scheduled refresh', latencyCategory: 'Batch', destination: 'Power BI', volume: 'none' }),
  e('e-snowflake-other', { source: 'c-snowflake', target: 'c-other', path: 'cold', dataType: 'Shared data products', format: 'Secure data share', routingCondition: 'Approved consumers', latencyCategory: 'Batch', destination: 'Enterprise apps', volume: 'none' }),
  e('e-snowflake-cip', { source: 'c-snowflake', target: 'c-cip', sh: 'b-out', th: 't-in', path: 'cold', dataType: 'Risk & asset intelligence', format: 'SQL', routingCondition: 'Daily', latencyCategory: 'Batch', destination: 'Cyber Intelligence Platform', volume: 'none' }),
  e('e-gold-torq', { source: 'z-gold', target: 'c-torq', path: 'warm', label: 'Asset & vuln context', dataType: 'Asset owner, criticality, open vulns', format: 'Athena query via API', routingCondition: 'Torq enrichment step', latencyCategory: 'Interactive', destination: 'Torq', volume: 'none' }),
  // Lifecycle / archive / replay
  e('e-bronze-archive', { source: 'z-bronze', target: 'z-archive', sh: 'l-out', th: 'l-in', path: 'lineage', label: 'Lifecycle transition', dataType: 'Aged raw objects', format: 'S3 objects', routingCondition: 'age > hot retention', latencyCategory: 'Daily lifecycle', destination: 'Glacier tiers', volume: 'archive' }),
  e('e-replay-bronze', { source: 'z-bronze', target: 'cribl', sh: 'l-out', th: 'r-in', path: 'replay', label: 'Replay', dataType: 'Historical raw events', format: 'gzip JSON', routingCondition: 'Analyst-approved time range & filter', latencyCategory: 'Historical (on demand)', destination: 'Cribl replay → scoped SIEM index', volume: 'none' }),
  e('e-replay-archive', { source: 'z-archive', target: 'cribl', sh: 'l-out', th: 'r-in', path: 'replay', label: 'Restore → replay', dataType: 'Restored archive objects', format: 'S3 objects (restored)', routingCondition: 'Restore complete (Glacier retrieval)', latencyCategory: 'Minutes to hours (restore)', destination: 'Cribl replay', volume: 'none' }),
  // Optional native AWS ingestion
  e('e-aws-securitylake', { source: 'src-aws', target: 'r-securitylake', sh: 'b-out', th: 'l-in', path: 'cold', optional: true, label: 'Optional native ingestion', dataType: 'CloudTrail, VPC Flow, Route 53, Security Hub', format: 'OCSF Parquet', routingCondition: 'Native AWS sources enabled in Security Lake', latencyCategory: 'Near-real-time', destination: 'Amazon Security Lake', volume: 'none' }),
]

const controlEdges: DataFlowEdge[] = [
  ...AGENT_IDS.map((id) =>
    e(`e-${id}-gate`, { source: id, target: 'gate', sh: 't-out', th: 'b-in', path: 'policy', dataType: 'Recommendation', format: 'Policy proposal (JSON)', routingCondition: 'Agent finding with evidence', latencyCategory: 'Asynchronous', destination: 'Governance Gate', volume: 'none' }),
  ),
  e('e-registry-gate', { source: 'i-registry', target: 'gate', path: 'observe', dataType: 'Evidence: schemas, profiles, usage, dependencies', format: 'Metadata records', routingCondition: 'Per recommendation', latencyCategory: 'Asynchronous', destination: 'Governance Gate', volume: 'none' }),
  e('e-bedrock-gate', { source: 'i-bedrock', target: 'gate', sh: 'l-out', th: 'r-in', path: 'observe', dataType: 'Model reasoning output', format: 'JSON', routingCondition: 'Per agent invocation', latencyCategory: 'Seconds', destination: 'Governance Gate', volume: 'none' }),
  e('e-lambda-bedrock', { source: 'i-lambda', target: 'i-bedrock', sh: 'l-out', th: 'r-in', path: 'observe', dataType: 'Model invocation', format: 'Bedrock InvokeModel', routingCondition: 'Agent tool call', latencyCategory: 'Seconds', destination: 'Bedrock', volume: 'none' }),
  e('e-stepfn-lambda', { source: 'i-stepfn', target: 'i-lambda', sh: 'l-out', th: 'r-in', path: 'observe', dataType: 'Agent run orchestration', format: 'State machine', routingCondition: 'Schedule / EventBridge', latencyCategory: 'Scheduled', destination: 'Lambda tools', volume: 'none' }),
  e('e-athena-stepfn', { source: 'i-athena', target: 'i-stepfn', sh: 'l-out', th: 'r-in', path: 'observe', dataType: 'Profiling statistics & usage metrics', format: 'SQL results', routingCondition: 'Per agent run', latencyCategory: 'Seconds', destination: 'Agent workflow', volume: 'none' }),
  e('e-gate-cribl', { source: 'gate', target: 'cribl', sh: 't-out', th: 'b-in', path: 'policy', label: 'Recommendation → Simulation → Validation → Human Approval → Deployment', dataType: 'Approved routing / transformation policy', format: 'Cribl config (Git commit)', routingCondition: 'Human approval recorded; detection-critical changes need detection-engineering sign-off', latencyCategory: 'Change window', destination: 'Cribl leader (worker group config)', volume: 'none' }),
  e('e-gate-archive', { source: 'gate', target: 'z-archive', sh: 't-out', th: 'b-in', path: 'policy', label: 'Approved storage policy', dataType: 'Lifecycle / retention policy', format: 'S3 lifecycle configuration', routingCondition: 'Human approval', latencyCategory: 'Change window', destination: 'S3 lifecycle rules', volume: 'none' }),
  e('e-cribl-registry', { source: 'cribl', target: 'i-registry', sh: 'b-out', th: 't-in', path: 'observe', label: 'Samples & pipeline metrics', dataType: 'Representative samples (masked), throughput, drops', format: 'Metrics + sampled JSON', routingCondition: '1:10,000 sampling', latencyCategory: 'Minutes', destination: 'Metadata registry', volume: 'none' }),
]

export const ARCH_EDGES: DataFlowEdge[] = [...sourceEdges, ...flowEdges, ...controlEdges]
export const edgeById = (id: string) => ARCH_EDGES.find((x) => x.id === id)

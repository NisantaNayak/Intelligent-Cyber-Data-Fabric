export type SourceCategory =
  | 'Endpoint security'
  | 'Network security'
  | 'Identity security'
  | 'Cloud security'
  | 'Vulnerability management'
  | 'Asset and business context'
  | 'Application telemetry'

export type IngestionMethod = 'REST API' | 'Syslog' | 'Webhooks' | 'Streaming' | 'Batch' | 'S3'
export type HealthStatus = 'healthy' | 'degraded' | 'down' | 'onboarding'
export type LatencyClass = 'Real-time (<5s)' | 'Near-real-time (<5m)' | 'Batch (hours)' | 'Historical (on demand)'
export type OcsfStatus = 'Mapped' | 'Partial' | 'Unmapped'
export type FlowPath = 'hot' | 'warm' | 'cold' | 'policy' | 'replay' | 'source' | 'lineage' | 'observe'
export type FlowKind = 'realtime' | 'batch' | 'policy'
export type Layer = 'sources' | 'cribl' | 'aws' | 'consumers' | 'control'
export type CostGroup = 'siem' | 'cribl' | 'compute' | 'storage' | 'query' | 'ai' | 'transfer' | 'none'
export type ServiceClass = 'storage' | 'compute' | 'catalog' | 'governance' | 'streaming' | 'source' | 'platform' | 'consumer' | 'agent' | 'ai-infra' | 'gate'

export interface DataSource {
  id: string
  name: string
  category: SourceCategory
  ingestion: IngestionMethod
  /** Raw daily volume in GB. Single source of truth for all volume figures. */
  dailyGB: number
  /** Fraction of this source routed to the SIEM (premium tier). */
  siemFraction: number
  /** Fraction retained as raw copy in the landing zone after dedup/drop. */
  retainFraction: number
  compressionRatio: number
  status: HealthStatus
  owner: string
  eventCategory: string
  detectionCritical: boolean
  ocsf: OcsfStatus
  latency: LatencyClass
  retention: string
  quality: number
  policyVersion: string
  lastUpdated: string
  destinations: string[]
  /** Architecture node ids that make up this source's path. */
  pathNodeIds: string[]
}

export interface TelemetryEvent {
  id: string
  sourceId: string
  type: string
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical'
  summary: string
  detectionCritical: boolean
  ts: number
}

export interface ArchitectureNode {
  id: string
  label: string
  layer: Layer
  kind: ServiceClass
  iconKey: string
  position: { x: number; y: number }
  subtitle?: string
  responsibility: string
  technology: string
  /** Optional link to a data source id. */
  sourceId?: string
  /** AWS resources associated. */
  awsResources: string[]
  classification: string
  retention: string
  latency: string
  /** Which cost-model line this component contributes to, and its share of that line (illustrative). */
  costGroup: CostGroup
  costShare: number
  security: string[]
  optional?: boolean
  width?: number
}

export interface DataFlowEdge {
  id: string
  source: string
  target: string
  sourceHandle: string
  targetHandle: string
  path: FlowPath
  flowKind: FlowKind
  label?: string
  dataType: string
  format: string
  routingCondition: string
  latencyCategory: string
  destination: string
  /** Share of total raw daily GB carried; resolved against derived volumes. */
  volume: 'all' | 'siem' | 'lake' | 'silver' | 'gold' | 'critical' | 'quarantine' | 'archive' | 'none' | { sourceId: string }
    | { dest: string }
  optional?: boolean
}

export type PolicyState = 'draft' | 'review' | 'approved' | 'deployed' | 'rejected'

export interface RoutingPolicy {
  id: string
  sourceId: string
  eventType: string
  filter: string
  destinations: string[]
  retainRaw: boolean
  transformation: string
  latency: LatencyClass
  state: PolicyState
  version: string
  detectionDependency: string
  /** Fraction of the source's volume this policy routes to the primary destination. */
  siemFraction: number
}

export type RecommendationKind = 'usage' | 'ocsf' | 'duplicates' | 'schema' | 'retention' | 'siem'
export type ApprovalStep = 'recommended' | 'simulated' | 'validated' | 'approved' | 'deployed' | 'rejected'

export interface AgentRecommendation {
  id: string
  agentId: string
  kind: RecommendationKind
  title: string
  sourceId: string
  evidence: string[]
  proposedChange: string
  limitations: string[]
  estimatedSavingsUSD: number
  detectionDependencies: string
  step: ApprovalStep
  confidence: number
  /** Whether the item is an AI recommendation or a validated, approved policy. */
  validated: boolean
}

export interface Agent {
  id: string
  name: string
  responsibility: string
  status: 'idle' | 'running' | 'waiting-approval' | 'attention'
  inputs: string[]
  awsResources: string[]
  lastExecution: string
  findings: number
  estimatedImpact: string
}

export interface StorageTier {
  id: 'hot' | 'warm' | 'ia' | 'cold' | 'archive'
  name: string
  service: string
  pricePerGBMonth: number
  retrieval: string
  defaultDays: number
  color: string
}

export interface CostInputs {
  tbPerDay: number
  compression: number
  siemPct: number
  growthPct: number
  retentionDays: number
  siemPricePerGB: number
  criblPricePerGB: number
  agentSiemReductionPct: number
}

export interface CostLine {
  siem: number
  cribl: number
  compute: number
  storage: number
  query: number
  ai: number
  transfer: number
}

export interface CostModel {
  id: 'siem' | 'lake' | 'securitylake' | 'icdf'
  name: string
  perYear: CostLine[]
  annual: number
  tco3: number
  siemGBPerDay: number
  storedTB: number
}

export interface Integration {
  id: string
  name: string
  direction: 'inbound' | 'outbound' | 'bidirectional'
  type: 'Source' | 'Destination' | 'Automation' | 'Analytics' | 'Platform'
  protocol: string
  status: HealthStatus
  path: FlowPath | 'n/a'
  backendAdapter: string
  description: string
  nodeId?: string
}

export interface SimStep {
  id: string
  title: string
  description: string
  nodeIds: string[]
  edgeIds: string[]
  durationMs: number
  /** Optional queue-depth effect (0-100) from..to across the step. */
  queuePct?: [number, number]
  tone?: 'normal' | 'warn' | 'ok' | 'ai'
  /** Node ids rendered as unavailable during this step. */
  down?: string[]
}

export interface SimulationScenario {
  id: string
  code: string
  name: string
  summary: string
  defaultSourceId: string
  steps: SimStep[]
}

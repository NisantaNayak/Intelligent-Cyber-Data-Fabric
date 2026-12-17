import type { DataSource, HealthStatus, IngestionMethod, LatencyClass, OcsfStatus, SourceCategory } from '@/types'

export const CATEGORIES: SourceCategory[] = [
  'Endpoint security',
  'Network security',
  'Identity security',
  'Cloud security',
  'Vulnerability management',
  'Asset and business context',
  'Application telemetry',
]

export const CATEGORY_COLOR: Record<SourceCategory, string> = {
  'Endpoint security': '#2dd4bf',
  'Network security': '#22d3ee',
  'Identity security': '#60a5fa',
  'Cloud security': '#818cf8',
  'Vulnerability management': '#fbbf24',
  'Asset and business context': '#4ade80',
  'Application telemetry': '#f472b6',
}

type Row = [
  id: string, name: string, cat: SourceCategory, ing: IngestionMethod, gb: number, siem: number, retain: number,
  comp: number, status: HealthStatus, owner: string, evt: string, crit: boolean, ocsf: OcsfStatus,
  lat: LatencyClass, ret: string, q: number, pv: string, upd: string, dests: string[],
]

const RT: LatencyClass = 'Real-time (<5s)'
const NRT: LatencyClass = 'Near-real-time (<5m)'
const B: LatencyClass = 'Batch (hours)'

const rows: Row[] = [
  ['crowdstrike', 'CrowdStrike', 'Endpoint security', 'Streaming', 620, 0.5, 1, 3.2, 'healthy', 'Endpoint Security Eng.', 'EDR detections & process telemetry', true, 'Mapped', RT, '365d raw / 90d SIEM', 94, 'v2.4', '2 h ago', ['c-csngsiem', 'c-splunk', 'z-bronze']],
  ['paloalto', 'Palo Alto', 'Network security', 'Syslog', 1450, 0.11, 0.97, 4.1, 'healthy', 'Network Security Ops', 'Firewall traffic, threat & URL logs', true, 'Mapped', NRT, '365d raw / 30d SIEM', 89, 'v3.1', '35 min ago', ['c-splunk', 'z-bronze']],
  ['okta', 'Okta', 'Identity security', 'REST API', 180, 0.5, 1, 3.0, 'healthy', 'IAM Platform', 'Authentication & policy events', true, 'Mapped', RT, '365d raw / 90d SIEM', 96, 'v1.8', '1 h ago', ['c-splunk', 'c-csngsiem', 'z-bronze']],
  ['ad', 'Active Directory', 'Identity security', 'Syslog', 310, 0.15, 1, 3.4, 'healthy', 'Directory Services', 'Windows security & directory events', true, 'Partial', NRT, '365d raw / 60d SIEM', 87, 'v2.2', '3 h ago', ['c-splunk', 'z-bronze']],
  ['qualys', 'Qualys', 'Vulnerability management', 'Batch', 90, 0.05, 1, 5.0, 'healthy', 'Vulnerability Mgmt', 'Scan results & host detections', false, 'Mapped', B, '730d raw', 92, 'v1.3', '6 h ago', ['z-bronze', 'c-snowflake']],
  ['servicenow-src', 'ServiceNow', 'Asset and business context', 'REST API', 25, 0.2, 1, 4.5, 'healthy', 'ITSM Platform', 'Incidents, changes, CMDB deltas', false, 'Partial', B, '730d raw', 90, 'v1.1', '1 d ago', ['z-bronze', 'c-snowflake']],
  ['aws', 'AWS', 'Cloud security', 'S3', 780, 0.08, 1, 5.5, 'healthy', 'Cloud Security', 'CloudTrail, GuardDuty, VPC Flow', true, 'Mapped', NRT, '365d raw / 30d SIEM', 91, 'v2.0', '20 min ago', ['c-splunk', 'z-bronze', 'r-securitylake']],
  ['azure', 'Azure', 'Cloud security', 'Streaming', 520, 0.07, 1, 4.8, 'degraded', 'Cloud Security', 'Activity, Entra sign-in & Defender', true, 'Partial', NRT, '365d raw / 30d SIEM', 82, 'v1.9', '4 h ago', ['c-splunk', 'z-bronze']],
  ['infoblox', 'Infoblox', 'Network security', 'Syslog', 340, 0.03, 0.9, 4.4, 'healthy', 'Network Services', 'DNS queries & DHCP leases', false, 'Mapped', NRT, '365d raw', 88, 'v1.5', '2 d ago', ['z-bronze', 'c-hunting']],
  ['forescout', 'Forescout', 'Network security', 'Syslog', 150, 0.05, 1, 3.8, 'healthy', 'Network Security Ops', 'NAC device classification', false, 'Partial', B, '365d raw', 85, 'v1.2', '1 d ago', ['z-bronze', 'c-snowflake']],
  ['sccm', 'SCCM', 'Asset and business context', 'Batch', 120, 0, 1, 6.0, 'healthy', 'Endpoint Engineering', 'Software inventory & patch state', false, 'Unmapped', B, '730d raw', 79, 'v1.0', '2 d ago', ['z-bronze', 'c-snowflake']],
  ['jamf', 'JAMF', 'Asset and business context', 'REST API', 55, 0.1, 1, 5.2, 'healthy', 'Endpoint Engineering', 'macOS inventory & compliance', false, 'Partial', B, '730d raw', 86, 'v1.1', '12 h ago', ['z-bronze', 'c-snowflake']],
  ['cmdb', 'CMDB', 'Asset and business context', 'Batch', 10, 0, 1, 6.5, 'healthy', 'Enterprise Architecture', 'CI relationships & ownership', false, 'Mapped', B, '1095d raw', 95, 'v1.4', '1 d ago', ['z-bronze', 'c-snowflake', 'c-cip']],
  ['apps', 'Application telemetry', 'Application telemetry', 'Webhooks', 350, 0.04, 0.85, 3.6, 'onboarding', 'App Platform Teams', 'App audit & security events', false, 'Unmapped', NRT, '180d raw', 71, 'v0.9', '10 min ago', ['z-bronze', 'c-splunk']],
]

function buildPath(destinations: string[], ingestion: IngestionMethod): string[] {
  const ids = new Set<string>(['cribl'])
  const siem = destinations.filter((d) => d === 'c-splunk' || d === 'c-csngsiem')
  if (siem.length) {
    siem.forEach((d) => ids.add(d))
    ids.add('c-torq')
    ids.add('c-servicenow')
  }
  ids.add('z-bronze')
  ids.add('r-s3')
  ids.add('r-sqs')
  ids.add('r-lambda')
  ids.add('r-athena')
  ids.add('z-silver')
  if (destinations.includes('c-snowflake') || ingestion === 'Batch') {
    ;['r-glue', 'r-iceberg', 'z-gold', 'c-snowflake', 'c-powerbi'].forEach((i) => ids.add(i))
  }
  if (destinations.includes('c-hunting')) ids.add('c-hunting')
  if (destinations.includes('c-cip')) ids.add('c-cip')
  if (destinations.includes('r-securitylake')) ids.add('r-securitylake')
  return [...ids]
}

export const SOURCES: DataSource[] = rows.map(
  ([id, name, category, ingestion, dailyGB, siemFraction, retainFraction, compressionRatio, status, owner, eventCategory, detectionCritical, ocsf, latency, retention, quality, policyVersion, lastUpdated, destinations]) => ({
    id, name, category, ingestion, dailyGB, siemFraction, retainFraction, compressionRatio, status, owner, eventCategory,
    detectionCritical, ocsf, latency, retention, quality, policyVersion, lastUpdated, destinations,
    pathNodeIds: buildPath(destinations, ingestion),
  }),
)

export const sourceById = (id: string) => SOURCES.find((s) => s.id === id)
export const sourceNodeId = (id: string) => `src-${id}`

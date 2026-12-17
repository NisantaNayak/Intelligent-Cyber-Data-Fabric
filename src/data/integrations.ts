import type { Integration } from '@/types'
import { SOURCES, sourceNodeId } from './sources'

const sourceIntegrations: Integration[] = SOURCES.map((s) => ({
  id: `int-${s.id}`, name: s.name, direction: 'inbound', type: 'Source', protocol: s.ingestion, status: s.status,
  path: 'source', backendAdapter: `adapters/sources/${s.id}.ts`, description: s.eventCategory, nodeId: sourceNodeId(s.id),
}))

export const INTEGRATIONS: Integration[] = [
  ...sourceIntegrations,
  { id: 'int-cribl', name: 'Cribl Stream (Leader API)', direction: 'bidirectional', type: 'Platform', protocol: 'REST API', status: 'healthy', path: 'n/a', backendAdapter: 'adapters/cribl.ts', description: 'Pipeline metrics, routes, persistent queue state; policy deployment via Git.', nodeId: 'cribl' },
  { id: 'int-splunk', name: 'Splunk ES', direction: 'outbound', type: 'Destination', protocol: 'HEC (HTTPS)', status: 'healthy', path: 'hot', backendAdapter: 'adapters/splunk.ts', description: 'Detection-critical events; rule inventory for use-case discovery.', nodeId: 'c-splunk' },
  { id: 'int-csngsiem', name: 'Falcon NG-SIEM', direction: 'outbound', type: 'Destination', protocol: 'HEC-compatible', status: 'healthy', path: 'hot', backendAdapter: 'adapters/falcon-ngsiem.ts', description: 'Endpoint and identity detections.', nodeId: 'c-csngsiem' },
  { id: 'int-torq', name: 'Torq', direction: 'bidirectional', type: 'Automation', protocol: 'Webhooks / REST', status: 'healthy', path: 'hot', backendAdapter: 'adapters/torq.ts', description: 'Alert-triggered workflows with asset & vulnerability enrichment.', nodeId: 'c-torq' },
  { id: 'int-snow', name: 'ServiceNow SIR', direction: 'bidirectional', type: 'Automation', protocol: 'Table API', status: 'healthy', path: 'hot', backendAdapter: 'adapters/servicenow.ts', description: 'Security incidents and change records.', nodeId: 'c-servicenow' },
  { id: 'int-snowflake', name: 'Snowflake', direction: 'outbound', type: 'Analytics', protocol: 'Iceberg catalog integration', status: 'healthy', path: 'cold', backendAdapter: 'adapters/snowflake.ts', description: 'External Iceberg tables over Gold/Silver.', nodeId: 'c-snowflake' },
  { id: 'int-powerbi', name: 'Power BI', direction: 'outbound', type: 'Analytics', protocol: 'Snowflake connector', status: 'healthy', path: 'cold', backendAdapter: 'adapters/powerbi.ts', description: 'Executive and FinOps dashboards.', nodeId: 'c-powerbi' },
  { id: 'int-athena', name: 'Amazon Athena', direction: 'outbound', type: 'Analytics', protocol: 'AWS SDK', status: 'healthy', path: 'warm', backendAdapter: 'adapters/aws/athena.ts', description: 'Investigation and hunting queries.', nodeId: 'r-athena' },
  { id: 'int-bedrock', name: 'Amazon Bedrock', direction: 'bidirectional', type: 'Platform', protocol: 'AWS SDK', status: 'healthy', path: 'policy', backendAdapter: 'adapters/aws/bedrock.ts', description: 'Agent reasoning models.', nodeId: 'i-bedrock' },
  { id: 'int-securitylake', name: 'Amazon Security Lake', direction: 'inbound', type: 'Platform', protocol: 'OCSF Parquet (native)', status: 'onboarding', path: 'cold', backendAdapter: 'adapters/aws/security-lake.ts', description: 'Optional native AWS telemetry.', nodeId: 'r-securitylake' },
]

import {
  Activity, Archive, Bot, Box, Brain, Building2, Cloud, CloudCog, Database, DatabaseZap, Fingerprint, Gauge, GitBranch,
  HardDrive, Layers, LayoutDashboard, ListChecks, Lock, Monitor, Network, Radar, Router, Search, Server, ShieldAlert, ShieldCheck,
  Snowflake, Sparkles, Table2, Ticket, Timer, Waypoints, Workflow, Zap, Laptop, Apple, Bug, AppWindow, Globe2, type LucideIcon,
} from 'lucide-react'

/**
 * Icon registry. To use official AWS Architecture Icons, download the asset package from
 * https://aws.amazon.com/architecture/icons/ and copy SVGs to src/assets/aws/<iconKey>.svg
 * (e.g. s3.svg, glue.svg, athena.svg). They are picked up automatically and replace the fallbacks.
 */
const awsSvgs = import.meta.glob('/src/assets/aws/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export const officialAwsIcon = (key: string): string | undefined => awsSvgs[`/src/assets/aws/${key}.svg`]

export const ICONS: Record<string, { icon: LucideIcon; color: string }> = {
  crowdstrike: { icon: ShieldAlert, color: '#f87171' },
  paloalto: { icon: Router, color: '#fb923c' },
  okta: { icon: Fingerprint, color: '#60a5fa' },
  ad: { icon: Building2, color: '#60a5fa' },
  qualys: { icon: Bug, color: '#fbbf24' },
  'servicenow-src': { icon: Ticket, color: '#4ade80' },
  aws: { icon: Cloud, color: '#fb923c' },
  azure: { icon: CloudCog, color: '#38bdf8' },
  infoblox: { icon: Globe2, color: '#22d3ee' },
  forescout: { icon: Radar, color: '#22d3ee' },
  sccm: { icon: Monitor, color: '#4ade80' },
  jamf: { icon: Apple, color: '#cbd5e1' },
  cmdb: { icon: Table2, color: '#4ade80' },
  apps: { icon: AppWindow, color: '#f472b6' },
  cribl: { icon: Waypoints, color: '#fbbf24' },
  s3: { icon: HardDrive, color: '#4ade80' },
  glue: { icon: Workflow, color: '#a78bfa' },
  catalog: { icon: ListChecks, color: '#38bdf8' },
  lakeformation: { icon: Lock, color: '#f472b6' },
  athena: { icon: Search, color: '#60a5fa' },
  sqs: { icon: Layers, color: '#f472b6' },
  lambda: { icon: Zap, color: '#fb923c' },
  stepfunctions: { icon: GitBranch, color: '#f472b6' },
  eventbridge: { icon: Activity, color: '#f472b6' },
  iceberg: { icon: Snowflake, color: '#38bdf8' },
  kinesis: { icon: Timer, color: '#a78bfa' },
  securitylake: { icon: ShieldCheck, color: '#4ade80' },
  splunk: { icon: Gauge, color: '#4ade80' },
  torq: { icon: Workflow, color: '#a78bfa' },
  servicenow: { icon: Ticket, color: '#4ade80' },
  snowflake: { icon: Snowflake, color: '#38bdf8' },
  cip: { icon: Brain, color: '#2dd4bf' },
  powerbi: { icon: LayoutDashboard, color: '#fbbf24' },
  hunting: { icon: Search, color: '#f87171' },
  ai: { icon: Sparkles, color: '#a78bfa' },
  agent: { icon: Bot, color: '#a78bfa' },
  bedrock: { icon: Brain, color: '#a78bfa' },
  registry: { icon: DatabaseZap, color: '#a78bfa' },
  gate: { icon: ShieldCheck, color: '#a78bfa' },
  archive: { icon: Archive, color: '#a78bfa' },
  server: { icon: Server, color: '#94a3b8' },
  network: { icon: Network, color: '#94a3b8' },
  laptop: { icon: Laptop, color: '#94a3b8' },
  db: { icon: Database, color: '#94a3b8' },
  box: { icon: Box, color: '#94a3b8' },
}

export function NodeIcon({ iconKey, size = 16, className = '' }: { iconKey: string; size?: number; className?: string }) {
  const official = officialAwsIcon(iconKey)
  if (official) return <img src={official} width={size + 4} height={size + 4} alt="" className={className} />
  const entry = ICONS[iconKey] ?? ICONS.box
  const Icon = entry.icon
  return <Icon size={size} color={entry.color} className={className} strokeWidth={1.8} />
}

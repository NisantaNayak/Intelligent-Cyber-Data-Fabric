import { useEffect } from 'react'
import { useFabric } from '@/store/useFabric'
import type { TelemetryEvent } from '@/types'
import { SOURCES } from '@/data/sources'

/** Drives the simulation clock. Mount once at the app root. */
export function useSimulationClock() {
  const status = useFabric((s) => s.sim.status)
  useEffect(() => {
    if (status !== 'running') return
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      useFabric.getState().simTick(now - last)
      last = now
    }, 100)
    return () => window.clearInterval(id)
  }, [status])
}

const TEMPLATES: Record<string, [string, TelemetryEvent['severity'], boolean][]> = {
  crowdstrike: [['Suspicious PowerShell child of WINWORD.EXE', 'high', true], ['Process rollup', 'info', false]],
  paloalto: [['THREAT: C2 beacon to sinkholed domain', 'high', true], ['TRAFFIC allow 443 → cdn', 'info', false], ['TRAFFIC deny untrust → 3389', 'medium', true]],
  okta: [['MFA push denied ×5 for svc account', 'medium', true], ['user.session.start', 'info', false]],
  ad: [['4672 special privileges assigned', 'medium', true], ['4624 logon type 3', 'info', false]],
  aws: [['GuardDuty: UnauthorizedAccess:IAMUser', 'high', true], ['VPC Flow ACCEPT', 'info', false]],
  azure: [['Risky sign-in (impossible travel)', 'medium', true], ['Activity: resource write', 'info', false]],
  infoblox: [['RPZ hit: newly registered domain', 'low', true], ['DNS A query', 'info', false]],
  apps: [['admin.grant to external user', 'medium', true], ['app.audit login', 'info', false]],
}

/** Synthetic, fictional telemetry generator used by the Live Data Flow event stream. */
export function generateEvent(sourceId?: string): TelemetryEvent {
  const pool = SOURCES.filter((s) => TEMPLATES[s.id])
  const src = sourceId && TEMPLATES[sourceId] ? SOURCES.find((s) => s.id === sourceId)! : pool[Math.floor(Math.random() * pool.length)]
  const t = TEMPLATES[src.id][Math.floor(Math.random() * TEMPLATES[src.id].length)]
  return {
    id: Math.random().toString(36).slice(2, 10),
    sourceId: src.id,
    type: src.eventCategory,
    summary: t[0],
    severity: t[1],
    detectionCritical: t[2],
    ts: Date.now(),
  }
}

import type { Agent, AgentRecommendation, DataSource, Integration, RoutingPolicy } from '@/types'
import { SOURCES } from '@/data/sources'
import { POLICIES } from '@/data/policies'
import { AGENTS, RECOMMENDATIONS } from '@/data/agents'
import { INTEGRATIONS } from '@/data/integrations'

/**
 * Backend contract for ICDF. The UI depends only on this interface.
 * Swap `mockApi` for `httpApi` (or your own adapter) to connect real systems:
 *   - getSources       → Cribl Leader API (sources + metrics) joined with the metadata registry
 *   - getPolicies      → Git-backed Cribl route/pipeline config
 *   - getRecommendations / getAgents → agent results stored in DynamoDB via API Gateway
 *   - submitPolicyTransition → Step Functions approval workflow
 */
export interface FabricApi {
  getSources(): Promise<DataSource[]>
  getPolicies(): Promise<RoutingPolicy[]>
  getRecommendations(): Promise<AgentRecommendation[]>
  getAgents(): Promise<Agent[]>
  getIntegrations(): Promise<Integration[]>
  testIntegration(id: string): Promise<{ ok: boolean; latencyMs: number; message: string }>
  submitPolicyTransition(policyId: string, toState: string): Promise<{ accepted: boolean }>
}

const delay = <T,>(v: T, ms = 120) => new Promise<T>((r) => setTimeout(() => r(v), ms))

export const mockApi: FabricApi = {
  getSources: () => delay(SOURCES),
  getPolicies: () => delay(POLICIES),
  getRecommendations: () => delay(RECOMMENDATIONS),
  getAgents: () => delay(AGENTS),
  getIntegrations: () => delay(INTEGRATIONS),
  testIntegration: (id) => {
    const i = INTEGRATIONS.find((x) => x.id === id)
    const ok = i?.status !== 'down'
    return delay({ ok, latencyMs: Math.round(40 + Math.random() * 180), message: ok ? 'Simulated handshake succeeded' : 'Simulated endpoint unreachable' }, 600)
  },
  submitPolicyTransition: () => delay({ accepted: true }),
}

/** Skeleton HTTP adapter. Set VITE_API_BASE_URL and VITE_USE_MOCK=false to enable. */
export function httpApi(baseUrl: string): FabricApi {
  const get = async <T,>(path: string): Promise<T> => {
    const res = await fetch(`${baseUrl}${path}`, { credentials: 'include' })
    if (!res.ok) throw new Error(`${path} → ${res.status}`)
    return res.json() as Promise<T>
  }
  const post = async <T,>(path: string, body: unknown): Promise<T> => {
    const res = await fetch(`${baseUrl}${path}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (!res.ok) throw new Error(`${path} → ${res.status}`)
    return res.json() as Promise<T>
  }
  return {
    getSources: () => get('/sources'),
    getPolicies: () => get('/policies'),
    getRecommendations: () => get('/recommendations'),
    getAgents: () => get('/agents'),
    getIntegrations: () => get('/integrations'),
    testIntegration: (id) => post(`/integrations/${id}/test`, {}),
    submitPolicyTransition: (policyId, toState) => post(`/policies/${policyId}/transition`, { toState }),
  }
}

const useMock = import.meta.env.VITE_USE_MOCK !== 'false' || !import.meta.env.VITE_API_BASE_URL
export const api: FabricApi = useMock ? mockApi : httpApi(import.meta.env.VITE_API_BASE_URL as string)
export const API_MODE = useMock ? 'mock' : 'http'

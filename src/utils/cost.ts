import type { ArchitectureNode, CostInputs, CostLine, CostModel } from '@/types'
import { SIEM_PCT, TOTAL_RAW_GB, AVG_COMPRESSION } from '@/data/derived'
import { STORAGE_TIERS } from '@/data/storage'

/**
 * Illustrative cost model. Every rate below is an assumption, not a quote.
 * Replace with negotiated / verified pricing before using figures for decisions.
 */
export const RATES = {
  computePerTB: 6, // Glue/Lambda/SQS processing per raw TB
  athenaPerTBScanned: 5,
  scanFractionOfHot: 0.25, // monthly scanned share of the first 90 days of compressed data
  aiBaseMonthly: 4000,
  aiPerGB: 0.002,
  transferPerGB: 0.01,
  siemArchivePerGBMonth: 0.03,
  securityLakeNormalizePerGB: 0.05,
  securityLakeAwsShare: 0.4,
  normalizedCopyFactor: 0.5,
  dedupReduction: 0.05,
  icebergQuerySavings: 0.2,
}

export const DEFAULT_COST_INPUTS: CostInputs = {
  tbPerDay: Math.round(TOTAL_RAW_GB / 100) / 10,
  compression: 3,
  siemPct: Math.round(SIEM_PCT),
  growthPct: 20,
  retentionDays: 365,
  siemPricePerGB: 0.75,
  criblPricePerGB: 0.03,
  agentSiemReductionPct: 20,
}

export const CRIBL_DEFAULT_COMPRESSION = AVG_COMPRESSION

const price = (id: string) => STORAGE_TIERS.find((t) => t.id === id)!.pricePerGBMonth

/** Days resident in each tier for a given retention, under tiered lifecycle defaults. */
export function tierDays(retention: number, tiered: boolean, overrides?: Partial<Record<string, number>>) {
  const plan = tiered
    ? (['warm', 'ia', 'cold', 'archive'] as const).map((id) => ({ id, days: overrides?.[id] ?? STORAGE_TIERS.find((t) => t.id === id)!.defaultDays }))
    : [{ id: 'warm' as const, days: 90 }, { id: 'ia' as const, days: Infinity }]
  let left = retention
  const out: Record<string, number> = { warm: 0, ia: 0, cold: 0, archive: 0 }
  plan.forEach((p, i) => {
    const d = i === plan.length - 1 ? left : Math.min(left, p.days)
    out[p.id] += Math.max(0, d)
    left -= d
  })
  return out
}

function storageAnnual(dailyGB: number, i: CostInputs, tiered: boolean) {
  const compressed = dailyGB / i.compression
  const days = tierDays(i.retentionDays, tiered)
  const raw = Object.entries(days).reduce((a, [id, d]) => a + compressed * d * price(id), 0)
  const normalized = compressed * RATES.normalizedCopyFactor * Math.min(i.retentionDays, 180) * price('warm')
  return (raw + normalized) * 12
}

const storedTB = (dailyGB: number, i: CostInputs) => (dailyGB / i.compression) * i.retentionDays / 1000

function queryAnnual(dailyGB: number, i: CostInputs) {
  const hotTB = ((dailyGB / i.compression) * Math.min(i.retentionDays, 90)) / 1000
  return hotTB * RATES.scanFractionOfHot * RATES.athenaPerTBScanned * 12
}

const sum = (l: CostLine) => l.siem + l.cribl + l.compute + l.storage + l.query + l.ai + l.transfer

export function computeCostModels(i: CostInputs): CostModel[] {
  const years = [0, 1, 2].map((y) => i.tbPerDay * 1000 * Math.pow(1 + i.growthPct / 100, y))
  const siemShare = i.siemPct / 100
  const icdfSiemShare = siemShare * (1 - i.agentSiemReductionPct / 100)

  const build = (id: CostModel['id'], name: string, fn: (gb: number) => CostLine, siemGB: number, dedup = 0): CostModel => {
    const perYear = years.map(fn)
    return { id, name, perYear, annual: sum(perYear[0]), tco3: perYear.reduce((a, l) => a + sum(l), 0), siemGBPerDay: siemGB, storedTB: storedTB(years[0] * (1 - dedup), i) }
  }

  return [
    build('siem', 'Traditional SIEM-centric', (gb) => ({
      siem: gb * 365 * i.siemPricePerGB,
      cribl: 0,
      compute: 0,
      storage: (gb / i.compression) * Math.max(0, i.retentionDays - 90) * RATES.siemArchivePerGBMonth * 12,
      query: 0,
      ai: 0,
      transfer: gb * 365 * RATES.transferPerGB,
    }), years[0]),
    build('lake', 'Cribl + AWS Cyber Data Lake', (gb) => ({
      siem: gb * siemShare * 365 * i.siemPricePerGB,
      cribl: gb * 365 * i.criblPricePerGB,
      compute: (gb / 1000) * 365 * RATES.computePerTB,
      storage: storageAnnual(gb, i, false),
      query: queryAnnual(gb, i),
      ai: 0,
      transfer: gb * 365 * RATES.transferPerGB,
    }), years[0] * siemShare),
    build('securitylake', 'Cribl + Amazon Security Lake', (gb) => ({
      siem: gb * siemShare * 365 * i.siemPricePerGB,
      cribl: gb * 365 * i.criblPricePerGB,
      compute: (gb / 1000) * 365 * RATES.computePerTB * 0.6 + gb * RATES.securityLakeAwsShare * 365 * RATES.securityLakeNormalizePerGB,
      storage: storageAnnual(gb, i, true),
      query: queryAnnual(gb, i),
      ai: 0,
      transfer: gb * 365 * RATES.transferPerGB,
    }), years[0] * siemShare),
    build('icdf', 'Intelligent Cyber Data Fabric', (gb) => {
      const g = gb * (1 - RATES.dedupReduction)
      return {
        siem: gb * icdfSiemShare * 365 * i.siemPricePerGB,
        cribl: gb * 365 * i.criblPricePerGB,
        compute: (g / 1000) * 365 * RATES.computePerTB,
        storage: storageAnnual(g, i, true),
        query: queryAnnual(g, i) * (1 - RATES.icebergQuerySavings),
        ai: (RATES.aiBaseMonthly * 12) + gb * 365 * RATES.aiPerGB,
        transfer: gb * 365 * RATES.transferPerGB,
      }
    }, years[0] * icdfSiemShare, RATES.dedupReduction),
  ]
}

export const lineTotal = sum

/** Monthly illustrative cost attributed to an architecture node, from the ICDF model at default inputs. */
export function nodeMonthlyCost(node: ArchitectureNode, model: CostModel): number {
  const y1 = model.perYear[0]
  switch (node.costGroup) {
    case 'transfer':
      return (y1.transfer * (node.costShare / TOTAL_RAW_GB)) / 12
    case 'none':
      return 0
    default:
      return (y1[node.costGroup] * node.costShare) / 12
  }
}

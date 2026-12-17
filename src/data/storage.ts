import type { StorageTier } from '@/types'

/** Illustrative list prices (USD per GB-month, us-east-1 style). Verify against current AWS pricing before use. */
export const STORAGE_TIERS: StorageTier[] = [
  { id: 'hot', name: 'Hot · SIEM', service: 'Active SIEM indexes', pricePerGBMonth: 0, retrieval: 'Immediate (search)', defaultDays: 30, color: '#f87171' },
  { id: 'warm', name: 'Warm', service: 'S3 Standard', pricePerGBMonth: 0.023, retrieval: 'Immediate (Athena)', defaultDays: 30, color: '#60a5fa' },
  { id: 'ia', name: 'Infrequent access', service: 'S3 Standard-IA', pricePerGBMonth: 0.0125, retrieval: 'Immediate · per-GB retrieval fee', defaultDays: 60, color: '#2dd4bf' },
  { id: 'cold', name: 'Cold', service: 'Glacier Instant Retrieval', pricePerGBMonth: 0.004, retrieval: 'Milliseconds · higher retrieval fee', defaultDays: 90, color: '#4ade80' },
  { id: 'archive', name: 'Archive', service: 'Glacier Flexible / Deep Archive', pricePerGBMonth: 0.00099, retrieval: 'Restore 3–48 h before replay', defaultDays: 185, color: '#a78bfa' },
]

export const DATA_CLASSES = [
  { id: 'raw', name: 'Raw (Bronze)', color: '#2dd4bf' },
  { id: 'normalized', name: 'Normalized (Silver)', color: '#60a5fa' },
  { id: 'curated', name: 'Curated (Gold)', color: '#fbbf24' },
  { id: 'archived', name: 'Archived', color: '#a78bfa' },
  { id: 'quarantine', name: 'Quarantined', color: '#f87171' },
] as const

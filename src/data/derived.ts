import { SOURCES } from './sources'

/** All volume figures shown anywhere in the app derive from SOURCES via these helpers. */
export const TOTAL_RAW_GB = SOURCES.reduce((a, s) => a + s.dailyGB, 0)
export const SIEM_GB = SOURCES.reduce((a, s) => a + s.dailyGB * s.siemFraction, 0)
export const BRONZE_GB = SOURCES.reduce((a, s) => a + s.dailyGB * s.retainFraction, 0)
export const CRITICAL_GB = SOURCES.filter((s) => s.detectionCritical).reduce((a, s) => a + s.dailyGB, 0)
export const AVG_COMPRESSION = SOURCES.reduce((a, s) => a + s.dailyGB * s.compressionRatio, 0) / TOTAL_RAW_GB
export const SILVER_GB = BRONZE_GB * 0.72
export const GOLD_GB = SILVER_GB * 0.18
export const ARCHIVE_GB = BRONZE_GB * 0.35
export const QUARANTINE_GB = TOTAL_RAW_GB * 0.006
export const SIEM_PCT = (SIEM_GB / TOTAL_RAW_GB) * 100

export const fmtGB = (gb: number) =>
  gb >= 1000 ? `${(gb / 1000).toFixed(gb >= 10000 ? 0 : 2)} TB` : gb >= 10 ? `${Math.round(gb)} GB` : `${gb.toFixed(1)} GB`

export const fmtUSD = (n: number) =>
  Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : Math.abs(n) >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${Math.round(n)}`

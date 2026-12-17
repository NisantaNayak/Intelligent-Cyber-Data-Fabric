import clsx from 'clsx'
import type { ReactNode } from 'react'
import { Info } from 'lucide-react'
import type { HealthStatus } from '@/types'

export const cx = clsx

type Tone = 'teal' | 'ai' | 'store' | 'amber' | 'crit' | 'warm' | 'muted'
const TONE: Record<Tone, string> = {
  teal: 'bg-teal/10 text-teal border-teal/30',
  ai: 'bg-ai/10 text-ai border-ai/30',
  store: 'bg-store/10 text-store border-store/30',
  amber: 'bg-amber/10 text-amber border-amber/30',
  crit: 'bg-crit/10 text-crit border-crit/30',
  warm: 'bg-warm/10 text-warm border-warm/30',
  muted: 'bg-raised text-muted border-line',
}

export function Badge({ tone = 'muted', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium leading-none whitespace-nowrap', TONE[tone], className)}>{children}</span>
}

const HEALTH: Record<HealthStatus, [string, string]> = {
  healthy: ['bg-store', 'Healthy'],
  degraded: ['bg-amber', 'Degraded'],
  down: ['bg-crit', 'Down'],
  onboarding: ['bg-warm', 'Onboarding'],
}
export function StatusDot({ status, label = false }: { status: HealthStatus; label?: boolean }) {
  const [c, t] = HEALTH[status]
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-muted" title={t}>
      <span className={cx('h-1.5 w-1.5 rounded-full', c, status !== 'healthy' && 'pulse')} />
      {label && t}
    </span>
  )
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: Tone }) {
  return (
    <div className="card px-4 py-3">
      <div className="label">{label}</div>
      <div className={cx('mt-1 text-xl font-semibold tabular-nums', tone && `text-${tone}`)}>{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-muted">{sub}</div>}
    </div>
  )
}

export function Slider({ label, value, min, max, step = 1, onChange, format }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  return (
    <label className="block">
      <div className="flex justify-between text-xs">
        <span className="text-muted">{label}</span>
        <span className="font-mono font-medium tabular-nums">{format ? format(value) : value}</span>
      </div>
      <input type="range" className="mt-1.5 w-full accent-[rgb(var(--teal))]" value={value} min={min} max={max} step={step} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
    </label>
  )
}

export function Segmented<T extends string>({ value, options, onChange, size = 'sm' }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; size?: 'sm' | 'md' }) {
  return (
    <div className="inline-flex rounded-md border border-line bg-raised p-0.5" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx('rounded px-2.5 font-medium transition-colors', size === 'sm' ? 'py-1 text-xs' : 'py-1.5 text-sm', value === o.value ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label, color }: { checked: boolean; onChange: () => void; label: ReactNode; color?: string }) {
  return (
    <button onClick={onChange} role="switch" aria-checked={checked} className={cx('btn', !checked && 'opacity-50')}>
      <span className="h-2 w-2 rounded-full" style={{ background: checked ? color ?? 'rgb(var(--teal))' : 'transparent', border: `1.5px solid ${color ?? 'rgb(var(--teal))'}` }} />
      {label}
    </button>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Disclaimer({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-md border border-amber/30 bg-amber/5 px-3 py-2 text-[11px] text-amber">
      <Info size={13} className="mt-px shrink-0" />
      <span>{children}</span>
    </div>
  )
}

export function Section({ title, children, right, className }: { title: string; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={cx('card p-4', className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

export function KV({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-1 text-xs">
      <span className="text-muted">{k}</span>
      <span className="text-right font-medium">{v}</span>
    </div>
  )
}

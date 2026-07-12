// VendorSync-base component kit + retro accent layer.
// Standard chrome = card-apple / btn-apple / input-apple (white, soft, Apple-clean).
// Retro shows up ONLY in: btn-retro (high-stakes actions), LED nameplate badges,
// and the segmented toggle. Status mapping: success / warning / danger.
import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle, ArrowDown, ArrowUp, ChevronLeft, ChevronRight,
  ChevronsUpDown, Inbox, Search, X,
} from 'lucide-react'
import { motion } from 'framer-motion'

/* ---------- Status → base-palette mapping ---------- */

const STATUS_TONES = {
  'Available': 'success', 'Completed': 'success', 'Closed': 'success',
  'On Trip': 'warning', 'Dispatched': 'warning', 'In Shop': 'warning',
  'Active': 'warning', 'Draft': 'neutral',
  'Suspended': 'danger', 'Cancelled': 'danger',
  'Retired': 'neutral', 'Off Duty': 'neutral',
}

const TONE_DOT = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  neutral: 'bg-slate-400',
}

// Active states get the pulsing LED
const PULSING = new Set(['On Trip', 'Dispatched'])

/* Retro LED nameplate: hard 2px frame, mono uppercase, colored dot. */
export function Badge({ value }) {
  const tone = STATUS_TONES[value] || 'neutral'
  return (
    <span className="badge-retro">
      <span className={`size-1.5 rounded-full ${TONE_DOT[tone]} ${PULSING.has(value) ? 'animate-pulse' : ''}`} />
      {value}
    </span>
  )
}

// Low → success · Medium → warning · High → danger
export function RiskBadge({ label, score }) {
  if (!label) return <span className="text-xs text-slate-400">—</span>
  const tone = label === 'High' ? 'danger' : label === 'Medium' ? 'warning' : 'success'
  return (
    <span className="badge-retro">
      <span className={`size-1.5 rounded-full ${TONE_DOT[tone]} ${label === 'High' ? 'animate-pulse' : ''}`} />
      {label}{score != null && <span className="text-slate-400">{Math.round(score * 100)}%</span>}
    </span>
  )
}

/* ---------- Animated counter ---------- */

const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function AnimatedNumber({ value, format = (n) => Math.round(n).toLocaleString(), duration = 600, delay = 0 }) {
  const target = Number(value) || 0
  const [display, setDisplay] = useState(() => (reducedMotion() ? target : 0))
  useEffect(() => {
    if (reducedMotion()) { setDisplay(target); return }
    let raf
    // Stagger the tick-up start per card — the cascade is the reveal moment
    const timer = setTimeout(() => {
      const start = performance.now()
      const tick = (now) => {
        const p = Math.min(1, (now - start) / duration)
        setDisplay(target * (1 - Math.pow(1 - p, 3)))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }, delay)
    return () => { clearTimeout(timer); cancelAnimationFrame(raf) }
  }, [target, duration, delay])
  return <>{format(display)}</>
}

/* ---------- Surfaces ---------- */

export function Card({ title, subtitle, action, children, className = '', pad = true }) {
  return (
    <section className={`card-apple !p-0 overflow-hidden ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
          <div>
            <h2 className="text-sm font-black uppercase italic tracking-tight text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={pad ? 'p-6' : ''}>{children}</div>
    </section>
  )
}

/* VendorSync KPI card: icon chip, trend slot, italic label, font-black value.
   Staggers in via framer-motion (index prop drives the delay). */
export function StatCard({ icon: Icon, label, value, sub, index = 0, loading }) {
  if (loading) {
    return <div className="h-36 animate-pulse rounded-xl bg-slate-50" />
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.07 }}
      className="card-apple group relative overflow-hidden border-slate-50 bg-white !p-6 transition-all
                 hover:-translate-y-0.5 hover:border-slate-300"
    >
      <div className="mb-4 flex items-start justify-between">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-50 text-slate-900 transition-all group-hover:bg-slate-900 group-hover:text-white">
          {Icon && <Icon size={18} />}
        </div>
      </div>
      <div className="text-[10px] font-black uppercase italic tracking-widest text-slate-400">{label}</div>
      {/* The value must dominate the card — labels whisper, metrics shout */}
      <div className="mt-1 text-4xl font-black tracking-tighter text-slate-900">{value}</div>
      {sub && <div className="mt-1.5 text-[10px] font-bold uppercase italic tracking-widest text-slate-400">{sub}</div>}
    </motion.div>
  )
}

/* ---------- Buttons ---------- */

export function Button({ children, variant = 'primary', size = 'md', className = '', ...props }) {
  const map = {
    primary: 'btn-apple-primary',
    ghost: 'btn-apple-secondary',
    danger: 'btn-apple bg-danger text-white hover:bg-red-600 shadow-sm',
    success: 'btn-apple bg-success text-white hover:bg-emerald-600 shadow-sm',
    retro: 'btn-retro',
    'retro-gold': 'btn-retro-gold',
    'retro-ghost': 'btn-retro-ghost',
  }
  const sizeCls = size === 'sm'
    ? (variant.startsWith('retro') ? '!px-3 !py-1.5 !text-[10px]' : '!px-2.5 !py-1 !text-xs')
    : ''
  return (
    <button className={`${map[variant]} ${sizeCls} ${className}`} {...props}>
      {children}
    </button>
  )
}

/* ---------- Forms ---------- */

export function Field({ label, hint, children }) {
  return (
    <label className="mb-4 block">
      <span className="mb-1.5 block text-[13px] font-semibold text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  )
}

export const inputCls = 'input-apple'

/* Retro segmented toggle — hard-bordered group, active tab pressed in. */
export function SegmentedToggle({ options, value, onChange, label }) {
  return (
    <div className="seg-retro" role="group" aria-label={label}>
      {options.map((opt) => (
        <button key={opt.value ?? opt} type="button"
                className={`seg-retro-item ${(opt.value ?? opt) === value ? 'seg-retro-active' : ''}`}
                aria-pressed={(opt.value ?? opt) === value}
                onClick={() => onChange(opt.value ?? opt)}>
          {opt.label ?? opt}
        </button>
      ))}
    </div>
  )
}

/* ---------- Overlays ---------- */

export function Modal({ title, subtitle, onClose, children, wide = false }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-[2px]"
         onClick={onClose}>
      <div
        role="dialog" aria-modal="true"
        className={`fade-up w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-white shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="text-sm font-black uppercase italic tracking-tight text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Close"
                  className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-900">
            <X size={16} />
          </button>
        </header>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}

export function Drawer({ title, onClose, children }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-[2px]" onClick={onClose}>
      <aside
        className="absolute right-0 top-0 h-full w-full max-w-md overflow-y-auto border-l border-border bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-white px-6 py-4">
          <h2 className="text-sm font-black uppercase italic tracking-tight text-slate-900">{title}</h2>
          <button onClick={onClose} aria-label="Close"
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900">
            <X size={16} />
          </button>
        </header>
        <div className="p-6">{children}</div>
      </aside>
    </div>
  )
}

/* ---------- Feedback ---------- */

export function ErrorBanner({ message, onDismiss }) {
  if (!message) return null
  return (
    <div role="alert"
         className="mb-4 flex items-start gap-2.5 rounded-lg border-2 border-danger/60 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">
      <AlertCircle size={15} className="mt-0.5 shrink-0" />
      <span className="flex-1"><span className="font-mono text-[11px] font-black uppercase tracking-widest">Rejected:</span> {message}</span>
      {onDismiss && (
        <button onClick={onDismiss} aria-label="Dismiss" className="text-red-300 hover:text-red-700">
          <X size={14} />
        </button>
      )}
    </div>
  )
}

export function Avatar({ name, size = 'md' }) {
  const initials = (name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  const cls = size === 'sm' ? 'size-6 text-[10px]' : 'size-8 text-xs'
  return (
    <span className={`inline-flex ${cls} shrink-0 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-700`}>
      {initials}
    </span>
  )
}

export function ProgressBar({ value, tone = 'black', className = '' }) {
  const color = tone === 'danger' || tone === 'red' ? 'bg-danger'
    : tone === 'warning' || tone === 'gold' || tone === 'amber' ? 'bg-warning'
    : tone === 'success' || tone === 'cyan' || tone === 'emerald' ? 'bg-success'
    : 'bg-slate-900'
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-slate-100 ${className}`}>
      <div className={`h-full rounded-full ${color} transition-all duration-500`}
           style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, hint }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <span className="flex size-10 items-center justify-center rounded-xl bg-slate-50 text-slate-400">
        <Icon size={18} />
      </span>
      <p className="mt-3 text-sm font-semibold text-slate-600">{title}</p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  )
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="space-y-2.5 p-6">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-9 w-full animate-pulse rounded-lg bg-slate-50" />
      ))}
    </div>
  )
}

/* ---------- DataTable ---------- */

export function DataTable({
  columns, data, loading = false,
  searchKeys = [], searchPlaceholder = 'Search…',
  pageSize = 10, toolbar, onRowClick,
  emptyTitle = 'Nothing here yet', emptyHint, rowKey = 'id',
}) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(null)
  const [page, setPage] = useState(0)

  const filtered = useMemo(() => {
    let rows = data
    if (query && searchKeys.length) {
      const q = query.toLowerCase()
      rows = rows.filter((r) =>
        searchKeys.some((k) => {
          const v = k.split('.').reduce((o, part) => o?.[part], r)
          return v != null && String(v).toLowerCase().includes(q)
        })
      )
    }
    if (sort) {
      const col = columns.find((c) => c.key === sort.key)
      const val = (r) => (col?.sortValue ? col.sortValue(r) : r[sort.key])
      rows = [...rows].sort((a, b) => {
        const av = val(a), bv = val(b)
        if (av == null) return 1
        if (bv == null) return -1
        const cmp = typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv))
        return sort.dir === 'asc' ? cmp : -cmp
      })
    }
    return rows
  }, [data, query, sort, columns, searchKeys])

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, pages - 1)
  const pageRows = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize)

  function toggleSort(col) {
    if (!col.sortable) return
    setSort((s) =>
      s?.key !== col.key ? { key: col.key, dir: 'asc' }
        : s.dir === 'asc' ? { key: col.key, dir: 'desc' }
        : null
    )
  }

  return (
    <div>
      {(searchKeys.length > 0 || toolbar) && (
        <div className="flex flex-wrap items-center gap-2.5 border-b border-border px-6 py-3">
          {searchKeys.length > 0 && (
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="input-apple !h-8 w-56 !pl-9 !text-xs"
                placeholder={searchPlaceholder}
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(0) }}
              />
            </div>
          )}
          {toolbar}
          <span className="ml-auto text-[10px] font-black uppercase tracking-widest text-slate-400">
            {filtered.length} {filtered.length === 1 ? 'record' : 'records'}
          </span>
        </div>
      )}

      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState title={emptyTitle} hint={emptyHint} />
      ) : (
        <>
          <div className="max-h-[560px] overflow-auto">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-50 text-left text-[10px] font-black uppercase tracking-widest text-slate-400">
                  {columns.map((c) => (
                    <th key={c.key}
                        className={`whitespace-nowrap px-4 py-3 ${c.align === 'right' ? 'text-right' : ''} ${c.sortable ? 'cursor-pointer select-none hover:text-slate-900' : ''}`}
                        onClick={() => toggleSort(c)}
                        aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                      <span className="inline-flex items-center gap-1">
                        {c.label}
                        {c.sortable && (
                          sort?.key === c.key
                            ? (sort.dir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />)
                            : <ChevronsUpDown size={11} className="opacity-50" />
                        )}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageRows.map((row) => (
                  <tr key={row[rowKey]}
                      className={`transition-colors hover:bg-slate-50 ${onRowClick ? 'cursor-pointer' : ''}`}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}>
                    {columns.map((c) => (
                      <td key={c.key}
                          className={`px-4 py-2.5 ${c.align === 'right' ? 'text-right font-semibold tabular-nums tracking-tight' : ''}`}>
                        {c.render ? c.render(row) : row[c.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-400">
              <span>Page {safePage + 1} / {pages}</span>
              <div className="flex gap-1">
                <button className="rounded-md border border-border p-1.5 hover:bg-slate-50 disabled:opacity-40"
                        disabled={safePage === 0} onClick={() => setPage(safePage - 1)} aria-label="Previous page">
                  <ChevronLeft size={13} />
                </button>
                <button className="rounded-md border border-border p-1.5 hover:bg-slate-50 disabled:opacity-40"
                        disabled={safePage >= pages - 1} onClick={() => setPage(safePage + 1)} aria-label="Next page">
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

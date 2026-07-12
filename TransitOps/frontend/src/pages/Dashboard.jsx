import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import {
  AlertTriangle, ArrowRight, BadgeAlert, CalendarClock, ClipboardList,
  Gauge, Route as RouteIcon, ShieldAlert, Truck, Users, Wrench, Zap,
} from 'lucide-react'
import { api, getUser } from '../api'
import { chartColors } from '../theme'
import {
  AnimatedNumber, Badge, Card, ErrorBanner, ProgressBar, RiskBadge,
  SegmentedToggle, StatCard,
} from '../ui'

const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN')

// Translate raw Isolation Forest output into a business insight.
function insightFor(f) {
  const reasons = []
  const ft = f.features
  if (ft.odometer_km >= 80000) reasons.push(`High mileage — ${ft.odometer_km.toLocaleString('en-IN')} km`)
  if (ft.days_since_last_maintenance >= 90) reasons.push(`${ft.days_since_last_maintenance} days since last service`)
  if (ft.fuel_consumption_variance >= 4) reasons.push(`Erratic fuel consumption (variance ${ft.fuel_consumption_variance})`)
  if (ft.trips_last_30_days >= 5) reasons.push(`Heavy recent usage — ${ft.trips_last_30_days} trips in 30 days`)
  if (reasons.length === 0) reasons.push('Usage pattern deviates from fleet norm')
  const confidence = Math.max(65, Math.min(96, Math.round(70 + f.anomaly_score * 400)))
  return { reasons, confidence }
}

export default function Dashboard() {
  const user = getUser()
  const [kpis, setKpis] = useState(null)
  const [vehicles, setVehicles] = useState([])
  const [flags, setFlags] = useState([])
  const [trips, setTrips] = useState([])
  const [costs, setCosts] = useState([])
  const [drivers, setDrivers] = useState([])
  const [maintenance, setMaintenance] = useState([])
  const [error, setError] = useState('')
  const [typeFilter, setTypeFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [regionFilter, setRegionFilter] = useState('All')
  const loading = !kpis
  const C = chartColors()
  // Cost data is manager/analyst territory — the server 403s everyone else,
  // so other roles simply don't fetch or render it.
  const canSeeCosts = ['fleet_manager', 'financial_analyst'].includes(user?.role)

  useEffect(() => {
    Promise.all([
      api.get('/dashboard/kpis'),
      api.get('/vehicles'),
      api.get('/ml/predictive-maintenance'),
      api.get('/trips'),
      canSeeCosts ? api.get('/finance/vehicle-costs') : Promise.resolve([]),
      api.get('/drivers'),
      api.get('/maintenance?status=Active'),
    ]).then(([k, v, f, t, c, d, m]) => {
      setKpis(k); setVehicles(v); setFlags(f.filter((x) => x.flagged))
      setTrips(t); setCosts(c); setDrivers(d); setMaintenance(m)
    }).catch((e) => setError(e.message))
  }, [])

  // Retro segmented filters recompute the vehicle KPIs client-side.
  const fv = useMemo(() => vehicles.filter((v) =>
    v.status !== 'Retired'
    && (typeFilter === 'All' || v.type === typeFilter)
    && (statusFilter === 'All' || v.status === statusFilter)
    && (regionFilter === 'All' || v.region === regionFilter)
  ), [vehicles, typeFilter, statusFilter, regionFilter])
  const filtering = typeFilter !== 'All' || statusFilter !== 'All' || regionFilter !== 'All'

  const vAvailable = fv.filter((v) => v.status === 'Available').length
  const vOnTrip = fv.filter((v) => v.status === 'On Trip').length
  const vInShop = fv.filter((v) => v.status === 'In Shop').length
  const utilization = fv.length ? (vOnTrip / fv.length) * 100 : 0

  const riskTrips = trips.filter((x) => x.status === 'Draft' && x.risk_label)
  const now = new Date()

  const activityTrend = useMemo(() => {
    const weeks = []
    for (let i = 7; i >= 0; i--) {
      const start = new Date(now); start.setDate(now.getDate() - now.getDay() - i * 7)
      const end = new Date(start); end.setDate(start.getDate() + 7)
      weeks.push({
        week: `W${8 - i}`,
        trips: trips.filter((t) => {
          const d = new Date(t.created_at)
          return d >= start && d < end
        }).length,
      })
    }
    return weeks
  }, [trips])

  const statusCounts = useMemo(() => (
    ['Draft', 'Dispatched', 'Completed', 'Cancelled'].map((s) => ({
      status: s,
      count: trips.filter((t) => t.status === s).length,
      fill: s === 'Completed' ? C.success : s === 'Cancelled' ? C.danger
        : s === 'Dispatched' ? C.warning : C.muted,
    }))
  ), [trips])

  const costSplit = useMemo(() => {
    const fuel = costs.reduce((s, c) => s + c.fuel_cost, 0)
    const maint = costs.reduce((s, c) => s + c.maintenance_cost, 0)
    const other = costs.reduce((s, c) => s + c.other_expenses, 0)
    return [
      { name: 'Fuel', value: fuel, fill: C.black },
      { name: 'Maintenance', value: maint, fill: C.danger },
      { name: 'Other', value: other, fill: C.muted },
    ]
  }, [costs])

  const expiringDrivers = drivers.filter((d) => {
    const days = Math.ceil((new Date(d.license_expiry_date) - new Date()) / 86400000)
    return days <= 30
  })

  // Live Alerts — the dark Security-Feed panel, fed by real signals.
  const alerts = [
    ...riskTrips.filter((t) => t.risk_label === 'High').map((t) => ({
      icon: <BadgeAlert size={14} />,
      title: 'High Dispatch Risk',
      msg: `Trip #${t.id} ${t.source} → ${t.destination} — dispatch early.`,
      to: '/trips',
    })),
    ...flags.map((f) => ({
      icon: <Wrench size={14} />,
      title: 'Maintenance Flagged',
      msg: `${f.registration_number} — anomaly model recommends service.`,
      to: '/maintenance',
    })),
    ...expiringDrivers.map((d) => {
      const days = Math.ceil((new Date(d.license_expiry_date) - new Date()) / 86400000)
      return {
        icon: <ShieldAlert size={14} />,
        title: days < 0 ? 'Licence Expired' : 'Licence Expiring',
        msg: `${d.name} — ${days < 0 ? `expired ${-days}d ago` : `${days}d remaining`}.`,
        to: '/drivers',
      }
    }),
    ...maintenance.map((m) => ({
      icon: <Zap size={14} />,
      title: 'In Service Bay',
      msg: `${m.vehicle?.registration_number} — ${m.type}.`,
      to: '/maintenance',
    })),
  ]

  const axisProps = {
    tick: { fill: C.tick, fontSize: 10 },
    axisLine: { stroke: C.axis }, tickLine: false,
  }
  const tooltipProps = {
    contentStyle: {
      background: C.tooltipBg, border: `1px solid ${C.tooltipBorder}`,
      borderRadius: 10, color: C.tooltipInk, fontSize: 12,
    },
    labelStyle: { color: C.tooltipInk, fontWeight: 700 },
    cursor: { fill: 'rgba(15,23,42,0.04)' },
  }

  // delay = i * 90ms — the staggered tick-up cascade is the load moment
  const kpiDefs = [
    { icon: Truck, label: 'Active Vehicles', value: <AnimatedNumber value={fv.length} delay={0} />, sub: filtering ? 'filtered view' : 'excludes retired' },
    { icon: Truck, label: 'Available', value: <AnimatedNumber value={vAvailable} delay={90} />, sub: `${vOnTrip} on trip` },
    { icon: Wrench, label: 'In Maintenance', value: <AnimatedNumber value={vInShop} delay={180} />, sub: kpis ? `${kpis.maintenance_recommended} AI-flagged` : '' },
    { icon: Gauge, label: 'Fleet Utilization', value: <><AnimatedNumber value={utilization} format={(n) => n.toFixed(1)} delay={270} />%</>, sub: `${vOnTrip} of ${fv.length} rolling` },
    { icon: RouteIcon, label: 'Active Trips', value: kpis && <AnimatedNumber value={kpis.active_trips} delay={360} />, sub: 'dispatched now' },
    { icon: CalendarClock, label: 'Pending Trips', value: kpis && <AnimatedNumber value={kpis.pending_trips} delay={450} />, sub: 'awaiting dispatch' },
    { icon: Users, label: 'Drivers On Duty', value: kpis && <AnimatedNumber value={kpis.drivers_on_duty} delay={540} />, sub: 'available or on trip' },
  ]

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-10">
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Header row: greeting + retro segmented filters */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black uppercase italic tracking-tighter text-slate-900">
            Fleet Status
          </h2>
          <p className="mt-1 text-[10px] font-black uppercase italic tracking-widest text-slate-400">
            Operator: {user?.name} · {now.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <SegmentedToggle label="Vehicle type" value={typeFilter} onChange={setTypeFilter}
                           options={['All', 'Van', 'Truck', 'Bus']} />
          <SegmentedToggle label="Status" value={statusFilter} onChange={setStatusFilter}
                           options={['All', 'Available', 'On Trip', 'In Shop']} />
          <SegmentedToggle label="Region" value={regionFilter} onChange={setRegionFilter}
                           options={['All', 'West', 'North', 'South']} />
        </div>
      </div>

      {/* KPI grid — 4-across so the big numerals have room to dominate */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {kpiDefs.map((k, i) => (
          <StatCard key={k.label} index={i} loading={loading} icon={k.icon}
                    label={k.label} value={k.value} sub={k.sub} />
        ))}
      </div>

      {/* AI intelligence + Live Alerts */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-8 lg:col-span-2">
          <Card
            title="Predictive Maintenance"
            subtitle="Isolation Forest anomaly detection over fleet usage patterns"
            action={<span className="badge-retro">AI</span>}>
            {flags.length === 0 ? (
              <p className="text-sm text-slate-400">No vehicles currently flagged — fleet usage looks normal.</p>
            ) : (
              <div className="space-y-4">
                {flags.map((f) => {
                  const { reasons, confidence } = insightFor(f)
                  return (
                    <div key={f.vehicle_id} className="rounded-xl border border-border p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-warning">
                            <AlertTriangle size={16} />
                          </span>
                          <div>
                            <div className="text-sm font-black tracking-tight text-slate-900">
                              {f.registration_number}
                              <span className="ml-2 font-medium text-slate-400">{f.name_model}</span>
                            </div>
                            <div className="text-[10px] font-black uppercase tracking-widest text-warning">
                              Maintenance recommended
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-black tracking-tighter text-slate-900">
                            <AnimatedNumber value={confidence} />%
                          </div>
                          <div className="text-[9px] font-black uppercase tracking-widest text-slate-400">confidence</div>
                        </div>
                      </div>
                      <ul className="mt-3 space-y-1">
                        {reasons.map((r) => (
                          <li key={r} className="flex items-center gap-2 text-[13px] text-slate-600">
                            <span className="size-1 rounded-full bg-slate-300" /> {r}
                          </li>
                        ))}
                      </ul>
                      <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                        <span className="text-xs text-slate-600">
                          <span className="font-bold">Recommended action:</span> schedule maintenance before next dispatch.
                        </span>
                        <Link to="/maintenance"
                              className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-slate-900 hover:underline">
                          Schedule <ArrowRight size={11} />
                        </Link>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          <Card
            title="Dispatch Delay Risk"
            subtitle="Predicted delay index — rush hour, weather, driver record, route history (not live traffic)"
            action={<span className="badge-retro">AI</span>}>
            {riskTrips.length === 0 ? (
              <p className="text-sm text-slate-400">No draft trips awaiting dispatch.</p>
            ) : (
              <div className="space-y-4">
                {riskTrips.map((t) => {
                  const pct = Math.round((t.risk_score || 0) * 100)
                  const tone = t.risk_label === 'High' ? 'danger' : t.risk_label === 'Medium' ? 'warning' : 'success'
                  const factors = (t.risk_reasons || '').split('; ').filter(Boolean)
                  return (
                    <div key={t.id} className="rounded-xl border border-border p-5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-sm font-black tracking-tight text-slate-900">
                          Trip #{t.id} · {t.source} → {t.destination}
                        </div>
                        <RiskBadge label={t.risk_label} score={t.risk_score} />
                      </div>
                      <div className="mt-3 flex items-center gap-3">
                        <ProgressBar value={pct} tone={tone} className="flex-1" />
                        <span className="w-9 text-right text-xs font-black tabular-nums text-slate-600">{pct}%</span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {factors.map((fct) => (
                          <span key={fct} className="rounded-md border border-border bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600">
                            {fct}
                          </span>
                        ))}
                      </div>
                      {t.risk_label === 'High' && (
                        <div className="mt-3 flex items-center justify-between rounded-lg bg-red-50 px-3 py-2">
                          <span className="text-xs text-red-700">
                            <span className="font-bold">Recommendation:</span> dispatch early to absorb the predicted delay.
                          </span>
                          <Link to="/trips"
                                className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-slate-900 hover:underline">
                            Review <ArrowRight size={11} />
                          </Link>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Live Alerts — the dark Security-Feed pattern */}
        <div className="card-apple !border-slate-900 !bg-slate-900 !p-8 shadow-2xl">
          <h3 className="mb-8 text-lg font-black uppercase italic leading-none tracking-tighter text-white">
            Live Alerts
          </h3>
          {alerts.length === 0 ? (
            <p className="text-xs italic text-white/40">All clear — no active alerts.</p>
          ) : (
            <div className="space-y-6">
              {alerts.slice(0, 8).map((a, i) => (
                <Link key={i} to={a.to} className="group flex gap-4">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white">
                    {a.icon}
                  </div>
                  <div>
                    <div className="text-[10px] font-black uppercase italic text-white group-hover:underline">
                      {a.title}
                    </div>
                    <p className="mt-0.5 text-[10px] italic text-white/40">{a.msg}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Fleet health at a glance — four small multiples telling one story:
          how busy (activity), where trips stand (status), what it costs (split),
          and what's about to break (watchlist). */}
      <div className={`grid grid-cols-1 gap-8 md:grid-cols-2 ${canSeeCosts ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
        <Card title="Fleet Activity" subtitle="Trips per week, last 8 weeks">
          <ResponsiveContainer width="100%" height={170}>
            <LineChart data={activityTrend}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="week" {...axisProps} />
              <YAxis {...axisProps} width={26} allowDecimals={false} />
              <Tooltip {...tooltipProps} />
              <Line type="monotone" dataKey="trips" stroke={C.black} strokeWidth={2.5}
                    dot={false} activeDot={{ r: 4, fill: C.black }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Trips by Status" subtitle="Lifecycle distribution">
          <ResponsiveContainer width="100%" height={170}>
            <BarChart data={statusCounts} barSize={22}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="status" {...axisProps} />
              <YAxis {...axisProps} width={26} allowDecimals={false} />
              <Tooltip {...tooltipProps} />
              <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                {statusCounts.map((s) => <Cell key={s.status} fill={s.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {canSeeCosts && (
        <Card title="Cost Split" subtitle="Fuel vs maintenance vs other">
          {/* Percentage radii + full-width container: the donut always fits,
              no matter how narrow the tile gets. Legend stacks below. */}
          <ResponsiveContainer width="100%" height={130}>
            <PieChart>
              <Pie data={costSplit} dataKey="value" nameKey="name" cx="50%" cy="50%"
                   innerRadius="58%" outerRadius="95%" paddingAngle={3} strokeWidth={0}>
                {costSplit.map((s) => <Cell key={s.name} fill={s.fill} />)}
              </Pie>
              <Tooltip {...tooltipProps} formatter={(v) => inr(v)} />
            </PieChart>
          </ResponsiveContainer>
          <ul className="mt-4 space-y-2">
            {costSplit.map((s) => (
              <li key={s.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-600">
                  <span className="size-2 rounded-full" style={{ background: s.fill }} />
                  {s.name}
                </span>
                <span className="font-bold tabular-nums tracking-tight text-slate-900">{inr(s.value)}</span>
              </li>
            ))}
          </ul>
        </Card>
        )}

        <Card title="Maintenance Watchlist" subtitle="Vehicles nearing service — anomaly model">
          {flags.length === 0 ? (
            <p className="text-xs text-slate-400">No vehicles flagged — fleet usage looks normal.</p>
          ) : (
            <ul className="space-y-4">
              {flags.slice(0, 4).map((f) => {
                const maxScore = Math.max(...flags.map((x) => x.anomaly_score), 0.01)
                const pct = Math.max(12, Math.round((f.anomaly_score / maxScore) * 100))
                return (
                  <li key={f.vehicle_id}>
                    <div className="flex items-baseline justify-between">
                      <span className="text-[13px] font-black tracking-tight text-slate-900">
                        {f.registration_number}
                      </span>
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                        {f.features.days_since_last_maintenance}d since service
                      </span>
                    </div>
                    {/* hand-rolled black bar, renderChart-style: fill = relative anomaly score */}
                    <div className="mt-1.5 h-2.5 w-full rounded-[3px] bg-slate-100">
                      <div className="h-full rounded-[3px] bg-black shadow-[0_1px_1px_rgba(0,0,0,0.3)] transition-all duration-700"
                           style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                )
              })}
              <li className="pt-1">
                <Link to="/maintenance"
                      className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-slate-900 hover:underline">
                  Open Service Bay <ArrowRight size={11} />
                </Link>
              </li>
            </ul>
          )}
        </Card>
      </div>

      {/* Recent trips */}
      <Card title="Dispatch Log" subtitle="Latest movement across all states" pad={false}
            action={
              <Link to="/trips" className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-slate-900 hover:underline">
                Open Trips <ArrowRight size={11} />
              </Link>
            }>
        {trips.length === 0 ? (
          <p className="p-6 text-sm text-slate-400">No trips yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {trips.slice(0, 6).map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-6 py-3 text-[13px]">
                <span className="flex min-w-0 items-center gap-3">
                  <ClipboardList size={14} className="shrink-0 text-slate-300" />
                  <span className="truncate font-semibold text-slate-900">{t.source} → {t.destination}</span>
                  <span className="hidden truncate text-xs text-slate-400 md:inline">
                    {t.vehicle?.registration_number} · {t.driver?.name}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2.5">
                  <RiskBadge label={t.risk_label} score={t.risk_score} />
                  <Badge value={t.status} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

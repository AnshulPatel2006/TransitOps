import { useEffect, useMemo, useState } from 'react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import {
  BarChart3, CircleDollarSign, Download, Droplets, Gauge, TrendingUp,
} from 'lucide-react'
import { api, downloadCsv } from '../api'
import { chartColors } from '../theme'
import { Button, Card, DataTable, ErrorBanner, StatCard } from '../ui'

export default function Reports() {
  const [rows, setRows] = useState(null)
  const [summary, setSummary] = useState(null)
  const [trips, setTrips] = useState([])
  const [error, setError] = useState('')
  const C = chartColors()

  useEffect(() => {
    Promise.all([
      api.get('/reports/vehicles'),
      api.get('/reports/summary'),
      api.get('/trips?status=Completed'),
    ]).then(([r, s, t]) => { setRows(r); setSummary(s); setTrips(t) })
      .catch((e) => setError(e.message))
  }, [])

  const loading = !rows

  const active = (rows || []).filter((r) => r.status !== 'Retired')
  const costData = active.map((r) => ({
    name: r.registration_number.split('-').slice(1).join('-'),
    Fuel: r.fuel_cost,
    Maintenance: r.maintenance_cost,
    Other: r.other_expenses,
  }))
  const effData = active
    .filter((r) => r.fuel_efficiency_km_per_l != null)
    .map((r) => ({
      name: r.registration_number.split('-').slice(1).join('-'),
      kmpl: r.fuel_efficiency_km_per_l,
    }))

  // Revenue trend by month, computed from completed trips (real data, client-side).
  const revenueTrend = useMemo(() => {
    const byMonth = new Map()
    trips.forEach((t) => {
      if (!t.completed_at) return
      const d = new Date(t.completed_at)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      byMonth.set(key, (byMonth.get(key) || 0) + (t.revenue || 0))
    })
    return [...byMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, revenue]) => ({
        month: new Date(key + '-01').toLocaleString('en', { month: 'short' }),
        Revenue: Math.round(revenue),
      }))
  }, [trips])

  const axisProps = {
    tick: { fill: C.tick, fontSize: 10, fontWeight: 700 },
    axisLine: { stroke: C.axis }, tickLine: false,
  }
  const tooltipProps = {
    contentStyle: {
      background: C.tooltipBg, border: `1px solid ${C.tooltipBorder}`,
      borderRadius: 10, color: C.tooltipInk, fontSize: 12,
    },
    labelStyle: { color: C.tooltipInk, fontWeight: 600 },
    cursor: { fill: 'rgba(255,255,255,0.03)' },
  }

  const tableColumns = [
    { key: 'registration_number', label: 'Vehicle', sortable: true,
      render: (r) => <span className="font-semibold text-slate-900">{r.registration_number}</span> },
    { key: 'completed_trips', label: 'Trips', align: 'right', sortable: true },
    { key: 'total_distance_km', label: 'Distance (km)', align: 'right', sortable: true,
      render: (r) => r.total_distance_km.toLocaleString('en-IN') },
    { key: 'fuel_consumed_l', label: 'Fuel (L)', align: 'right', sortable: true,
      render: (r) => r.fuel_consumed_l.toLocaleString('en-IN') },
    { key: 'fuel_efficiency_km_per_l', label: 'km/L', align: 'right', sortable: true,
      render: (r) => r.fuel_efficiency_km_per_l ?? '—' },
    { key: 'fuel_cost', label: 'Fuel ₹', align: 'right', sortable: true,
      render: (r) => r.fuel_cost.toLocaleString('en-IN') },
    { key: 'maintenance_cost', label: 'Maint ₹', align: 'right', sortable: true,
      render: (r) => r.maintenance_cost.toLocaleString('en-IN') },
    { key: 'total_operational_cost', label: 'Total Cost ₹', align: 'right', sortable: true,
      render: (r) => <span className="font-black tracking-tight text-slate-900">{r.total_operational_cost.toLocaleString('en-IN')}</span> },
    { key: 'revenue', label: 'Revenue ₹', align: 'right', sortable: true,
      render: (r) => r.revenue.toLocaleString('en-IN') },
    { key: 'roi', label: 'ROI', align: 'right', sortable: true,
      render: (r) => r.roi == null ? '—' : (
        <span className={`font-bold ${r.roi >= 0 ? 'text-success' : 'text-danger'}`}>
          {(r.roi * 100).toFixed(1)}%
        </span>
      ) },
  ]

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[10px] font-black uppercase italic tracking-widest text-slate-400">
          ROI = (Revenue − (Maintenance + Fuel)) / Acquisition Cost
        </p>
        <Button onClick={() => downloadCsv('/reports/vehicles.csv', 'fleet_report.csv')}>
          <Download size={14} /> Export CSV
        </Button>
      </div>
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="grid grid-cols-2 gap-6 md:grid-cols-5">
        <StatCard loading={loading} index={0} icon={Gauge} label="Utilization"
                  value={summary && `${summary.fleet_utilization_pct}%`} />
        <StatCard loading={loading} index={1} icon={BarChart3} label="Total Distance"
                  value={summary && `${summary.total_distance_km.toLocaleString('en-IN')} km`} />
        <StatCard loading={loading} index={2} icon={Droplets} label="Avg Efficiency"
                  value={summary && (summary.avg_fuel_efficiency_km_per_l ? `${summary.avg_fuel_efficiency_km_per_l} km/L` : '—')} />
        <StatCard loading={loading} index={3} icon={CircleDollarSign} label="Op. Cost"
                  value={summary && `₹${summary.total_operational_cost.toLocaleString('en-IN')}`} />
        <StatCard loading={loading} index={4} icon={TrendingUp} label="Revenue"
                  value={summary && `₹${summary.total_revenue.toLocaleString('en-IN')}`} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card title="Revenue Trend" subtitle="Monthly revenue from completed trips" texture>
          <ResponsiveContainer width="100%" height={230}>
            <AreaChart data={revenueTrend}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={C.success} stopOpacity={0.18} />
                  <stop offset="100%" stopColor={C.success} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="month" {...axisProps} />
              <YAxis {...axisProps} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} width={40} />
              <Tooltip {...tooltipProps} formatter={(v) => [`₹${v.toLocaleString('en-IN')}`, 'Revenue']} />
              <Area type="monotone" dataKey="Revenue" stroke={C.success} strokeWidth={2.5}
                    fill="url(#rev)" dot={false} activeDot={{ r: 4, fill: C.success }} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Operational Cost per Vehicle" subtitle="Fuel + maintenance + other (₹)" texture>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={costData} barSize={16}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="name" {...axisProps} />
              <YAxis {...axisProps} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} width={40} />
              <Tooltip {...tooltipProps} formatter={(v) => `₹${v.toLocaleString('en-IN')}`} />
              <Legend wrapperStyle={{ fontSize: 12, color: C.tick }} />
              <Bar dataKey="Fuel" stackId="cost" fill={C.black} />
              <Bar dataKey="Maintenance" stackId="cost" fill={C.danger} />
              <Bar dataKey="Other" stackId="cost" fill={C.muted} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Fuel Efficiency" subtitle="Kilometers per liter, completed trips" texture>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={effData} barSize={16}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="name" {...axisProps} />
              <YAxis {...axisProps} width={30} />
              <Tooltip {...tooltipProps} formatter={(v) => [`${v} km/L`, 'Efficiency']} />
              <Bar dataKey="kmpl" name="km/L" fill={C.black} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card title="Per-Vehicle Report" subtitle="Full data behind the charts — exportable as CSV"
            pad={false} className="mt-4">
        <DataTable columns={tableColumns} data={rows || []} loading={loading}
                   searchKeys={['registration_number', 'name_model']}
                   searchPlaceholder="Search vehicle…" rowKey="vehicle_id"
                   pageSize={10} emptyTitle="No report data yet" />
      </Card>
    </div>
  )
}

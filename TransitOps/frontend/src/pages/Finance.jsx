import { useEffect, useMemo, useState } from 'react'
import {
  Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip,
  XAxis, YAxis,
} from 'recharts'
import { Fuel, Gauge, Plus, Receipt, Wrench } from 'lucide-react'
import { api, getUser } from '../api'
import { useToast } from '../toast'
import { chartColors } from '../theme'
import {
  AnimatedNumber, Button, Card, DataTable, ErrorBanner, Field, inputCls,
  Modal, StatCard,
} from '../ui'

const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN')

export default function Finance() {
  const [fuel, setFuel] = useState(null)
  const [expenses, setExpenses] = useState(null)
  const [costs, setCosts] = useState([])
  const [maintLogs, setMaintLogs] = useState([])
  const [vehicles, setVehicles] = useState([])
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const role = getUser()?.role
  const canLog = role === 'fleet_manager' || role === 'financial_analyst'
  const C = chartColors()

  const load = () => {
    Promise.all([
      api.get('/finance/fuel'),
      api.get('/finance/expenses'),
      api.get('/finance/vehicle-costs'),
      api.get('/vehicles'),
      api.get('/maintenance'),
    ]).then(([f, e, c, v, m]) => {
      setFuel(f); setExpenses(e); setCosts(c); setVehicles(v); setMaintLogs(m)
    }).catch((e) => setError(e.message))
  }
  useEffect(load, [])

  const totals = useMemo(() => {
    const fuelCost = costs.reduce((s, c) => s + c.fuel_cost, 0)
    const maintCost = costs.reduce((s, c) => s + c.maintenance_cost, 0)
    const total = costs.reduce((s, c) => s + c.total_operational_cost, 0)
    const n = costs.filter((c) => c.total_operational_cost > 0).length || 1
    return { fuelCost, maintCost, total, avg: total / n }
  }, [costs])

  // Monthly ledger: fuel (gold) vs maintenance (red) over time — real dated records.
  const costTrend = useMemo(() => {
    const months = new Map()
    const bump = (dateStr, key, amount) => {
      const d = new Date(dateStr)
      if (isNaN(d)) return
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const row = months.get(k) || { Fuel: 0, Maintenance: 0 }
      row[key] += amount
      months.set(k, row)
    }
    ;(fuel || []).forEach((f) => bump(f.date, 'Fuel', f.cost))
    maintLogs.forEach((m) => bump(m.created_at, 'Maintenance', m.cost))
    return [...months.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, row]) => ({
        month: new Date(k + '-01').toLocaleString('en', { month: 'short' }),
        Fuel: Math.round(row.Fuel),
        Maintenance: Math.round(row.Maintenance),
      }))
  }, [fuel, maintLogs])

  const axisProps = {
    tick: { fill: C.tick, fontSize: 10, fontFamily: 'JetBrains Mono Variable' },
    axisLine: { stroke: C.axis }, tickLine: false,
  }
  const tooltipProps = {
    contentStyle: {
      background: C.tooltipBg, border: `1px solid ${C.tooltipBorder}`,
      borderRadius: 10, color: C.tooltipInk, fontSize: 12,
    },
    labelStyle: { color: C.tooltipInk, fontWeight: 600 },
  }

  async function save(e) {
    e.preventDefault()
    if (busy) return
    setError(''); setBusy(true)
    try {
      if (form.kind === 'fuel') {
        const f = await api.post('/finance/fuel', {
          vehicle_id: Number(form.vehicle_id),
          liters: Number(form.liters),
          cost: Number(form.cost),
        })
        toast(`Fuel logged — ${f.liters} L, ${inr(f.cost)}`)
      } else {
        const x = await api.post('/finance/expenses', {
          vehicle_id: Number(form.vehicle_id),
          type: form.type,
          amount: Number(form.amount),
        })
        toast(`Expense logged — ${x.type}, ${inr(x.amount)}`)
      }
      setForm(null)
      load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const costColumns = [
    { key: 'vehicle', label: 'Vehicle',
      render: (c) => (
        <span>
          <span className="font-semibold text-slate-900">{c.registration_number}</span>
          <span className="ml-2 text-slate-400">{c.name_model}</span>
        </span>
      ) },
    { key: 'fuel_cost', label: 'Fuel (₹)', align: 'right', sortable: true,
      render: (c) => c.fuel_cost.toLocaleString('en-IN') },
    { key: 'maintenance_cost', label: 'Maintenance (₹)', align: 'right', sortable: true,
      render: (c) => c.maintenance_cost.toLocaleString('en-IN') },
    { key: 'other_expenses', label: 'Other (₹)', align: 'right', sortable: true,
      render: (c) => c.other_expenses.toLocaleString('en-IN') },
    { key: 'total_operational_cost', label: 'Total Operational Cost (₹)', align: 'right', sortable: true,
      render: (c) => <span className="font-black tracking-tight text-slate-900">{c.total_operational_cost.toLocaleString('en-IN')}</span> },
  ]

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[10px] font-black uppercase italic tracking-widest text-slate-400">
          Operational cost computed server-side: fuel + maintenance + other
        </p>
        {canLog && (
          <div className="flex gap-2">
            <Button onClick={() => { setError(''); setForm({ kind: 'fuel', vehicle_id: '', liters: '', cost: '' }) }}>
              <Fuel size={14} /> Log fuel
            </Button>
            <Button variant="ghost"
                    onClick={() => { setError(''); setForm({ kind: 'expense', vehicle_id: '', type: 'toll', amount: '' }) }}>
              <Receipt size={14} /> Log expense
            </Button>
          </div>
        )}
      </div>
      <ErrorBanner message={form ? '' : error} onDismiss={() => setError('')} />

      {/* Ledger summary — VendorSync KPI style */}
      <div className="mb-6 grid grid-cols-2 gap-6 md:grid-cols-4">
        <StatCard loading={!fuel} index={0} icon={Fuel} label="Total Fuel Cost"
                  value={<AnimatedNumber value={totals.fuelCost} format={inr} delay={0} />}
                  sub="all fuel logs" />
        <StatCard loading={!fuel} index={1} icon={Wrench} label="Total Maintenance"
                  value={<AnimatedNumber value={totals.maintCost} format={inr} delay={90} />}
                  sub="all work orders" />
        <StatCard loading={!fuel} index={2} icon={Receipt} label="Total Op. Cost"
                  value={<AnimatedNumber value={totals.total} format={inr} delay={180} />}
                  sub="fuel + maintenance + other" />
        <StatCard loading={!fuel} index={3} icon={Gauge} label="Avg Cost / Vehicle"
                  value={<AnimatedNumber value={totals.avg} format={inr} delay={270} />}
                  sub="vehicles with recorded spend" />
      </div>

      {/* Cost over time — the ledger's pulse */}
      <Card title="Cost Over Time" subtitle="Monthly fuel vs maintenance spend" texture className="mb-4">
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={costTrend}>
            <defs>
              <linearGradient id="fuelFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={C.black} stopOpacity={0.15} />
                <stop offset="100%" stopColor={C.black} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={C.grid} vertical={false} />
            <XAxis dataKey="month" {...axisProps} />
            <YAxis {...axisProps} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} width={40} />
            <Tooltip {...tooltipProps} formatter={(v) => inr(v)} />
            <Legend wrapperStyle={{ fontSize: 12, color: C.tick }} />
            <Area type="monotone" dataKey="Fuel" stroke={C.black} strokeWidth={2.5}
                  fill="url(#fuelFill)" dot={false} activeDot={{ r: 4, fill: C.black }} />
            <Area type="monotone" dataKey="Maintenance" stroke={C.danger} strokeWidth={2}
                  fill="transparent" dot={false} activeDot={{ r: 4, fill: C.danger }} />
          </AreaChart>
        </ResponsiveContainer>
      </Card>

      <Card title="Total Operational Cost per Vehicle" pad={false} className="mb-4">
        <DataTable columns={costColumns} data={costs} loading={!fuel}
                   searchKeys={['registration_number', 'name_model']}
                   searchPlaceholder="Search vehicle…" rowKey="vehicle_id"
                   emptyTitle="No cost data yet" />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Fuel Logs" pad={false}>
          <DataTable
            columns={[
              { key: 'vehicle', label: 'Vehicle',
                render: (f) => <span className="font-semibold text-slate-900">{f.vehicle?.registration_number}</span> },
              { key: 'liters', label: 'Liters', align: 'right', sortable: true },
              { key: 'cost', label: 'Cost (₹)', align: 'right', sortable: true,
                render: (f) => f.cost.toLocaleString('en-IN') },
              { key: 'date', label: 'Date', sortable: true,
                render: (f) => <span className="text-slate-400">{f.date}</span> },
            ]}
            data={fuel || []} loading={!fuel} pageSize={8}
            searchKeys={['vehicle.registration_number']}
            searchPlaceholder="Search vehicle…"
            emptyTitle="No fuel logs yet" />
        </Card>
        <Card title="Expenses" pad={false}>
          <DataTable
            columns={[
              { key: 'vehicle', label: 'Vehicle',
                render: (x) => <span className="font-semibold text-slate-900">{x.vehicle?.registration_number}</span> },
              { key: 'type', label: 'Type', sortable: true,
                render: (x) => <span className="capitalize">{x.type}</span> },
              { key: 'amount', label: 'Amount (₹)', align: 'right', sortable: true,
                render: (x) => x.amount.toLocaleString('en-IN') },
              { key: 'date', label: 'Date', sortable: true,
                render: (x) => <span className="text-slate-400">{x.date}</span> },
            ]}
            data={expenses || []} loading={!expenses} pageSize={8}
            searchKeys={['vehicle.registration_number', 'type']}
            searchPlaceholder="Search…"
            emptyTitle="No expenses yet" />
        </Card>
      </div>

      {form && (
        <Modal title={form.kind === 'fuel' ? 'Log fuel' : 'Log expense'} onClose={() => setForm(null)}>
          <ErrorBanner message={error} onDismiss={() => setError('')} />
          <form onSubmit={save}>
            <Field label="Vehicle">
              <select className={inputCls} required value={form.vehicle_id} onChange={set('vehicle_id')}>
                <option value="">Select vehicle…</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.registration_number} — {v.name_model}</option>
                ))}
              </select>
            </Field>
            {form.kind === 'fuel' ? (
              <div className="grid grid-cols-2 gap-x-4">
                <Field label="Liters">
                  <input className={inputCls} type="number" min="0.1" step="0.1" required
                         value={form.liters} onChange={set('liters')} />
                </Field>
                <Field label="Cost (₹)">
                  <input className={inputCls} type="number" min="0" required
                         value={form.cost} onChange={set('cost')} />
                </Field>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4">
                <Field label="Type">
                  <select className={inputCls} value={form.type} onChange={set('type')}>
                    <option value="toll">Toll</option>
                    <option value="other">Other</option>
                  </select>
                </Field>
                <Field label="Amount (₹)">
                  <input className={inputCls} type="number" min="0" required
                         value={form.amount} onChange={set('amount')} />
                </Field>
              </div>
            )}
            <div className="mt-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save entry'}</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { ArrowRight, Plus, ShieldCheck, Wrench } from 'lucide-react'
import { api, getUser } from '../api'
import { useToast } from '../toast'
import {
  Badge, Button, Card, DataTable, Drawer, ErrorBanner, Field, inputCls, Modal,
} from '../ui'

const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN')

const EMPTY = {
  registration_number: '', name_model: '', type: 'Van', region: 'West',
  max_load_capacity: '', odometer: 0, acquisition_cost: 0,
}

function HealthCell({ v }) {
  if (v.status === 'In Shop') {
    return <span className="badge-retro !text-warning">
      <span className="size-1.5 animate-pulse rounded-full bg-warning" /> In service
    </span>
  }
  if (v.maintenance_flag === 1) {
    return <span className="badge-retro !text-warning" title="Flagged by Isolation Forest anomaly detection">
      <span className="size-1.5 animate-pulse rounded-full bg-warning" /> Attention
    </span>
  }
  return <span className="badge-retro !text-success">
    <span className="size-1.5 rounded-full bg-success" /> Good
  </span>
}

export default function Vehicles() {
  const [vehicles, setVehicles] = useState(null)
  const [form, setForm] = useState(null)
  const [selected, setSelected] = useState(null)          // vehicle for the drawer
  const [detail, setDetail] = useState(null)              // { maint, trips, cost }
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const toast = useToast()
  const role = getUser()?.role
  const isManager = role === 'fleet_manager'
  const canSeeCosts = isManager || role === 'financial_analyst'

  const load = () => {
    api.get('/vehicles').then(setVehicles).catch((e) => setError(e.message))
  }
  useEffect(load, [])

  async function openDetail(v) {
    setSelected(v)
    setDetail(null)
    try {
      const [maint, trips, costs] = await Promise.all([
        api.get(`/maintenance?vehicle_id=${v.id}`),
        api.get('/trips'),
        canSeeCosts ? api.get('/finance/vehicle-costs') : Promise.resolve([]),
      ])
      setDetail({
        maint,
        trips: trips.filter((t) => t.vehicle_id === v.id).slice(0, 5),
        cost: costs.find((c) => c.vehicle_id === v.id),
      })
    } catch (e) {
      setError(e.message)
    }
  }

  async function save(e) {
    e.preventDefault()
    if (busy) return
    setError(''); setBusy(true)
    try {
      const body = {
        ...form,
        max_load_capacity: Number(form.max_load_capacity),
        odometer: Number(form.odometer),
        acquisition_cost: Number(form.acquisition_cost),
      }
      if (form.id) {
        await api.put(`/vehicles/${form.id}`, body)
        toast(`${body.registration_number} updated`)
      } else {
        const v = await api.post('/vehicles', body)
        toast(`${v.registration_number} registered — status Available`)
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

  const rows = (vehicles || []).filter((v) =>
    (!statusFilter || v.status === statusFilter) && (!typeFilter || v.type === typeFilter))

  const columns = [
    { key: 'registration_number', label: 'Registration', sortable: true,
      render: (v) => <span className="font-semibold text-slate-900">{v.registration_number}</span> },
    { key: 'name_model', label: 'Model', sortable: true,
      render: (v) => <span className="text-slate-600">{v.name_model}</span> },
    { key: 'type', label: 'Type', sortable: true },
    { key: 'region', label: 'Region' },
    { key: 'max_load_capacity', label: 'Capacity (kg)', align: 'right', sortable: true,
      render: (v) => v.max_load_capacity.toLocaleString('en-IN') },
    { key: 'odometer', label: 'Odometer (km)', align: 'right', sortable: true,
      render: (v) => v.odometer.toLocaleString('en-IN') },
    { key: 'health', label: 'AI Health', render: (v) => <HealthCell v={v} /> },
    { key: 'status', label: 'Status', sortable: true, render: (v) => <Badge value={v.status} /> },
    ...(isManager ? [{
      key: 'actions', label: '',
      render: (v) => (
        <Button variant="ghost" size="sm"
                onClick={(e) => { e.stopPropagation(); setError(''); setForm({ ...v }) }}>
          Edit
        </Button>
      ),
    }] : []),
  ]

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[10px] font-black uppercase italic tracking-widest text-slate-400">
          {vehicles ? `${vehicles.filter((v) => v.status !== 'Retired').length} active vehicles · ${vehicles.filter((v) => v.maintenance_flag === 1).length} flagged by AI` : ' '}
        </p>
        {isManager && (
          <Button variant="retro" onClick={() => { setError(''); setForm({ ...EMPTY }) }}>
            <Plus size={12} /> Register Vehicle
          </Button>
        )}
      </div>
      <ErrorBanner message={form ? '' : error} onDismiss={() => setError('')} />

      <Card pad={false}>
        <DataTable
          columns={columns}
          data={rows}
          loading={!vehicles}
          searchKeys={['registration_number', 'name_model']}
          searchPlaceholder="Search registration or model…"
          emptyTitle="No vehicles match"
          emptyHint="Adjust filters or register a new vehicle."
          onRowClick={openDetail}
          toolbar={
            <>
              <select className={`${inputCls} !h-8 !w-36 !text-xs`} value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
                <option value="">All statuses</option>
                {['Available', 'On Trip', 'In Shop', 'Retired'].map((s) => <option key={s}>{s}</option>)}
              </select>
              <select className={`${inputCls} !h-8 !w-32 !text-xs`} value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter by type">
                <option value="">All types</option>
                {['Van', 'Truck', 'Bus'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </>
          }
        />
      </Card>

      {/* Vehicle detail drawer */}
      {selected && (
        <Drawer title={`${selected.registration_number} · ${selected.name_model}`}
                onClose={() => setSelected(null)}>
          <div className="mb-5 flex items-center gap-2">
            <Badge value={selected.status} />
            <HealthCell v={selected} />
          </div>

          <div className="mb-5 grid grid-cols-2 gap-3 text-[13px]">
            {[
              ['Odometer', `${selected.odometer.toLocaleString('en-IN')} km`],
              ['Capacity', `${selected.max_load_capacity.toLocaleString('en-IN')} kg`],
              ['Type / Region', `${selected.type} · ${selected.region}`],
              ['Acquisition', inr(selected.acquisition_cost || 0)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border p-3">
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</div>
                <div className="mt-1 font-semibold tabular-nums text-slate-900">{value}</div>
              </div>
            ))}
          </div>

          {!detail ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => <div key={i} className="h-9 animate-pulse rounded-lg bg-slate-50" />)}
            </div>
          ) : (
            <>
              {detail.cost && (
                <div className="mb-5">
                  <div className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Operational cost
                  </div>
                  <div className="grid grid-cols-4 gap-2 rounded-xl border border-border p-3 text-center">
                    {[
                      ['Fuel', detail.cost.fuel_cost], ['Maint', detail.cost.maintenance_cost],
                      ['Other', detail.cost.other_expenses], ['Total', detail.cost.total_operational_cost],
                    ].map(([l, v], i) => (
                      <div key={l}>
                        <div className={`text-sm tabular-nums ${i === 3 ? 'font-black' : 'font-semibold'} text-slate-900`}>{inr(v)}</div>
                        <div className="text-[9px] font-black uppercase tracking-widest text-slate-400">{l}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mb-5">
                <div className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                  Maintenance history
                </div>
                {detail.maint.length === 0 ? (
                  <p className="text-xs text-slate-400">No maintenance records for this vehicle.</p>
                ) : (
                  <ul className="divide-y divide-border rounded-xl border border-border">
                    {detail.maint.slice(0, 5).map((m) => (
                      <li key={m.id} className="flex items-center justify-between px-3 py-2 text-[13px]">
                        <span>
                          <span className="font-semibold text-slate-900">{m.type}</span>
                          <span className="ml-2 text-xs text-slate-400">
                            {new Date(m.created_at).toLocaleDateString('en-IN')}
                          </span>
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="text-xs tabular-nums text-slate-600">{inr(m.cost)}</span>
                          <Badge value={m.status} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mb-5">
                <div className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
                  Recent trips
                </div>
                {detail.trips.length === 0 ? (
                  <p className="text-xs text-slate-400">No trips for this vehicle yet.</p>
                ) : (
                  <ul className="divide-y divide-border rounded-xl border border-border">
                    {detail.trips.map((t) => (
                      <li key={t.id} className="flex items-center justify-between px-3 py-2 text-[13px]">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                          {t.source} <ArrowRight size={11} className="text-slate-300" /> {t.destination}
                        </span>
                        <Badge value={t.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}

          {isManager && (
            <Button variant="ghost" onClick={() => { setError(''); setForm({ ...selected }); setSelected(null) }}>
              Edit vehicle
            </Button>
          )}
        </Drawer>
      )}

      {form && (
        <Modal title={form.id ? `Edit ${form.registration_number}` : 'Register vehicle'}
               subtitle="Registration numbers are enforced unique by the server."
               onClose={() => setForm(null)}>
          <ErrorBanner message={error} onDismiss={() => setError('')} />
          <form onSubmit={save}>
            <div className="grid grid-cols-2 gap-x-4">
              <Field label="Registration number">
                <input className={inputCls} required value={form.registration_number}
                       onChange={set('registration_number')} placeholder="MH12-VAN-05" />
              </Field>
              <Field label="Name / model">
                <input className={inputCls} required value={form.name_model} onChange={set('name_model')} />
              </Field>
              <Field label="Type">
                <select className={inputCls} value={form.type} onChange={set('type')}>
                  {['Van', 'Truck', 'Bus'].map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Region">
                <select className={inputCls} value={form.region} onChange={set('region')}>
                  {['West', 'North', 'South', 'East', 'Central'].map((r) => <option key={r}>{r}</option>)}
                </select>
              </Field>
              <Field label="Max load capacity (kg)">
                <input className={inputCls} type="number" min="1" required
                       value={form.max_load_capacity} onChange={set('max_load_capacity')} />
              </Field>
              <Field label="Odometer (km)">
                <input className={inputCls} type="number" min="0"
                       value={form.odometer} onChange={set('odometer')} />
              </Field>
              <Field label="Acquisition cost (₹)">
                <input className={inputCls} type="number" min="0"
                       value={form.acquisition_cost} onChange={set('acquisition_cost')} />
              </Field>
              {form.id && (
                <Field label="Status">
                  <select className={inputCls} value={form.status} onChange={set('status')}>
                    {['Available', 'On Trip', 'In Shop', 'Retired'].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
              )}
            </div>
            <div className="mt-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? 'Saving…' : form.id ? 'Save changes' : 'Register vehicle'}</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

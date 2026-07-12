import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowRight, Check, Plus, Send, X as XIcon } from 'lucide-react'
import { api, getUser } from '../api'
import { useToast } from '../toast'
import {
  Avatar, Badge, Button, Card, DataTable, Drawer, ErrorBanner, Field,
  inputCls, Modal, ProgressBar, RiskBadge,
} from '../ui'

const EMPTY = {
  source: '', destination: '', vehicle_id: '', driver_id: '',
  cargo_weight: '', planned_distance: '', revenue: '',
}

// Segmented lifecycle indicator: Draft → Dispatched → Completed.
// success = reached · warning = current · danger = cancelled · slate = not reached.
function LifecycleDots({ trip }) {
  const stages = ['Draft', 'Dispatched', 'Completed']
  const idx = trip.status === 'Cancelled' ? 1 : stages.indexOf(trip.status)
  return (
    <span className="flex items-center gap-1" title={trip.status} aria-hidden>
      {stages.map((s, i) => {
        let cls = 'bg-slate-200'
        if (trip.status === 'Cancelled') cls = i <= idx ? 'bg-danger/70' : 'bg-slate-200'
        else if (i < idx) cls = 'bg-success/80'
        else if (i === idx) cls = trip.status === 'Completed' ? 'bg-success/80' : 'bg-warning'
        return <span key={s} className={`h-1 w-4 rounded-full ${cls}`} />
      })}
    </span>
  )
}

function Timeline({ trip }) {
  const steps = [
    { label: 'Created', at: trip.created_at, done: true },
    { label: 'Dispatched', at: trip.dispatched_at, done: !!trip.dispatched_at },
    trip.status === 'Cancelled'
      ? { label: 'Cancelled', at: null, done: true, tone: 'danger' }
      : { label: 'Completed', at: trip.completed_at, done: !!trip.completed_at },
  ]
  return (
    <ol className="relative ml-2 space-y-4 border-l border-border pl-5">
      {steps.map((s) => (
        <li key={s.label} className="relative">
          <span className={`absolute -left-[26px] top-0.5 flex size-3 items-center justify-center rounded-full border-2 border-white
            ${s.done ? (s.tone === 'danger' ? 'bg-danger' : 'bg-black') : 'bg-slate-200'}`} />
          <div className={`text-[13px] font-semibold ${s.done ? 'text-slate-900' : 'text-slate-400'}`}>{s.label}</div>
          {s.at && <div className="text-xs text-slate-400">{new Date(s.at).toLocaleString('en-IN')}</div>}
        </li>
      ))}
    </ol>
  )
}

export default function Trips() {
  const [trips, setTrips] = useState(null)
  const [form, setForm] = useState(null)
  const [completeFor, setCompleteFor] = useState(null)
  const [completion, setCompletion] = useState({ final_odometer: '', fuel_consumed: '' })
  const [selected, setSelected] = useState(null)
  const [cancelFor, setCancelFor] = useState(null)
  const [pool, setPool] = useState({ vehicles: [], drivers: [] })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [statusFilter, setStatusFilter] = useState('')
  const toast = useToast()
  const user = getUser()
  const role = user?.role
  const isDriver = role === 'driver'
  const canOperate = role === 'fleet_manager' || isDriver

  const load = () => {
    api.get('/trips').then((t) => {
      setTrips(t)
      setSelected((sel) => sel ? t.find((x) => x.id === sel.id) || null : null)
    }).catch((e) => setError(e.message))
  }
  useEffect(load, [])

  // Dropdowns are fed only by the server's dispatchable pools (rules 2/3/4).
  // Driver-role users are locked to their own Driver record (server-enforced too).
  async function openCreate() {
    setError('')
    const [vehicles, drivers] = await Promise.all([
      api.get('/vehicles/dispatchable'),
      api.get('/drivers/dispatchable'),
    ])
    let own = null
    if (isDriver) {
      own = drivers.find((d) => d.id === user.driver_id)
        || (await api.get('/drivers')).find((d) => d.id === user.driver_id)
        || null
    }
    setPool({ vehicles, drivers, own })
    setForm({ ...EMPTY, driver_id: isDriver ? String(user.driver_id ?? '') : '' })
  }

  async function save(e) {
    e.preventDefault()
    if (busy) return
    setError(''); setBusy(true)
    try {
      const t = await api.post('/trips', {
        ...form,
        vehicle_id: Number(form.vehicle_id),
        driver_id: Number(form.driver_id),
        cargo_weight: Number(form.cargo_weight),
        planned_distance: Number(form.planned_distance),
        revenue: Number(form.revenue || 0),
      })
      setForm(null)
      toast(`Trip #${t.id} created${t.risk_label ? ` — delay risk ${t.risk_label}` : ''}`)
      load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function action(path, successMsg) {
    if (busy) return
    setError(''); setBusy(true)
    try {
      const t = await api.post(path)
      if (successMsg) toast(successMsg(t))
      load()
    } catch (err) {
      setError(err.message)
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  async function submitComplete(e) {
    e.preventDefault()
    if (busy) return
    setError(''); setBusy(true)
    try {
      const t = await api.post(`/trips/${completeFor.id}/complete`, {
        final_odometer: Number(completion.final_odometer),
        fuel_consumed: Number(completion.fuel_consumed),
      })
      setCompleteFor(null)
      toast(`Trip #${t.id} completed — ${t.vehicle?.registration_number} and ${t.driver?.name} are Available again`)
      load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function confirmCancel() {
    const t = cancelFor
    setCancelFor(null)
    action(`/trips/${t.id}/cancel`,
      (r) => `Trip #${r.id} cancelled — ${r.vehicle?.registration_number} and ${r.driver?.name} reverted to Available`)
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const selectedVehicle = pool.vehicles.find((v) => v.id === Number(form?.vehicle_id))
  const overloaded = selectedVehicle && Number(form?.cargo_weight) > selectedVehicle.max_load_capacity

  // The literal "press the button" moments — retro variants live here and only here.
  // Backend re-validates every transition regardless of what the UI shows.
  function LifecycleButtons({ t, size = 'sm', stop = true }) {
    if (!canOperate) return null
    const halt = (e) => stop && e.stopPropagation()
    return (
      <span className="flex gap-2">
        {t.status === 'Draft' && (
          <Button size={size} variant="retro-gold" disabled={busy}
                  onClick={(e) => { halt(e); action(`/trips/${t.id}/dispatch`,
                    (r) => `Trip #${r.id} dispatched — ${r.vehicle?.registration_number} and ${r.driver?.name} are On Trip`) }}>
            <Send size={11} /> Dispatch
          </Button>
        )}
        {t.status === 'Dispatched' && (
          <>
            <Button size={size} variant="retro" disabled={busy}
                    onClick={(e) => { halt(e); setError(''); setCompletion({ final_odometer: t.vehicle?.odometer ?? '', fuel_consumed: '' }); setCompleteFor(t) }}>
              <Check size={11} /> Complete
            </Button>
            <Button size={size} variant="retro-ghost" disabled={busy}
                    onClick={(e) => { halt(e); setError(''); setCancelFor(t) }}>
              <XIcon size={11} /> Cancel
            </Button>
          </>
        )}
      </span>
    )
  }

  const rows = (trips || []).filter((t) => !statusFilter || t.status === statusFilter)

  const columns = [
    { key: 'id', label: 'ID', sortable: true, render: (t) => <span className="text-slate-400">#{t.id}</span> },
    { key: 'route', label: 'Route',
      render: (t) => (
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
          {t.source} <ArrowRight size={12} className="text-slate-300" /> {t.destination}
        </span>
      ) },
    { key: 'vehicle', label: 'Vehicle',
      render: (t) => <span className="text-slate-600">{t.vehicle?.registration_number}</span> },
    { key: 'driver', label: 'Driver',
      render: (t) => (
        <span className="flex items-center gap-2">
          <Avatar name={t.driver?.name} size="sm" />
          <span className="text-slate-600">{t.driver?.name}</span>
        </span>
      ) },
    { key: 'cargo_weight', label: 'Cargo (kg)', align: 'right', sortable: true,
      render: (t) => t.cargo_weight.toLocaleString('en-IN') },
    { key: 'planned_distance', label: 'Distance (km)', align: 'right', sortable: true,
      render: (t) => t.planned_distance.toLocaleString('en-IN') },
    { key: 'risk_score', label: 'Delay Risk', sortable: true,
      render: (t) => <RiskBadge label={t.risk_label} score={t.risk_score} /> },
    { key: 'status', label: 'Status', sortable: true,
      render: (t) => (
        <span className="flex flex-col gap-1.5">
          <Badge value={t.status} />
          <LifecycleDots trip={t} />
        </span>
      ) },
    { key: 'actions', label: '', render: (t) => <LifecycleButtons t={t} /> },
  ]

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-5 flex items-center justify-between">
        <p className="text-[10px] font-black uppercase italic tracking-widest text-slate-400">
          {trips ? `${trips.filter((t) => t.status === 'Dispatched').length} in transit · ${trips.filter((t) => t.status === 'Draft').length} pending dispatch${isDriver ? ' · showing your assigned trips only' : ''}` : ' '}
        </p>
        {canOperate && (
          <Button variant="retro" onClick={openCreate}><Plus size={12} /> New Trip</Button>
        )}
      </div>
      <ErrorBanner message={form || completeFor ? '' : error} onDismiss={() => setError('')} />

      <Card pad={false}>
        <DataTable
          columns={columns}
          data={rows}
          loading={!trips}
          searchKeys={['source', 'destination', 'vehicle.registration_number', 'driver.name']}
          searchPlaceholder="Search route, vehicle, driver…"
          emptyTitle="No trips match"
          emptyHint="Create a trip to get started."
          onRowClick={setSelected}
          toolbar={
            <select className={`${inputCls} !h-8 !w-36 !text-xs`} value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              {['Draft', 'Dispatched', 'Completed', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}
            </select>
          }
        />
      </Card>

      {/* Trip detail drawer */}
      {selected && (
        <Drawer title={`Trip #${selected.id} · ${selected.source} → ${selected.destination}`}
                onClose={() => setSelected(null)}>
          <ErrorBanner message={error} onDismiss={() => setError('')} />
          <div className="mb-5 flex items-center gap-2">
            <Badge value={selected.status} />
            <RiskBadge label={selected.risk_label} score={selected.risk_score} />
          </div>

          <div className="mb-5 grid grid-cols-2 gap-3 text-[13px]">
            <div className="rounded-xl border border-border p-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Vehicle</div>
              <div className="mt-1 font-semibold text-slate-900">{selected.vehicle?.registration_number}</div>
              <div className="text-xs text-slate-400">{selected.vehicle?.name_model}</div>
            </div>
            <div className="rounded-xl border border-border p-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Driver</div>
              <div className="mt-1 flex items-center gap-2 font-semibold text-slate-900">
                <Avatar name={selected.driver?.name} size="sm" /> {selected.driver?.name}
              </div>
            </div>
            <div className="rounded-xl border border-border p-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Cargo</div>
              <div className="mt-1 font-semibold text-slate-900">
                {selected.cargo_weight.toLocaleString('en-IN')} kg
                <span className="text-xs font-normal text-slate-400"> / {selected.vehicle?.max_load_capacity.toLocaleString('en-IN')} kg cap</span>
              </div>
              <ProgressBar className="mt-2"
                value={(selected.cargo_weight / (selected.vehicle?.max_load_capacity || 1)) * 100}
                tone={selected.cargo_weight / (selected.vehicle?.max_load_capacity || 1) > 0.9 ? 'warning' : 'black'} />
            </div>
            <div className="rounded-xl border border-border p-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Distance / Revenue</div>
              <div className="mt-1 font-semibold text-slate-900">{selected.planned_distance} km</div>
              <div className="text-xs text-slate-400">₹{(selected.revenue || 0).toLocaleString('en-IN')}</div>
            </div>
          </div>

          {selected.risk_reasons && (
            <div className="mb-5">
              <div className="mb-1.5 text-[10px] font-black uppercase tracking-widest text-slate-400">Risk factors</div>
              <div className="flex flex-wrap gap-1.5">
                {selected.risk_reasons.split('; ').map((r) => (
                  <span key={r} className="rounded-md border border-border bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600">{r}</span>
                ))}
              </div>
            </div>
          )}

          <div className="mb-5">
            <div className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">Lifecycle</div>
            <Timeline trip={selected} />
          </div>

          {selected.fuel_consumed != null && (
            <div className="mb-5 rounded-lg bg-slate-50 px-3 py-2 text-[13px] text-slate-600">
              Completed with <span className="font-bold">{selected.fuel_consumed} L</span> fuel,
              final odometer <span className="font-bold">{selected.final_odometer?.toLocaleString('en-IN')} km</span>.
            </div>
          )}

          <LifecycleButtons t={selected} size="md" stop={false} />
        </Drawer>
      )}

      {/* Create trip */}
      {form && (
        <Modal title="Create Trip" wide
               subtitle="Vehicle and driver lists contain only dispatch-eligible options — exclusions are enforced by the server."
               onClose={() => setForm(null)}>
          <ErrorBanner message={error} onDismiss={() => setError('')} />
          <form onSubmit={save}>
            <div className="grid grid-cols-2 gap-x-4">
              <Field label="Source">
                <input className={inputCls} required value={form.source} onChange={set('source')} />
              </Field>
              <Field label="Destination">
                <input className={inputCls} required value={form.destination} onChange={set('destination')} />
              </Field>
            </div>
            <Field label="Vehicle" hint={`${pool.vehicles.length} dispatchable — Retired, In Shop and On Trip vehicles are excluded`}>
              <select className={inputCls} required value={form.vehicle_id} onChange={set('vehicle_id')}>
                <option value="">Select vehicle…</option>
                {pool.vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.registration_number} — {v.name_model} · capacity {v.max_load_capacity} kg
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Driver"
                   hint={isDriver
                     ? 'Trips you create are assigned to you — enforced by the server'
                     : `${pool.drivers.length} eligible — Suspended and licence-expired drivers are excluded`}>
              {isDriver ? (
                <select className={`${inputCls} disabled:opacity-70`} disabled value={form.driver_id}>
                  <option value={user.driver_id ?? ''}>
                    {pool.own ? `${pool.own.name} (you) · safety ${pool.own.safety_score}/100` : 'Your driver profile'}
                  </option>
                </select>
              ) : (
                <select className={inputCls} required value={form.driver_id} onChange={set('driver_id')}>
                  <option value="">Select driver…</option>
                  {pool.drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} · safety {d.safety_score}/100 · licence valid till {d.license_expiry_date}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <div className="grid grid-cols-3 gap-x-4">
              <Field label="Cargo weight (kg)">
                <input className={inputCls} type="number" min="0" required
                       value={form.cargo_weight} onChange={set('cargo_weight')} />
              </Field>
              <Field label="Distance (km)">
                <input className={inputCls} type="number" min="1" required
                       value={form.planned_distance} onChange={set('planned_distance')} />
              </Field>
              <Field label="Revenue (₹)">
                <input className={inputCls} type="number" min="0"
                       value={form.revenue} onChange={set('revenue')} />
              </Field>
            </div>
            {overloaded && (
              <div className="mb-3 flex items-start gap-2 rounded-lg border-2 border-warning/60 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-800">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                <span>
                  Cargo {Number(form.cargo_weight).toLocaleString('en-IN')} kg exceeds {selectedVehicle.registration_number}'s
                  capacity of {selectedVehicle.max_load_capacity.toLocaleString('en-IN')} kg — the server will reject this trip.
                </span>
              </div>
            )}
            <div className="mt-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create trip'}</Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Cancel confirmation */}
      {cancelFor && (
        <Modal title={`Cancel Trip #${cancelFor.id}?`}
               subtitle={`${cancelFor.source} → ${cancelFor.destination} · ${cancelFor.vehicle?.registration_number} · ${cancelFor.driver?.name}`}
               onClose={() => setCancelFor(null)}>
          <p className="mb-5 text-sm text-slate-600">
            The trip will be marked <span className="font-bold">Cancelled</span> and both{' '}
            {cancelFor.vehicle?.registration_number} and {cancelFor.driver?.name} will revert
            to <span className="font-bold">Available</span>. This cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCancelFor(null)}>Keep trip</Button>
            <Button variant="retro-ghost" disabled={busy} onClick={confirmCancel}>
              <XIcon size={11} /> Cancel Trip
            </Button>
          </div>
        </Modal>
      )}

      {/* Complete trip */}
      {completeFor && (
        <Modal title={`Complete Trip #${completeFor.id}`}
               subtitle={`${completeFor.source} → ${completeFor.destination} · ${completeFor.vehicle?.registration_number}`}
               onClose={() => setCompleteFor(null)}>
          <ErrorBanner message={error} onDismiss={() => setError('')} />
          <form onSubmit={submitComplete}>
            <Field label="Final odometer (km)"
                   hint={`Current odometer: ${completeFor.vehicle?.odometer?.toLocaleString('en-IN')} km — the server rejects lower values`}>
              <input className={inputCls} type="number" min="0" step="0.1" required
                     value={completion.final_odometer}
                     onChange={(e) => setCompletion({ ...completion, final_odometer: e.target.value })} />
            </Field>
            <Field label="Fuel consumed (liters)">
              <input className={inputCls} type="number" min="0" step="0.1" required
                     value={completion.fuel_consumed}
                     onChange={(e) => setCompletion({ ...completion, fuel_consumed: e.target.value })} />
            </Field>
            <div className="mt-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setCompleteFor(null)}>Cancel</Button>
              <Button type="submit" variant="retro" disabled={busy}><Check size={11} /> Complete Trip</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

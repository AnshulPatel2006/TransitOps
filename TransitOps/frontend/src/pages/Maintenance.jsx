import { useEffect, useState } from 'react'
import { Check, Plus, Wrench } from 'lucide-react'
import { api, getUser } from '../api'
import { useToast } from '../toast'
import {
  Badge, Button, Card, DataTable, ErrorBanner, Field, inputCls, Modal,
} from '../ui'

const EMPTY = { vehicle_id: '', description: '', type: 'Oil Change', cost: '' }

export default function Maintenance() {
  const [logs, setLogs] = useState(null)
  const [vehicles, setVehicles] = useState([])
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [vehicleFilter, setVehicleFilter] = useState('')
  const toast = useToast()
  const isManager = getUser()?.role === 'fleet_manager'

  const load = () => {
    Promise.all([api.get('/maintenance'), api.get('/vehicles')])
      .then(([l, v]) => { setLogs(l); setVehicles(v) })
      .catch((e) => setError(e.message))
  }
  useEffect(load, [])

  async function save(e) {
    e.preventDefault()
    if (busy) return
    setError(''); setBusy(true)
    try {
      const log = await api.post('/maintenance', {
        ...form,
        vehicle_id: Number(form.vehicle_id),
        cost: Number(form.cost || 0),
      })
      setForm(null)
      toast(`Work order #${log.id} opened — ${log.vehicle?.registration_number} is In Shop and hidden from dispatch`)
      load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function close(id) {
    if (busy) return
    setError(''); setBusy(true)
    try {
      const log = await api.post(`/maintenance/${id}/close`)
      toast(`Work order #${log.id} closed — ${log.vehicle?.registration_number} is ${log.vehicle?.status}`)
      load()
    } catch (err) {
      setError(err.message)
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const rows = (logs || []).filter((l) => !vehicleFilter || l.vehicle_id === Number(vehicleFilter))
  const activeCount = (logs || []).filter((l) => l.status === 'Active').length

  const columns = [
    { key: 'id', label: 'ID', sortable: true, render: (l) => <span className="text-slate-400">#{l.id}</span> },
    { key: 'vehicle', label: 'Vehicle',
      render: (l) => <span className="font-semibold text-slate-900">{l.vehicle?.registration_number}</span> },
    { key: 'type', label: 'Type', sortable: true },
    { key: 'description', label: 'Description',
      render: (l) => <span className="block max-w-64 truncate text-slate-600" title={l.description}>{l.description}</span> },
    { key: 'cost', label: 'Cost (₹)', align: 'right', sortable: true,
      render: (l) => l.cost.toLocaleString() },
    { key: 'created_at', label: 'Opened', sortable: true,
      render: (l) => <span className="text-slate-400">{new Date(l.created_at).toLocaleDateString()}</span> },
    { key: 'status', label: 'Status', sortable: true, render: (l) => <Badge value={l.status} /> },
    { key: 'actions', label: '',
      render: (l) => isManager && l.status === 'Active' && (
        <Button variant="success" size="sm" disabled={busy} onClick={() => close(l.id)}>
          <Check size={12} /> Close — vehicle → Available
        </Button>
      ) },
  ]

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[10px] font-black uppercase italic tracking-widest text-slate-400">
          {logs ? `${activeCount} active work orders · ${logs.length} total` : ' '}
        </p>
        {isManager && (
          <Button onClick={() => { setError(''); setForm({ ...EMPTY }) }}>
            <Plus size={14} /> Open work order
          </Button>
        )}
      </div>
      <ErrorBanner message={form ? '' : error} onDismiss={() => setError('')} />

      <Card pad={false}>
        <DataTable
          columns={columns}
          data={rows}
          loading={!logs}
          searchKeys={['vehicle.registration_number', 'type', 'description']}
          searchPlaceholder="Search vehicle, type, description…"
          emptyTitle="No maintenance records"
          emptyHint="Open a work order to take a vehicle into the shop."
          toolbar={
            <select className={`${inputCls} !h-8 !w-52 !text-xs`} value={vehicleFilter}
                    onChange={(e) => setVehicleFilter(e.target.value)} aria-label="Filter by vehicle">
              <option value="">All vehicles</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>{v.registration_number} — {v.name_model}</option>
              ))}
            </select>
          }
        />
      </Card>

      {form && (
        <Modal title="Open work order"
               subtitle="The vehicle is set to In Shop and removed from all dispatch pools until the order is closed."
               onClose={() => setForm(null)}>
          <ErrorBanner message={error} onDismiss={() => setError('')} />
          <form onSubmit={save}>
            <Field label="Vehicle">
              <select className={inputCls} required value={form.vehicle_id} onChange={set('vehicle_id')}>
                <option value="">Select vehicle…</option>
                {vehicles
                  .filter((v) => v.status === 'Available' || v.status === 'In Shop')
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.registration_number} — {v.name_model} ({v.status})
                      {v.maintenance_flag === 1 ? ' · AI recommended' : ''}
                    </option>
                  ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-x-4">
              <Field label="Type">
                <select className={inputCls} value={form.type} onChange={set('type')}>
                  {['Oil Change', 'Brake Service', 'Tyres', 'Engine', 'General Service', 'Other']
                    .map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Estimated cost (₹)">
                <input className={inputCls} type="number" min="0" value={form.cost} onChange={set('cost')} />
              </Field>
            </div>
            <Field label="Description">
              <textarea className={inputCls} rows="3" required
                        value={form.description} onChange={set('description')} />
            </Field>
            <div className="mt-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}><Wrench size={14} /> {busy ? 'Opening…' : 'Open — vehicle → In Shop'}</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

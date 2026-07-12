import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { api, getUser } from '../api'
import { useToast } from '../toast'
import {
  Avatar, Badge, Button, Card, DataTable, ErrorBanner, Field, inputCls,
  Modal, ProgressBar,
} from '../ui'

const EMPTY = {
  name: '', license_number: '', license_category: 'LMV',
  license_expiry_date: '', contact_number: '', safety_score: 80,
}

function ExpiryCell({ expiry }) {
  const days = Math.ceil((new Date(expiry) - new Date()) / 86400000)
  if (days < 0) return (
    <span className="badge-retro !text-danger">
      <span className="size-1.5 animate-pulse rounded-full bg-danger" />
      Expired {-days}d
    </span>
  )
  if (days <= 30) return (
    <span className="badge-retro !text-warning">
      <span className="size-1.5 rounded-full bg-warning" />
      {days}d left
    </span>
  )
  return <span className="text-xs tabular-nums text-slate-400">{expiry}</span>
}

export default function Drivers() {
  const [drivers, setDrivers] = useState(null)
  const [tripCounts, setTripCounts] = useState({})
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const role = getUser()?.role
  const isManager = role === 'fleet_manager'
  const isSafety = role === 'safety_officer'
  const canEdit = isManager || isSafety

  const load = () => {
    Promise.all([api.get('/drivers'), api.get('/trips?status=Completed')])
      .then(([d, trips]) => {
        setDrivers(d)
        const counts = {}
        trips.forEach((t) => { counts[t.driver_id] = (counts[t.driver_id] || 0) + 1 })
        setTripCounts(counts)
      })
      .catch((e) => setError(e.message))
  }
  useEffect(load, [])

  async function save(e) {
    e.preventDefault()
    if (busy) return
    setError(''); setBusy(true)
    try {
      const body = { ...form, safety_score: Number(form.safety_score) }
      if (form.id) await api.put(`/drivers/${form.id}`, body)
      else await api.post('/drivers', body)
      toast(`${body.name} ${form.id ? 'updated' : 'registered'}`)
      setForm(null)
      load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const columns = [
    { key: 'name', label: 'Driver', sortable: true,
      render: (d) => (
        <span className="flex items-center gap-2.5">
          <Avatar name={d.name} size="sm" />
          <span className="font-semibold text-slate-900">{d.name}</span>
        </span>
      ) },
    { key: 'license_number', label: 'License', render: (d) => <span className="text-slate-600">{d.license_number}</span> },
    { key: 'license_category', label: 'Category' },
    { key: 'license_expiry_date', label: 'License Expiry', sortable: true,
      render: (d) => <ExpiryCell expiry={d.license_expiry_date} /> },
    { key: 'contact_number', label: 'Contact', render: (d) => <span className="text-slate-400">{d.contact_number}</span> },
    { key: 'safety_score', label: 'Safety Score', sortable: true,
      render: (d) => (
        <span className="flex w-32 items-center gap-2">
          <ProgressBar value={d.safety_score}
                       tone={d.safety_score >= 75 ? 'success' : d.safety_score >= 50 ? 'warning' : 'danger'}
                       className="flex-1" />
          <span className="w-7 text-right text-xs font-bold tabular-nums">{d.safety_score}</span>
        </span>
      ) },
    { key: 'trips', label: 'Trips', align: 'right', sortable: true,
      sortValue: (d) => tripCounts[d.id] || 0,
      render: (d) => <span className="tabular-nums">{tripCounts[d.id] || 0}</span> },
    { key: 'status', label: 'Status', sortable: true, render: (d) => <Badge value={d.status} /> },
    ...(canEdit ? [{
      key: 'actions', label: '',
      render: (d) => (
        <Button variant="ghost" size="sm"
                onClick={(e) => { e.stopPropagation(); setError(''); setForm({ ...d }) }}>
          Edit
        </Button>
      ),
    }] : []),
  ]

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[10px] font-black uppercase italic tracking-widest text-slate-400">
          {drivers ? `${drivers.length} drivers · ${drivers.filter((d) => {
            const days = Math.ceil((new Date(d.license_expiry_date) - new Date()) / 86400000)
            return days <= 30
          }).length} with licence attention needed` : ' '}
        </p>
        {isManager && (
          <Button variant="retro" onClick={() => { setError(''); setForm({ ...EMPTY }) }}>
            <Plus size={12} /> Register Driver
          </Button>
        )}
      </div>
      <ErrorBanner message={form ? '' : error} onDismiss={() => setError('')} />

      <Card pad={false}>
        <DataTable
          columns={columns}
          data={drivers || []}
          loading={!drivers}
          searchKeys={['name', 'license_number']}
          searchPlaceholder="Search name or license…"
          emptyTitle="No drivers found"
        />
      </Card>

      {form && (
        <Modal title={form.id ? `Edit ${form.name}` : 'Add driver'}
               subtitle={isSafety
                 ? 'Safety officers edit compliance fields only — name and contact are roster admin (server-enforced).'
                 : 'Suspended or licence-expired drivers are excluded from dispatch by the server.'}
               onClose={() => setForm(null)}>
          <ErrorBanner message={error} onDismiss={() => setError('')} />
          <form onSubmit={save}>
            <Field label={isSafety ? 'Full name (locked — roster admin)' : 'Full name'}>
              <input className={`${inputCls} disabled:opacity-60`} required disabled={isSafety}
                     value={form.name} onChange={set('name')} />
            </Field>
            <div className="grid grid-cols-2 gap-x-4">
              <Field label="License number">
                <input className={inputCls} required value={form.license_number} onChange={set('license_number')} />
              </Field>
              <Field label="License category">
                <select className={inputCls} value={form.license_category} onChange={set('license_category')}>
                  {['LMV', 'HMV', 'MCWG'].map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="License expiry date">
                <input className={inputCls} type="date" required
                       value={form.license_expiry_date} onChange={set('license_expiry_date')} />
              </Field>
              <Field label={isSafety ? 'Contact (locked — roster admin)' : 'Contact number'}>
                <input className={`${inputCls} disabled:opacity-60`} required disabled={isSafety}
                       value={form.contact_number} onChange={set('contact_number')} />
              </Field>
              <Field label="Safety score (0–100)">
                <input className={inputCls} type="number" min="0" max="100"
                       value={form.safety_score} onChange={set('safety_score')} />
              </Field>
              {form.id && (
                <Field label="Status">
                  <select className={inputCls} value={form.status} onChange={set('status')}>
                    {['Available', 'On Trip', 'Off Duty', 'Suspended'].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
              )}
            </div>
            <div className="mt-2 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setForm(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? 'Saving…' : form.id ? 'Save changes' : 'Add driver'}</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Truck } from 'lucide-react'
import { api, setSession } from '../api'
import { Field, inputCls, Button, ErrorBanner } from '../ui'

const ROLES = [
  ['fleet_manager', 'Fleet Manager'],
  ['driver', 'Driver'],
  ['safety_officer', 'Safety Officer'],
  ['financial_analyst', 'Financial Analyst'],
]

const DEMO_ACCOUNTS = [
  ['manager@transitops.com', 'Fleet Manager'],
  ['driver@transitops.com', 'Driver'],
  ['safety@transitops.com', 'Safety Officer'],
  ['finance@transitops.com', 'Financial Analyst'],
]

const PITCH = [
  'Server-enforced dispatch rules — capacity, licences, availability',
  'Predictive maintenance from fleet usage anomalies',
  'Delay-risk scoring on every trip before dispatch',
  'Cost, fuel-efficiency and ROI analytics with CSV export',
]

export default function Login() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'fleet_manager' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      const data = mode === 'login'
        ? await api.post('/auth/login', { email: form.email, password: form.password })
        : await api.post('/auth/signup', form)
      setSession(data.access_token, data.user)
      navigate('/')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-white">
      {/* Brand panel — the dark slate card treatment, VendorSync style */}
      <div className="hidden w-[44%] flex-col justify-between bg-slate-900 p-10 lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-white text-slate-900">
            <Truck size={18} />
          </span>
          <span className="text-lg font-black uppercase italic tracking-tight text-white">
            TransitOps
          </span>
        </div>
        <div>
          <h1 className="max-w-md text-4xl font-black uppercase italic leading-[1.05] tracking-tighter text-white">
            Fleet operations, governed by rules.
          </h1>
          <ul className="mt-8 space-y-3">
            {PITCH.map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-sm text-slate-300">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-400" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[10px] font-black uppercase italic tracking-widest text-slate-500">
          TransitOps · Smart Transport Operations
        </p>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-black uppercase italic tracking-tighter text-slate-900">
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </h2>
          <p className="mb-6 mt-1 text-sm text-slate-400">
            {mode === 'login' ? 'Welcome back. Enter your credentials.' : 'Role determines your workspace permissions.'}
          </p>

          <ErrorBanner message={error} onDismiss={() => setError('')} />
          <form onSubmit={submit}>
            {mode === 'signup' && (
              <>
                <Field label="Full name">
                  <input className={inputCls} required value={form.name} onChange={set('name')} />
                </Field>
                <Field label="Role">
                  <select className={inputCls} value={form.role} onChange={set('role')}>
                    {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </Field>
              </>
            )}
            <Field label="Email">
              <input className={inputCls} type="email" required autoComplete="email"
                     value={form.email} onChange={set('email')} />
            </Field>
            <Field label="Password">
              <input className={inputCls} type="password" required
                     autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                     value={form.password} onChange={set('password')} />
            </Field>
            <Button className="mt-1 w-full" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
            </Button>
          </form>

          <button
            className="mt-4 text-[13px] font-semibold text-slate-900 hover:underline"
            onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError('') }}>
            {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>

          <div className="card-apple mt-8 !p-4">
            <div className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
              Demo accounts <span className="font-bold normal-case tracking-normal">(password: Demo@123)</span>
            </div>
            <div className="space-y-1">
              {DEMO_ACCOUNTS.map(([email, role]) => (
                <button key={email}
                  className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-slate-600 transition hover:bg-slate-50"
                  onClick={() => { setMode('login'); setForm({ ...form, email, password: 'Demo@123' }) }}>
                  <span>{email}</span>
                  <span className="text-slate-400">{role}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

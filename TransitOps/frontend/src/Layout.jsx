import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, Fuel, LayoutDashboard, LogOut, Route as RouteIcon,
  Truck, Users, Wrench,
} from 'lucide-react'
import { api, getUser, clearSession } from './api'
import { Avatar } from './ui'

const ROLE_LABELS = {
  fleet_manager: 'Fleet Manager',
  driver: 'Driver',
  safety_officer: 'Safety Officer',
  financial_analyst: 'Financial Analyst',
}

// Role-based nav mirrors the server's RBAC (which re-enforces everything):
// drivers/safety never see finance pages, analysts never see maintenance, etc.
const ALL = ['fleet_manager', 'driver', 'safety_officer', 'financial_analyst']
const NAV = [
  { section: 'Operations', items: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ALL },
    { to: '/trips', label: 'Trips', icon: RouteIcon, roles: ALL },
    { to: '/maintenance', label: 'Maintenance', icon: Wrench, roles: ['fleet_manager'] },
  ]},
  { section: 'Fleet', items: [
    { to: '/vehicles', label: 'Vehicles', icon: Truck, roles: ALL },
    { to: '/drivers', label: 'Drivers', icon: Users, roles: ['fleet_manager', 'safety_officer'] },
  ]},
  { section: 'Finance', items: [
    { to: '/finance', label: 'Fuel & Expenses', icon: Fuel, roles: ['fleet_manager', 'financial_analyst'] },
    { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['fleet_manager', 'financial_analyst'] },
  ]},
]

const TITLES = {
  '/': 'Fleet Command', '/trips': 'Dispatch Log', '/maintenance': 'Service Bay',
  '/vehicles': 'Fleet Registry', '/drivers': 'Driver Roster',
  '/finance': 'Cost Ledger', '/reports': 'Analytics',
}

function SystemStatus() {
  const [ok, setOk] = useState(null)
  useEffect(() => {
    fetch('/api/health').then((r) => setOk(r.ok)).catch(() => setOk(false))
  }, [])
  if (ok === null) return null
  return (
    <span className="hidden items-center gap-2 md:inline-flex">
      <span className={`h-2 w-2 rounded-full ${ok ? 'bg-emerald-500 animate-pulse' : 'bg-danger'}`} />
      <span className="text-[10px] font-black uppercase italic tracking-widest text-slate-400">
        {ok ? 'Fleet Grid: Online & Synchronized' : 'Fleet Grid: Offline'}
      </span>
    </span>
  )
}

export default function Layout() {
  const user = getUser()
  const navigate = useNavigate()
  const location = useLocation()

  // Keep the cached session user in sync with the server (e.g. driver_id link)
  useEffect(() => {
    api.get('/auth/me')
      .then((u) => localStorage.setItem('user', JSON.stringify(u)))
      .catch(() => {})
  }, [])

  return (
    <div className="flex min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-20 flex w-56 flex-col border-r border-border bg-white">
        <div className="flex items-center gap-2.5 px-4 py-5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-black text-white">
            <Truck size={15} strokeWidth={2.2} />
          </span>
          <div>
            <div className="text-[15px] font-black uppercase italic leading-tight tracking-tight text-slate-900">
              TransitOps
            </div>
            <div className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400">
              Fleet Intelligence
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-1">
          {NAV
            .map(({ section, items }) => ({
              section,
              items: items.filter((i) => i.roles.includes(user?.role)),
            }))
            .filter(({ items }) => items.length > 0)
            .map(({ section, items }) => (
            <div key={section}>
              <div className="mb-1 px-2 text-[9px] font-black uppercase italic tracking-widest text-slate-300">
                {section}
              </div>
              {items.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} end={to === '/'}
                  className={({ isActive }) =>
                    `sidebar-link mb-0.5 ${isActive ? 'sidebar-link-active' : ''}`
                  }>
                  <Icon size={15} strokeWidth={2} />
                  {label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="border-t border-border p-3">
          <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
            <Avatar name={user?.name} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-slate-900">{user?.name}</div>
              <div className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {ROLE_LABELS[user?.role]}
              </div>
            </div>
            <button
              onClick={() => { clearSession(); navigate('/login') }}
              aria-label="Sign out" title="Sign out"
              className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-900">
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      <div className="ml-56 flex flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-white/80 px-6 backdrop-blur-md">
          <h1 className="text-lg font-black uppercase italic tracking-tighter text-slate-900">
            {TITLES[location.pathname] || 'TransitOps'}
          </h1>
          <SystemStatus />
        </header>
        <main key={location.pathname} className="fade-up flex-1 p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

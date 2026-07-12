import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Legend,
  BarChart, Bar, AreaChart, Area,
} from "recharts";
import {
  LayoutDashboard, Truck, Users, Route, Wrench, CircleDollarSign,
  BarChart3, Settings, LogOut, Search, Bell, Sun, Moon, Menu, X,
  Plus, TrendingUp, TrendingDown, MapPin, Clock, AlertTriangle,
  CheckCircle2, Car, Activity, ChevronDown, Filter, MoreVertical,
  Shield, Calendar, Fuel, ArrowUpRight, ArrowDownRight, Zap,
  Package, Sparkles, ChevronLeft, ChevronRight, Gauge, UserCheck,
  FileWarning, Inbox, Mail, Lock, User, Check, ArrowRight,
  PlayCircle, Star, Eye, EyeOff, Navigation,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  DATA                                                               */
/* ------------------------------------------------------------------ */

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "vehicles", label: "Vehicles", icon: Truck },
  { id: "drivers", label: "Drivers", icon: Users },
  { id: "trips", label: "Trips", icon: Route },
  { id: "maintenance", label: "Maintenance", icon: Wrench },
  { id: "expenses", label: "Expenses", icon: CircleDollarSign },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

const KPI_DATA = [
  { label: "Active Vehicles", value: 128, suffix: "", icon: Truck, trend: 4.2, tone: "blue" },
  { label: "Available", value: 34, suffix: "", icon: CheckCircle2, trend: 2.1, tone: "emerald" },
  { label: "In Maintenance", value: 9, suffix: "", icon: Wrench, trend: -1.4, tone: "amber" },
  { label: "Active Trips", value: 61, suffix: "", icon: Route, trend: 8.6, tone: "blue" },
  { label: "Pending Trips", value: 17, suffix: "", icon: Clock, trend: 3.0, tone: "amber" },
  { label: "Drivers On Duty", value: 84, suffix: "", icon: UserCheck, trend: 1.2, tone: "emerald" },
  { label: "Fleet Utilization", value: 78, suffix: "%", icon: Gauge, trend: 5.4, tone: "blue" },
  { label: "Revenue (MTD)", value: 214300, prefix: "$", icon: TrendingUp, trend: 12.3, tone: "emerald" },
  { label: "Profit Margin", value: 31, suffix: "%", icon: Sparkles, trend: -0.8, tone: "red" },
];

const VEHICLE_STATUS = [
  { name: "Available", value: 34, color: "#10B981" },
  { name: "On Trip", value: 61, color: "#2563EB" },
  { name: "In Shop", value: 9, color: "#F59E0B" },
  { name: "Retired", value: 6, color: "#EF4444" },
];

const REVENUE_DATA = [
  { month: "Feb", revenue: 168, expense: 121 },
  { month: "Mar", revenue: 182, expense: 130 },
  { month: "Apr", revenue: 175, expense: 128 },
  { month: "May", revenue: 196, expense: 138 },
  { month: "Jun", revenue: 203, expense: 142 },
  { month: "Jul", revenue: 214, expense: 147 },
];

const FUEL_DATA = [
  { day: "Mon", liters: 420 },
  { day: "Tue", liters: 512 },
  { day: "Wed", liters: 388 },
  { day: "Thu", liters: 601 },
  { day: "Fri", liters: 545 },
  { day: "Sat", liters: 322 },
  { day: "Sun", liters: 210 },
];

const TRIPS_DATA = [
  { week: "W1", trips: 88 },
  { week: "W2", trips: 104 },
  { week: "W3", trips: 96 },
  { week: "W4", trips: 132 },
  { week: "W5", trips: 118 },
  { week: "W6", trips: 145 },
];

const ACTIVITY_FEED = [
  { id: 1, text: "Trip TR-2291 dispatched to Ahmedabad Hub", time: "2m ago", icon: Route, tone: "blue" },
  { id: 2, text: "Vehicle GJ-01-AB-4521 completed service", time: "18m ago", icon: Wrench, tone: "amber" },
  { id: 3, text: "Driver Rakesh Patel clocked in", time: "34m ago", icon: UserCheck, tone: "emerald" },
  { id: 4, text: "Invoice #INV-8823 marked paid", time: "1h ago", icon: CircleDollarSign, tone: "emerald" },
  { id: 5, text: "Vehicle GJ-05-CT-1187 flagged for inspection", time: "3h ago", icon: AlertTriangle, tone: "red" },
];

const LICENSE_EXPIRY = [
  { name: "Meera Shah", role: "Driver", expires: "3 days", urgent: true },
  { name: "Vehicle GJ-01-XZ-9081", role: "Fitness Cert.", expires: "6 days", urgent: true },
  { name: "Anil Kumar", role: "Driver", expires: "14 days", urgent: false },
  { name: "Vehicle GJ-09-LM-2210", role: "Insurance", expires: "21 days", urgent: false },
];

const NOTIFICATIONS = [
  { id: 1, title: "Maintenance overdue", body: "GJ-05-CT-1187 is 4 days past its service window.", time: "10m ago", tone: "red" },
  { id: 2, title: "Trip completed", body: "TR-2277 arrived at destination on schedule.", time: "42m ago", tone: "emerald" },
  { id: 3, title: "New driver approved", body: "Sunita Rao passed onboarding checks.", time: "2h ago", tone: "blue" },
];

const VEHICLES = [
  { id: "GJ-01-AB-4521", model: "Tata Ace Gold", type: "Mini Truck", capacity: "750 kg", odo: "48,120 km", status: "Available" },
  { id: "GJ-03-XT-7710", model: "Ashok Leyland Dost+", type: "LCV", capacity: "1,250 kg", odo: "112,340 km", status: "On Trip" },
  { id: "GJ-05-CT-1187", model: "Mahindra Bolero Pik-up", type: "Pickup", capacity: "1,700 kg", odo: "203,880 km", status: "In Shop" },
  { id: "GJ-01-XZ-9081", model: "Eicher Pro 2049", type: "Truck", capacity: "4,900 kg", odo: "76,540 km", status: "On Trip" },
  { id: "GJ-09-LM-2210", model: "Tata 407 Gold", type: "Truck", capacity: "2,500 kg", odo: "58,220 km", status: "Available" },
  { id: "GJ-02-QW-3345", model: "Force Traveller", type: "Van", capacity: "1,050 kg", odo: "301,150 km", status: "Retired" },
];

const DRIVERS = [
  { name: "Rakesh Patel", license: "GJ-DL-88213", phone: "+91 98250 11223", score: 96, status: "On Duty", expires: "Aug 2027" },
  { name: "Meera Shah", license: "GJ-DL-77120", phone: "+91 99040 22110", score: 88, status: "On Duty", expires: "Jul 2026" },
  { name: "Anil Kumar", license: "GJ-DL-55341", phone: "+91 97260 88932", score: 91, status: "Off Duty", expires: "Dec 2026" },
  { name: "Sunita Rao", license: "GJ-DL-90212", phone: "+91 96380 44521", score: 99, status: "On Duty", expires: "Mar 2028" },
  { name: "Vikram Joshi", license: "GJ-DL-33987", phone: "+91 98980 77341", score: 74, status: "On Leave", expires: "Jun 2026" },
  { name: "Farah Sheikh", license: "GJ-DL-12094", phone: "+91 90540 66210", score: 93, status: "On Duty", expires: "Jan 2027" },
];

const LANDING_STATS = [
  { label: "Vehicles tracked", value: "128" },
  { label: "On-time delivery", value: "96%" },
  { label: "States covered", value: "6" },
  { label: "Dispatched this month", value: "₹21.4L" },
];

const LANDING_FEATURES = [
  { title: "Fleet Registry", body: "Every vehicle, its papers and its odometer, kept in one searchable manifest.", icon: Truck, tone: "blue" },
  { title: "Live Trip Tracking", body: "Dispatch a trip and watch it move from pickup to delivery in real time.", icon: Route, tone: "amber" },
  { title: "Maintenance Alerts", body: "Service windows and fitness certificates flagged before they lapse.", icon: Wrench, tone: "emerald" },
  { title: "Driver Safety Scores", body: "Every driver rated on braking, idling and on-time delivery.", icon: Shield, tone: "blue" },
];

const PRICING_PLANS = [
  {
    name: "Starter", price: "Free", period: "14-day trial", tone: "blue", featured: false,
    tagline: "For owner-operators testing the console.",
    features: ["Up to 5 vehicles", "Live trip tracking", "Basic maintenance alerts", "1 dispatcher seat"],
    cta: "Start free",
  },
  {
    name: "Growth", price: "₹4,999", period: "/ month per 10 vehicles", tone: "amber", featured: true,
    tagline: "For fleets running daily multi-city dispatch.",
    features: ["Unlimited vehicles", "Driver safety scoring", "Fuel & expense tracking", "Priority maintenance queue", "5 dispatcher seats"],
    cta: "Start free trial",
  },
  {
    name: "Enterprise", price: "Custom", period: "billed annually", tone: "blue", featured: false,
    tagline: "For operators running multiple depots.",
    features: ["Multi-depot control tower", "Custom reporting & API access", "Dedicated onboarding", "Unlimited seats", "SLA-backed support"],
    cta: "Talk to sales",
  },
];

/* ------------------------------------------------------------------ */
/*  THEME TOKENS                                                       */
/* ------------------------------------------------------------------ */

const tone = (t, dark) => ({
  blue: { text: "text-blue-500", bg: dark ? "bg-blue-500/15" : "bg-blue-50", ring: "ring-blue-500/20", solid: "bg-blue-600" },
  emerald: { text: "text-emerald-500", bg: dark ? "bg-emerald-500/15" : "bg-emerald-50", ring: "ring-emerald-500/20", solid: "bg-emerald-500" },
  amber: { text: "text-amber-500", bg: dark ? "bg-amber-500/15" : "bg-amber-50", ring: "ring-amber-500/20", solid: "bg-amber-500" },
  red: { text: "text-red-500", bg: dark ? "bg-red-500/15" : "bg-red-50", ring: "ring-red-500/20", solid: "bg-red-500" },
}[t]);

const STATUS_STYLE = {
  Available: "bg-emerald-500/15 text-emerald-500 ring-1 ring-emerald-500/30",
  "On Trip": "bg-blue-500/15 text-blue-500 ring-1 ring-blue-500/30",
  "In Shop": "bg-amber-500/15 text-amber-500 ring-1 ring-amber-500/30",
  Retired: "bg-red-500/15 text-red-500 ring-1 ring-red-500/30",
  "On Duty": "bg-emerald-500/15 text-emerald-500 ring-1 ring-emerald-500/30",
  "Off Duty": "bg-slate-500/15 text-slate-400 ring-1 ring-slate-500/30",
  "On Leave": "bg-amber-500/15 text-amber-500 ring-1 ring-amber-500/30",
};

/* ------------------------------------------------------------------ */
/*  UTILITIES                                                          */
/* ------------------------------------------------------------------ */

function cx(...args) {
  return args.filter(Boolean).join(" ");
}

function useCountUp(target, duration = 1100, start = false) {
  const [value, setValue] = useState(0);
  const raf = useRef(null);
  useEffect(() => {
    if (!start) return;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(target * eased);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration, start]);
  return value;
}

function formatNumber(n, prefix = "", suffix = "") {
  const rounded = Math.round(n);
  const withCommas = rounded.toLocaleString("en-IN");
  return `${prefix}${withCommas}${suffix}`;
}

/* ------------------------------------------------------------------ */
/*  SMALL COMPONENTS                                                   */
/* ------------------------------------------------------------------ */

function GlassCard({ children, dark, className = "", hover = true, style }) {
  return (
    <div
      style={style}
      className={cx(
        "relative rounded-lg border transition-all duration-300",
        dark ? "bg-slate-900/90 border-slate-800" : "bg-white border-slate-200",
        hover && (dark
          ? "hover:border-amber-500/40 hover:-translate-y-0.5"
          : "hover:border-blue-300 hover:-translate-y-0.5"),
        "shadow-sm",
        className
      )}
    >
      {/* manifest-ticket perforation rule */}
      <div
        className="absolute -top-px left-4 right-4 h-px"
        style={{
          backgroundImage: `linear-gradient(to right, ${dark ? "#334155" : "#CBD5E1"} 50%, transparent 50%)`,
          backgroundSize: "6px 1px",
        }}
      />
      {children}
    </div>
  );
}

function SkeletonBlock({ dark, className }) {
  return (
    <div
      className={cx(
        "rounded-lg animate-pulse",
        dark ? "bg-slate-800/70" : "bg-slate-200/80",
        className
      )}
    />
  );
}

function StatCard({ item, dark, loading, delay }) {
  const t = tone(item.tone, dark);
  const val = useCountUp(item.value, 1200, !loading);
  const positive = item.trend >= 0;
  return (
    <GlassCard
      dark={dark}
      className="p-5 relative overflow-hidden group"
      style={{ animation: loading ? undefined : `fadeSlideUp .5s ease both`, animationDelay: `${delay}ms` }}
    >
      <div className={cx("absolute top-0 left-4 right-4 h-0.5 rounded-full opacity-70 transition-opacity group-hover:opacity-100", t.solid)} />
      {loading ? (
        <div className="space-y-3">
          <SkeletonBlock dark={dark} className="h-4 w-24" />
          <SkeletonBlock dark={dark} className="h-7 w-20" />
          <SkeletonBlock dark={dark} className="h-3 w-16" />
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between">
            <span className={cx("text-xs font-medium tracking-wide uppercase", dark ? "text-slate-400" : "text-slate-500")}>
              {item.label}
            </span>
            <div className={cx("p-2 rounded-md ring-1", t.bg, t.ring)}>
              <item.icon className={cx("w-4 h-4", t.text)} strokeWidth={2.25} />
            </div>
          </div>
          <div className={cx("mt-3 font-ticket text-2xl font-semibold tracking-tight", dark ? "text-white" : "text-slate-900")}>
            {formatNumber(val, item.prefix, item.suffix)}
          </div>
          <div className="mt-2 flex items-center gap-1">
            {positive ? (
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <ArrowDownRight className="w-3.5 h-3.5 text-red-500" />
            )}
            <span className={cx("text-xs font-medium", positive ? "text-emerald-500" : "text-red-500")}>
              {Math.abs(item.trend)}%
            </span>
            <span className={cx("text-xs", dark ? "text-slate-500" : "text-slate-400")}>vs last month</span>
          </div>
        </>
      )}
    </GlassCard>
  );
}

function EmptyState({ dark, title, body, icon: Icon = Inbox }) {
  return (
    <GlassCard dark={dark} className="p-14 flex flex-col items-center text-center" hover={false}>
      <div className="relative mb-5">
        <div className={cx("absolute inset-0 blur-2xl opacity-40 rounded-full", dark ? "bg-blue-500" : "bg-blue-400")} />
        <div className={cx("relative w-16 h-16 rounded-2xl flex items-center justify-center ring-1", dark ? "bg-slate-800 ring-slate-700" : "bg-blue-50 ring-blue-100")}>
          <Icon className="w-7 h-7 text-blue-500" strokeWidth={1.75} />
        </div>
      </div>
      <h3 className={cx("text-base font-semibold", dark ? "text-white" : "text-slate-900")}>{title}</h3>
      <p className={cx("mt-1.5 text-sm max-w-sm", dark ? "text-slate-400" : "text-slate-500")}>{body}</p>
      <button className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm shadow-blue-600/30">
        <Plus className="w-4 h-4" /> Get started
      </button>
    </GlassCard>
  );
}

function ChartCard({ title, subtitle, dark, children, action }) {
  return (
    <GlassCard dark={dark} className="p-5" hover={false}>
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className={cx("font-display text-sm font-semibold", dark ? "text-white" : "text-slate-900")}>{title}</h3>
          {subtitle && <p className={cx("text-xs mt-0.5", dark ? "text-slate-500" : "text-slate-400")}>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </GlassCard>
  );
}

/* ------------------------------------------------------------------ */
/*  DISPATCH TICKER — signature departure-board element                */
/* ------------------------------------------------------------------ */

function DispatchTicker() {
  const feed = [
    "TR-2291 DEPARTED AHMEDABAD HUB",
    "GJ-05-CT-1187 FLAGGED FOR INSPECTION",
    "61 TRIPS ACTIVE ACROSS FLEET",
    "DRIVER RAKESH PATEL CLOCKED IN",
    "INVOICE #INV-8823 SETTLED",
    "GJ-01-AB-4521 SERVICE COMPLETE",
    "FUEL EFFICIENCY UP 4.2% THIS WEEK",
  ];
  const items = [...feed, ...feed];
  return (
    <div className="w-full h-9 bg-[#0B0D10] border-b border-black/40 overflow-hidden flex items-center relative">
      <div className="absolute left-0 top-0 bottom-0 w-16 bg-gradient-to-r from-[#0B0D10] to-transparent z-10" />
      <div className="absolute right-0 top-0 bottom-0 w-16 bg-gradient-to-l from-[#0B0D10] to-transparent z-10" />
      <div className="flex whitespace-nowrap" style={{ animation: "marquee 34s linear infinite" }}>
        {items.map((t, i) => (
          <span key={i} className="font-ticket text-[11px] tracking-widest px-6 flex items-center gap-2" style={{ color: "#FFB020", textShadow: "0 0 6px rgba(255,176,32,0.5)" }}>
            <span className="w-1.5 h-1.5 rounded-full bg-[#FFB020]" style={{ animation: "beaconPulse 1.6s ease-in-out infinite" }} />
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  SIDEBAR                                                             */
/* ------------------------------------------------------------------ */

function Sidebar({ dark, view, setView, collapsed, setCollapsed, mobileOpen, setMobileOpen, onLogout }) {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={cx(
          "fixed lg:sticky top-0 h-screen z-50 flex flex-col transition-all duration-300 ease-out border-r",
          dark ? "bg-slate-950/95 border-slate-800/80" : "bg-white/90 border-slate-200/80",
          "backdrop-blur-xl",
          collapsed ? "lg:w-[76px]" : "lg:w-64",
          mobileOpen ? "translate-x-0 w-64" : "-translate-x-full lg:translate-x-0 w-64"
        )}
      >
        <div className={cx("flex items-center gap-2.5 px-5 h-16 border-b shrink-0", dark ? "border-slate-800/80" : "border-slate-200/80")}>
          <div className="relative shrink-0 w-9 h-9">
            <svg viewBox="0 0 40 40" className="w-9 h-9">
              <polygon points="20,1 37,10.5 37,29.5 20,39 3,29.5 3,10.5" fill={dark ? "#1E293B" : "#1E3A8A"} stroke="#2563EB" strokeWidth="1.5" />
              <path d="M11 24 L18 15 L23 20 L29 12" fill="none" stroke="#FFB020" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400" style={{ animation: "beaconPulse 1.8s ease-in-out infinite" }} />
          </div>
          {!collapsed && (
            <div className="overflow-hidden">
              <p className={cx("font-display text-sm font-bold tracking-tight leading-none", dark ? "text-white" : "text-slate-900")}>TransitOps</p>
              <p className={cx("font-ticket text-[10px] mt-1 tracking-widest uppercase", dark ? "text-slate-500" : "text-slate-400")}>Dispatch Console</p>
            </div>
          )}
          <button onClick={() => setMobileOpen(false)} className="ml-auto lg:hidden">
            <X className={cx("w-5 h-5", dark ? "text-slate-400" : "text-slate-500")} />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setView(item.id); setMobileOpen(false); }}
                className={cx(
                  "w-full group flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-200 relative border-l-2",
                  active
                    ? dark ? "text-white bg-slate-800/70 border-amber-400" : "text-blue-700 bg-blue-50 border-blue-600"
                    : "border-transparent " + (dark ? "text-slate-400 hover:text-white hover:bg-slate-800/40" : "text-slate-500 hover:text-slate-900 hover:bg-slate-100")
                )}
              >
                <item.icon className={cx("w-[18px] h-[18px] relative shrink-0", active && (dark ? "text-amber-400" : "text-blue-600"))} strokeWidth={2.1} />
                {!collapsed && <span className="relative truncate">{item.label}</span>}
                {!collapsed && item.id === "maintenance" && (
                  <span className="relative ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-500">3</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className={cx("p-3 border-t shrink-0", dark ? "border-slate-800/80" : "border-slate-200/80")}>
          <button
            onClick={onLogout}
            className={cx(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors",
            dark ? "text-slate-400 hover:text-red-400 hover:bg-red-500/10" : "text-slate-500 hover:text-red-500 hover:bg-red-50"
          )}>
            <LogOut className="w-[18px] h-[18px] shrink-0" strokeWidth={2.1} />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>

        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cx(
            "hidden lg:flex absolute -right-3 top-20 w-6 h-6 rounded-full items-center justify-center border shadow-sm transition-transform hover:scale-110",
            dark ? "bg-slate-800 border-slate-700 text-slate-300" : "bg-white border-slate-200 text-slate-500"
          )}
        >
          {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>
      </aside>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  TOPBAR                                                              */
/* ------------------------------------------------------------------ */

function Topbar({ dark, setDark, setMobileOpen, notifOpen, setNotifOpen, view }) {
  const titles = {
    dashboard: "Overview", vehicles: "Vehicle Registry", drivers: "Driver Management",
    trips: "Trip Management", maintenance: "Maintenance", expenses: "Fuel & Expenses",
    reports: "Reports & Analytics", settings: "Settings",
  };
  return (
    <header className={cx(
      "sticky top-0 z-30 h-16 flex items-center gap-3 px-4 sm:px-6 border-b backdrop-blur-xl",
      dark ? "bg-slate-950/70 border-slate-800/80" : "bg-white/70 border-slate-200/80"
    )}>
      <button onClick={() => setMobileOpen(true)} className="lg:hidden">
        <Menu className={cx("w-5 h-5", dark ? "text-slate-300" : "text-slate-600")} />
      </button>

      <div className="hidden sm:block">
        <h1 className={cx("font-display text-base font-semibold tracking-tight", dark ? "text-white" : "text-slate-900")}>
          {titles[view]}
        </h1>
      </div>

      <div className="flex-1 max-w-md ml-2 sm:ml-6 relative hidden md:block">
        <Search className={cx("absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4", dark ? "text-slate-500" : "text-slate-400")} />
        <input
          placeholder="Search vehicles, drivers, trips…"
          className={cx(
            "w-full pl-9 pr-3 py-2 rounded-xl text-sm outline-none transition-all border",
            dark
              ? "bg-slate-900/70 border-slate-800 text-slate-200 placeholder-slate-500 focus:border-blue-600"
              : "bg-slate-100/70 border-transparent text-slate-700 placeholder-slate-400 focus:bg-white focus:border-blue-400 focus:shadow-sm"
          )}
        />
      </div>

      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={() => setDark(!dark)}
          className={cx(
            "w-9 h-9 rounded-xl flex items-center justify-center border transition-all hover:scale-105",
            dark ? "bg-slate-900 border-slate-800 text-amber-300" : "bg-white border-slate-200 text-slate-500"
          )}
        >
          {dark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>

        <div className="relative">
          <button
            onClick={() => setNotifOpen(!notifOpen)}
            className={cx(
              "w-9 h-9 rounded-xl flex items-center justify-center border transition-all hover:scale-105 relative",
              dark ? "bg-slate-900 border-slate-800 text-slate-300" : "bg-white border-slate-200 text-slate-500"
            )}
          >
            <Bell className="w-[18px] h-[18px]" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-slate-900" />
          </button>

          {notifOpen && (
            <div
              className={cx(
                "absolute right-0 mt-2 w-80 rounded-2xl border shadow-2xl overflow-hidden z-50",
                dark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
              )}
              style={{ animation: "fadeSlideUp .18s ease both" }}
            >
              <div className={cx("px-4 py-3 border-b flex items-center justify-between", dark ? "border-slate-800" : "border-slate-100")}>
                <p className={cx("text-sm font-semibold", dark ? "text-white" : "text-slate-900")}>Notifications</p>
                <span className="text-[11px] font-medium text-blue-500">3 new</span>
              </div>
              <div className="max-h-80 overflow-y-auto">
                {NOTIFICATIONS.map((n) => (
                  <div key={n.id} className={cx("px-4 py-3 flex gap-3 border-b last:border-0 transition-colors cursor-pointer", dark ? "border-slate-800/60 hover:bg-slate-800/40" : "border-slate-50 hover:bg-slate-50")}>
                    <span className={cx("mt-1 w-2 h-2 rounded-full shrink-0", `bg-${n.tone === "red" ? "red" : n.tone === "emerald" ? "emerald" : "blue"}-500`)} />
                    <div className="min-w-0">
                      <p className={cx("text-sm font-medium truncate", dark ? "text-slate-200" : "text-slate-800")}>{n.title}</p>
                      <p className={cx("text-xs mt-0.5 line-clamp-2", dark ? "text-slate-500" : "text-slate-500")}>{n.body}</p>
                      <p className="text-[11px] text-blue-500 mt-1">{n.time}</p>
                    </div>
                  </div>
                ))}
              </div>
              <button className={cx("w-full py-2.5 text-xs font-medium text-blue-500 border-t", dark ? "border-slate-800 hover:bg-slate-800/40" : "border-slate-100 hover:bg-slate-50")}>
                View all notifications
              </button>
            </div>
          )}
        </div>

        <button className={cx("flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-xl border transition-all hover:scale-[1.02]", dark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200")}>
          <div className={cx("w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-ticket font-bold border", dark ? "bg-slate-800 border-amber-400/50 text-amber-400" : "bg-blue-50 border-blue-600/40 text-blue-700")}>
            AK
          </div>
          <span className={cx("hidden sm:inline text-xs font-medium", dark ? "text-slate-300" : "text-slate-700")}>Aisha Khan</span>
          <ChevronDown className={cx("hidden sm:inline w-3.5 h-3.5", dark ? "text-slate-500" : "text-slate-400")} />
        </button>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/*  DASHBOARD VIEW                                                      */
/* ------------------------------------------------------------------ */

function DashboardView({ dark, loading }) {
  const axisColor = dark ? "#64748B" : "#94A3B8";
  const gridColor = dark ? "#1E293B" : "#E2E8F0";

  return (
    <div className="space-y-6">
      {/* Quick actions */}
      <div className="flex flex-wrap gap-2">
        {[
          { label: "Add Vehicle", icon: Truck },
          { label: "Create Trip", icon: Route },
          { label: "Add Driver", icon: Users },
          { label: "Log Maintenance", icon: Wrench },
        ].map((a, i) => (
          <button
            key={a.label}
            style={{ animation: "fadeSlideUp .4s ease both", animationDelay: `${i * 60}ms` }}
            className={cx(
              "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium border transition-all hover:-translate-y-0.5",
              dark ? "bg-slate-900/70 border-slate-800 text-slate-300 hover:border-blue-600 hover:text-white" : "bg-white border-slate-200 text-slate-600 hover:border-blue-400 hover:text-blue-600 shadow-sm"
            )}
          >
            <a.icon className="w-4 h-4" /> {a.label}
          </button>
        ))}
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        {KPI_DATA.map((item, i) => (
          <StatCard key={item.label} item={item} dark={dark} loading={loading} delay={i * 55} />
        ))}
      </div>

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-2">
          <ChartCard title="Vehicle Status" subtitle="Live fleet distribution" dark={dark}>
            {loading ? <SkeletonBlock dark={dark} className="h-64 w-full" /> : (
              <>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={VEHICLE_STATUS} dataKey="value" nameKey="name" innerRadius={58} outerRadius={82} paddingAngle={3} cornerRadius={6}>
                      {VEHICLE_STATUS.map((entry) => <Cell key={entry.name} fill={entry.color} stroke="none" />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: dark ? "#0F172A" : "#fff", border: `1px solid ${gridColor}`, borderRadius: 12, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {VEHICLE_STATUS.map((s) => (
                    <div key={s.name} className="flex items-center gap-2 text-xs">
                      <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                      <span className={dark ? "text-slate-400" : "text-slate-500"}>{s.name}</span>
                      <span className={cx("ml-auto font-mono font-medium", dark ? "text-slate-200" : "text-slate-700")}>{s.value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </ChartCard>
        </div>

        <div className="lg:col-span-3">
          <ChartCard title="Revenue vs Expense" subtitle="Last 6 months · ₹ thousands" dark={dark}>
            {loading ? <SkeletonBlock dark={dark} className="h-64 w-full" /> : (
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={REVENUE_DATA}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563EB" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="month" stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: dark ? "#0F172A" : "#fff", border: `1px solid ${gridColor}`, borderRadius: 12, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="revenue" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} name="Revenue" />
                  <Line type="monotone" dataKey="expense" stroke="#F59E0B" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} name="Expense" />
                </LineChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Fuel Consumption" subtitle="This week · liters" dark={dark}>
          {loading ? <SkeletonBlock dark={dark} className="h-56 w-full" /> : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={FUEL_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="day" stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: dark ? "#0F172A" : "#fff", border: `1px solid ${gridColor}`, borderRadius: 12, fontSize: 12 }} cursor={{ fill: dark ? "#1E293B" : "#F1F5F9" }} />
                <Bar dataKey="liters" fill="#06B6D4" radius={[8, 8, 0, 0]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Trips Completed" subtitle="Last 6 weeks" dark={dark}>
          {loading ? <SkeletonBlock dark={dark} className="h-56 w-full" /> : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={TRIPS_DATA}>
                <defs>
                  <linearGradient id="tripsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="week" stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: dark ? "#0F172A" : "#fff", border: `1px solid ${gridColor}`, borderRadius: 12, fontSize: 12 }} />
                <Area type="monotone" dataKey="trips" stroke="#10B981" strokeWidth={2.5} fill="url(#tripsGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Activity + expiry */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <ChartCard title="Recent Activity" subtitle="Live operations feed" dark={dark}>
            <div className="space-y-1">
              {ACTIVITY_FEED.map((a, i) => {
                const t = tone(a.tone, dark);
                return (
                  <div key={a.id} className={cx("flex items-start gap-3 py-2.5", i !== ACTIVITY_FEED.length - 1 && (dark ? "border-b border-slate-800/60" : "border-b border-slate-100"))}>
                    <div className={cx("mt-0.5 p-1.5 rounded-lg ring-1 shrink-0", t.bg, t.ring)}>
                      <a.icon className={cx("w-3.5 h-3.5", t.text)} />
                    </div>
                    <p className={cx("text-sm flex-1", dark ? "text-slate-300" : "text-slate-600")}>{a.text}</p>
                    <span className={cx("text-xs shrink-0", dark ? "text-slate-500" : "text-slate-400")}>{a.time}</span>
                  </div>
                );
              })}
            </div>
          </ChartCard>
        </div>

        <ChartCard title="License Expiry" subtitle="Upcoming renewals" dark={dark} action={<FileWarning className="w-4 h-4 text-amber-500" />}>
          <div className="space-y-2">
            {LICENSE_EXPIRY.map((l) => (
              <div key={l.name} className={cx("flex items-center gap-3 p-2.5 rounded-xl", dark ? "bg-slate-800/40" : "bg-slate-50")}>
                <div className={cx("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", l.urgent ? "bg-red-500/15" : "bg-blue-500/15")}>
                  <Calendar className={cx("w-4 h-4", l.urgent ? "text-red-500" : "text-blue-500")} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className={cx("text-xs font-medium truncate", dark ? "text-slate-200" : "text-slate-700")}>{l.name}</p>
                  <p className={cx("text-[11px]", dark ? "text-slate-500" : "text-slate-400")}>{l.role}</p>
                </div>
                <span className={cx("text-[11px] font-semibold shrink-0", l.urgent ? "text-red-500" : "text-slate-400")}>{l.expires}</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  VEHICLES VIEW                                                       */
/* ------------------------------------------------------------------ */

function VehiclesView({ dark, loading }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const filtered = useMemo(() => {
    return VEHICLES.filter((v) => {
      const matchQ = (v.id + v.model).toLowerCase().includes(query.toLowerCase());
      const matchS = statusFilter === "All" || v.status === statusFilter;
      return matchQ && matchS;
    });
  }, [query, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className={cx("absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4", dark ? "text-slate-500" : "text-slate-400")} />
          <input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="Search registration or model…"
            className={cx("w-full pl-9 pr-3 py-2.5 rounded-xl text-sm outline-none border transition-all",
              dark ? "bg-slate-900/70 border-slate-800 text-slate-200 focus:border-blue-600" : "bg-white border-slate-200 text-slate-700 focus:border-blue-400 shadow-sm")}
          />
        </div>
        <div className="flex items-center gap-2">
          <div className={cx("flex items-center gap-1.5 px-1 py-1 rounded-xl border", dark ? "bg-slate-900/70 border-slate-800" : "bg-white border-slate-200 shadow-sm")}>
            <Filter className={cx("w-3.5 h-3.5 ml-2", dark ? "text-slate-500" : "text-slate-400")} />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className={cx("bg-transparent text-sm pr-2 py-1.5 outline-none", dark ? "text-slate-300" : "text-slate-600")}
            >
              {["All", "Available", "On Trip", "In Shop", "Retired"].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <button className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-all hover:-translate-y-0.5 shadow-sm shadow-blue-600/30">
            <Plus className="w-4 h-4" /> Add Vehicle
          </button>
        </div>
      </div>

      <GlassCard dark={dark} hover={false} className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className={cx("text-left border-b", dark ? "border-slate-800 text-slate-500" : "border-slate-200 text-slate-400")}>
                {["Vehicle", "Type", "Capacity", "Odometer", "Status", ""].map((h) => (
                  <th key={h} className="px-5 py-3 font-medium text-xs uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className={cx("border-b", dark ? "border-slate-800/60" : "border-slate-100")}>
                    <td className="px-5 py-4" colSpan={6}><SkeletonBlock dark={dark} className="h-6 w-full" /></td>
                  </tr>
                ))
                : pageRows.map((v, i) => (
                  <tr
                    key={v.id}
                    style={{ animation: "fadeSlideUp .35s ease both", animationDelay: `${i * 45}ms` }}
                    className={cx("border-b last:border-0 transition-colors", dark ? "border-slate-800/60 hover:bg-slate-800/30" : "border-slate-100 hover:bg-slate-50")}
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className={cx("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", dark ? "bg-slate-800" : "bg-slate-100")}>
                          <Car className="w-5 h-5 text-blue-500" />
                        </div>
                        <div>
                          <p className={cx("font-mono text-xs font-semibold", dark ? "text-slate-100" : "text-slate-800")}>{v.id}</p>
                          <p className={cx("text-xs", dark ? "text-slate-500" : "text-slate-400")}>{v.model}</p>
                        </div>
                      </div>
                    </td>
                    <td className={cx("px-5 py-3.5", dark ? "text-slate-300" : "text-slate-600")}>{v.type}</td>
                    <td className={cx("px-5 py-3.5 font-mono", dark ? "text-slate-300" : "text-slate-600")}>{v.capacity}</td>
                    <td className={cx("px-5 py-3.5 font-mono", dark ? "text-slate-300" : "text-slate-600")}>{v.odo}</td>
                    <td className="px-5 py-3.5">
                      <span className={cx("px-2.5 py-1 rounded-full text-xs font-medium", STATUS_STYLE[v.status])}>{v.status}</span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button className={cx("p-1.5 rounded-lg transition-colors", dark ? "hover:bg-slate-800 text-slate-500" : "hover:bg-slate-100 text-slate-400")}>
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {!loading && filtered.length === 0 && (
          <div className="py-14">
            <EmptyState dark={dark} icon={Truck} title="No vehicles found" body="Try a different search term or clear your filters to see the full fleet." />
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <div className={cx("flex items-center justify-between px-5 py-3 border-t text-xs", dark ? "border-slate-800 text-slate-500" : "border-slate-200 text-slate-400")}>
            <span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}</span>
            <div className="flex items-center gap-1">
              <button disabled={page === 1} onClick={() => setPage((p) => p - 1)} className={cx("p-1.5 rounded-lg disabled:opacity-30", dark ? "hover:bg-slate-800" : "hover:bg-slate-100")}>
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className={cx("px-2 font-medium", dark ? "text-slate-300" : "text-slate-600")}>{page} / {pageCount}</span>
              <button disabled={page === pageCount} onClick={() => setPage((p) => p + 1)} className={cx("p-1.5 rounded-lg disabled:opacity-30", dark ? "hover:bg-slate-800" : "hover:bg-slate-100")}>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  DRIVERS VIEW                                                        */
/* ------------------------------------------------------------------ */

function DriversView({ dark, loading }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className={cx("text-sm", dark ? "text-slate-400" : "text-slate-500")}>{DRIVERS.length} drivers on record</p>
        <button className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-all hover:-translate-y-0.5 shadow-sm shadow-blue-600/30">
          <Plus className="w-4 h-4" /> Add Driver
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => (
            <GlassCard key={i} dark={dark} hover={false} className="p-5">
              <div className="flex items-center gap-3">
                <SkeletonBlock dark={dark} className="w-12 h-12 rounded-xl" />
                <div className="space-y-2 flex-1">
                  <SkeletonBlock dark={dark} className="h-4 w-2/3" />
                  <SkeletonBlock dark={dark} className="h-3 w-1/2" />
                </div>
              </div>
            </GlassCard>
          ))
          : DRIVERS.map((d, i) => (
            <GlassCard
              key={d.name}
              dark={dark}
              className="p-5"
              style={{ animation: "fadeSlideUp .4s ease both", animationDelay: `${i * 60}ms` }}
            >
              <div className="flex items-center gap-3">
                <div className={cx("w-12 h-12 rounded-md flex items-center justify-center font-ticket font-semibold shrink-0 border-2", dark ? "bg-slate-800 border-amber-400/50 text-amber-400" : "bg-blue-50 border-blue-600/40 text-blue-700")}>
                  {d.name.split(" ").map((p) => p[0]).join("")}
                </div>
                <div className="min-w-0 flex-1">
                  <p className={cx("text-sm font-semibold truncate", dark ? "text-white" : "text-slate-900")}>{d.name}</p>
                  <p className={cx("text-xs font-mono", dark ? "text-slate-500" : "text-slate-400")}>{d.license}</p>
                </div>
                <span className={cx("px-2 py-1 rounded-full text-[11px] font-medium shrink-0", STATUS_STYLE[d.status])}>{d.status}</span>
              </div>

              <div className={cx("mt-4 pt-4 border-t space-y-2", dark ? "border-slate-800" : "border-slate-100")}>
                <div className="flex items-center justify-between text-xs">
                  <span className={dark ? "text-slate-500" : "text-slate-400"}>Phone</span>
                  <span className={cx("font-mono", dark ? "text-slate-300" : "text-slate-600")}>{d.phone}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className={dark ? "text-slate-500" : "text-slate-400"}>License expires</span>
                  <span className={cx(dark ? "text-slate-300" : "text-slate-600")}>{d.expires}</span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className={cx("flex items-center gap-1", dark ? "text-slate-500" : "text-slate-400")}>
                    <Shield className="w-3.5 h-3.5" /> Safety Score
                  </span>
                  <span className={cx("font-mono font-semibold", d.score >= 90 ? "text-emerald-500" : d.score >= 80 ? "text-blue-500" : "text-amber-500")}>{d.score}</span>
                </div>
                <div className={cx("h-1.5 rounded-full overflow-hidden", dark ? "bg-slate-800" : "bg-slate-100")}>
                  <div
                    className={cx("h-full rounded-full transition-all duration-700", d.score >= 90 ? "bg-emerald-500" : d.score >= 80 ? "bg-blue-500" : "bg-amber-500")}
                    style={{ width: `${d.score}%` }}
                  />
                </div>
              </div>
            </GlassCard>
          ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  PLACEHOLDER VIEW (Trips / Maintenance / Expenses / Reports / Settings) */
/* ------------------------------------------------------------------ */

const PLACEHOLDER_COPY = {
  trips: { title: "No trips dispatched yet", body: "Create your first trip to see live routing, driver assignment and status tracking here.", icon: Route },
  maintenance: { title: "Maintenance queue is clear", body: "Vehicles flagged for service will appear here with priority, cost estimate and assigned mechanic.", icon: Wrench },
  expenses: { title: "No expenses logged this period", body: "Fuel logs and expense entries will populate this view once you start recording them.", icon: CircleDollarSign },
  reports: { title: "Reports are warming up", body: "Once trips and expenses come in, revenue, ROI and utilization reports will render here.", icon: BarChart3 },
  settings: { title: "Workspace settings", body: "Profile, security, notification and role-management controls live here.", icon: Settings },
};

function PlaceholderView({ dark, view }) {
  const copy = PLACEHOLDER_COPY[view];
  return <EmptyState dark={dark} title={copy.title} body={copy.body} icon={copy.icon} />;
}

/* ------------------------------------------------------------------ */
/*  FAB                                                                  */
/* ------------------------------------------------------------------ */

function Fab({ dark }) {
  const [open, setOpen] = useState(false);
  const actions = [
    { label: "Add Vehicle", icon: Truck, tone: "blue" },
    { label: "Create Trip", icon: Route, tone: "emerald" },
    { label: "Add Driver", icon: Users, tone: "amber" },
  ];
  return (
    <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3">
      {open && actions.map((a, i) => {
        const t = tone(a.tone, dark);
        return (
          <div key={a.label} className="flex items-center gap-2" style={{ animation: "fadeSlideUp .25s ease both", animationDelay: `${i * 50}ms` }}>
            <span className={cx("px-2.5 py-1.5 rounded-lg text-xs font-medium shadow-lg", dark ? "bg-slate-800 text-slate-200" : "bg-white text-slate-700")}>{a.label}</span>
            <button className={cx("w-11 h-11 rounded-full flex items-center justify-center text-white shadow-lg transition-transform hover:scale-110", t.solid)}>
              <a.icon className="w-4.5 h-4.5" />
            </button>
          </div>
        );
      })}
      <button
        onClick={() => setOpen(!open)}
        className="w-14 h-14 rounded-full bg-amber-500 text-slate-900 shadow-xl shadow-amber-500/40 flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
      >
        <Plus className={cx("w-6 h-6 transition-transform duration-300", open && "rotate-45")} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  ROOT APP                                                            */
/* ------------------------------------------------------------------ */

function GlobalStyles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
      .font-display { font-family: 'Space Grotesk', ui-sans-serif, sans-serif; }
      .font-ticket { font-family: 'JetBrains Mono', ui-monospace, monospace; }
      @keyframes fadeSlideUp { from { opacity:0; transform:translateY(10px);} to {opacity:1; transform:translateY(0);} }
      @keyframes marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
      @keyframes beaconPulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:.4; transform:scale(1.4); } }
      @keyframes dashFlow { to { stroke-dashoffset: -200; } }
      @keyframes floatY { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
      @keyframes popIn { from { opacity:0; transform: scale(0.94); } to { opacity:1; transform: scale(1); } }
      * { scrollbar-width: thin; }
    `}</style>
  );
}

/* ------------------------------------------------------------------ */
/*  DISPATCH CONSOLE (the app itself, shown after sign-in)              */
/* ------------------------------------------------------------------ */

function DispatchConsole({ onLogout }) {
  const [dark, setDark] = useState(true);
  const [view, setView] = useState("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 900);
    return () => clearTimeout(t);
  }, [view]);

  return (
    <div className={cx(dark ? "dark" : "", "min-h-screen font-sans antialiased")}>
      <div className={cx("relative min-h-screen flex", dark ? "bg-[#0F1115]" : "bg-[#F4F2EC]")} onClick={() => notifOpen && setNotifOpen(false)}>
        {/* Blueprint grid + live route signature */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `linear-gradient(${dark ? "rgba(148,163,184,0.06)" : "rgba(100,116,139,0.08)"} 1px, transparent 1px), linear-gradient(90deg, ${dark ? "rgba(148,163,184,0.06)" : "rgba(100,116,139,0.08)"} 1px, transparent 1px)`,
              backgroundSize: "44px 44px",
            }}
          />
          <svg className="absolute inset-0 w-full h-full opacity-[0.15]" preserveAspectRatio="none">
            <path
              d="M -50 120 Q 300 40 600 180 T 1300 140 T 1900 260"
              fill="none"
              stroke={dark ? "#FFB020" : "#2563EB"}
              strokeWidth="2"
              strokeDasharray="10 10"
              style={{ animation: "dashFlow 6s linear infinite" }}
            />
          </svg>
        </div>

        <Sidebar dark={dark} view={view} setView={setView} collapsed={collapsed} setCollapsed={setCollapsed} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} onLogout={onLogout} />

        <div className="flex-1 min-w-0 relative">
          <Topbar dark={dark} setDark={setDark} setMobileOpen={setMobileOpen} notifOpen={notifOpen} setNotifOpen={setNotifOpen} view={view} />
          <DispatchTicker />

          <main className="p-4 sm:p-6 max-w-[1600px] mx-auto">
            {view === "dashboard" && <DashboardView dark={dark} loading={loading} />}
            {view === "vehicles" && <VehiclesView dark={dark} loading={loading} />}
            {view === "drivers" && <DriversView dark={dark} loading={loading} />}
            {["trips", "maintenance", "expenses", "reports", "settings"].includes(view) && (
              <PlaceholderView dark={dark} view={view} />
            )}
          </main>
        </div>

        <Fab dark={dark} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  BRAND MARK — shared between sidebar and landing page               */
/* ------------------------------------------------------------------ */

function BrandMark({ size = 36, withWordmark = true }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 40 40" width={size} height={size}>
          <polygon points="20,1 37,10.5 37,29.5 20,39 3,29.5 3,10.5" fill="#1E293B" stroke="#2563EB" strokeWidth="1.5" />
          <path d="M11 24 L18 15 L23 20 L29 12" fill="none" stroke="#FFB020" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-400" style={{ animation: "beaconPulse 1.8s ease-in-out infinite" }} />
      </div>
      {withWordmark && (
        <div className="leading-none">
          <p className="font-display text-sm font-bold tracking-tight text-white">TransitOps</p>
          <p className="font-ticket text-[10px] mt-1 tracking-widest uppercase text-slate-500">Dispatch Console</p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  HERO ROUTE — the truck actually rides the dispatch line             */
/* ------------------------------------------------------------------ */

function HeroRoute() {
  const routeD = "M 10 210 Q 180 60 360 160 T 720 110 T 1060 190";
  return (
    <div className="relative w-full h-[280px] sm:h-[340px]">
      <svg viewBox="0 0 1080 300" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="heroRouteGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#FFB020" />
          </linearGradient>
        </defs>
        {/* faint blueprint grid confined to hero */}
        {Array.from({ length: 10 }).map((_, i) => (
          <line key={"v" + i} x1={i * 108} y1="0" x2={i * 108} y2="300" stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
        ))}
        {Array.from({ length: 6 }).map((_, i) => (
          <line key={"h" + i} x1="0" y1={i * 55} x2="1080" y2={i * 55} stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
        ))}

        {/* origin + destination pins */}
        <circle cx="10" cy="210" r="6" fill="#0F1115" stroke="#2563EB" strokeWidth="2" />
        <circle cx="1060" cy="190" r="7" fill="#FFB020" opacity="0.9">
          <animate attributeName="r" values="7;10;7" dur="1.8s" repeatCount="indefinite" />
        </circle>

        {/* dashed route */}
        <path d={routeD} fill="none" stroke="url(#heroRouteGrad)" strokeWidth="2.5" strokeDasharray="9 9" style={{ animation: "dashFlow 5s linear infinite" }} />

        {/* the truck riding the route */}
        <g>
          <rect x="-13" y="-9" width="26" height="18" rx="4" fill="#FFB020" />
          <rect x="-13" y="-9" width="14" height="18" rx="4" fill="#0F1115" opacity="0.15" />
          <circle cx="-6" cy="10" r="3.4" fill="#0F1115" />
          <circle cx="8" cy="10" r="3.4" fill="#0F1115" />
          <animateMotion dur="4.5s" repeatCount="indefinite" rotate="auto" path={routeD} />
        </g>
      </svg>

      {/* floating stat chips */}
      <div
        className="absolute left-[6%] top-[10%] px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl backdrop-blur-sm"
        style={{ animation: "floatY 4.5s ease-in-out infinite" }}
      >
        <p className="font-ticket text-[10px] text-slate-500 uppercase tracking-widest">Active trips</p>
        <p className="font-display text-lg font-bold text-white">61 <span className="text-emerald-500 text-xs">▲8.6%</span></p>
      </div>
      <div
        className="absolute right-[4%] bottom-[6%] px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl backdrop-blur-sm"
        style={{ animation: "floatY 5.2s ease-in-out infinite", animationDelay: "1s" }}
      >
        <p className="font-ticket text-[10px] text-slate-500 uppercase tracking-widest">On-time delivery</p>
        <p className="font-display text-lg font-bold text-white">96%</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  PRICING CARD                                                        */
/* ------------------------------------------------------------------ */

function PricingCard({ plan, onSelect, delay }) {
  const t = tone(plan.tone, true);
  return (
    <GlassCard
      dark={true}
      hover={false}
      className={cx(
        "p-6 flex flex-col relative overflow-hidden",
        plan.featured ? "border-amber-500/50 ring-1 ring-amber-500/30 sm:-translate-y-2" : ""
      )}
      style={{ animation: "fadeSlideUp .5s ease both", animationDelay: `${delay}ms` }}
    >
      {plan.featured && (
        <span className="absolute top-0 right-4 -translate-y-1/2 px-2.5 py-1 rounded-full text-[10px] font-semibold tracking-widest uppercase bg-amber-500 text-slate-900 flex items-center gap-1">
          <Star className="w-3 h-3 fill-slate-900" /> Most dispatched
        </span>
      )}
      <p className="font-display text-sm font-semibold text-white">{plan.name}</p>
      <p className="text-xs text-slate-500 mt-1.5 min-h-[2.2em]">{plan.tagline}</p>
      <div className="mt-4 flex items-baseline gap-1.5">
        <span className="font-display text-3xl font-bold text-white">{plan.price}</span>
        <span className="text-xs text-slate-500">{plan.period}</span>
      </div>
      <div className="mt-5 pt-5 border-t border-slate-800 space-y-2.5 flex-1">
        {plan.features.map((f) => (
          <div key={f} className="flex items-start gap-2 text-sm text-slate-300">
            <Check className={cx("w-4 h-4 mt-0.5 shrink-0", t.text)} />
            <span>{f}</span>
          </div>
        ))}
      </div>
      <button
        onClick={onSelect}
        className={cx(
          "mt-6 w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all hover:-translate-y-0.5",
          plan.featured ? "bg-amber-500 text-slate-900 hover:bg-amber-400 shadow-lg shadow-amber-500/30" : "bg-slate-800 text-white hover:bg-slate-700"
        )}
      >
        {plan.cta} <ArrowRight className="w-4 h-4" />
      </button>
    </GlassCard>
  );
}

/* ------------------------------------------------------------------ */
/*  AUTH MODAL — sign in / register                                    */
/* ------------------------------------------------------------------ */

function AuthModal({ mode, setMode, onClose, onAuthenticated }) {
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const isRegister = mode === "register";

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      onAuthenticated();
    }, 750);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
      style={{ animation: "fadeSlideUp .2s ease both" }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden"
        style={{ animation: "popIn .25s ease both" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="absolute -top-px left-6 right-6 h-px"
          style={{ backgroundImage: "linear-gradient(to right, #334155 50%, transparent 50%)", backgroundSize: "6px 1px" }}
        />
        <div className="p-6 pb-5 border-b border-slate-800 flex items-center justify-between">
          <BrandMark size={30} withWordmark={false} />
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex px-6 pt-5 gap-1 bg-slate-950/40">
          {["login", "register"].map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cx(
                "flex-1 pb-3 text-sm font-medium border-b-2 transition-colors",
                mode === m ? "text-amber-400 border-amber-400" : "text-slate-500 border-transparent hover:text-slate-300"
              )}
            >
              {m === "login" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-6 pt-5 space-y-3.5">
          {isRegister && (
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input required placeholder="Full name" className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm outline-none border bg-slate-800/60 border-slate-700 text-slate-200 placeholder-slate-500 focus:border-blue-600 transition-colors" />
            </div>
          )}
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input required type="email" placeholder="Work email" className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm outline-none border bg-slate-800/60 border-slate-700 text-slate-200 placeholder-slate-500 focus:border-blue-600 transition-colors" />
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input required type={showPass ? "text" : "password"} placeholder="Password" className="w-full pl-9 pr-9 py-2.5 rounded-xl text-sm outline-none border bg-slate-800/60 border-slate-700 text-slate-200 placeholder-slate-500 focus:border-blue-600 transition-colors" />
            <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {isRegister && (
            <p className="text-[11px] text-slate-500">By creating an account you agree this is a product demo — no real fleet data is stored.</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-slate-900 text-sm font-semibold hover:bg-amber-400 transition-all hover:-translate-y-0.5 shadow-lg shadow-amber-500/30 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Zap className="w-4 h-4 animate-pulse" /> {isRegister ? "Setting up console…" : "Verifying…"}
              </>
            ) : (
              <>
                {isRegister ? "Start free trial" : "Sign in"} <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {mode === "login" && (
            <p className="text-center text-xs text-slate-500">
              New fleet?{" "}
              <button type="button" onClick={() => setMode("register")} className="text-amber-400 hover:underline">
                Create an account
              </button>
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  LANDING PAGE                                                       */
/* ------------------------------------------------------------------ */

function LandingPage({ onGetStarted, onLogin, onSkip }) {
  const [navScrolled, setNavScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setNavScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="relative min-h-screen bg-[#0F1115] text-slate-200 overflow-x-hidden">
      {/* ambient blueprint grid */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(rgba(148,163,184,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.05) 1px, transparent 1px)`,
            backgroundSize: "44px 44px",
          }}
        />
      </div>

      {/* NAV */}
      <header className={cx(
        "sticky top-0 z-40 transition-all duration-300",
        navScrolled ? "bg-slate-950/80 backdrop-blur-xl border-b border-slate-800/80" : "bg-transparent"
      )}>
        <div className="max-w-6xl mx-auto px-5 sm:px-6 h-16 flex items-center gap-6">
          <BrandMark size={34} />
          <nav className="hidden md:flex items-center gap-6 ml-6 text-sm text-slate-400">
            <a href="#features" className="hover:text-white transition-colors">Product</a>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
            <a href="#stats" className="hover:text-white transition-colors">Fleet</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={onLogin} className="px-3.5 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/60 transition-colors">
              Log in
            </button>
            <button
              onClick={onGetStarted}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-slate-900 text-sm font-semibold hover:bg-amber-400 transition-all hover:-translate-y-0.5 shadow-lg shadow-amber-500/20"
            >
              Get started <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative max-w-6xl mx-auto px-5 sm:px-6 pt-14 sm:pt-20 pb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-800 bg-slate-900/60 text-[11px] font-ticket tracking-widest uppercase text-amber-400">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" style={{ animation: "beaconPulse 1.6s ease-in-out infinite" }} />
          Live dispatch, not a spreadsheet
        </div>
        <h1 className="font-display mt-5 text-4xl sm:text-6xl font-bold tracking-tight text-white max-w-3xl leading-[1.08]">
          Run your fleet like a dispatcher, not a spreadsheet.
        </h1>
        <p className="mt-5 text-base sm:text-lg text-slate-400 max-w-xl">
          Vehicles, drivers, trips, fuel and maintenance — tracked in one console built for
          operators who dispatch by the hour, not the quarter.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            onClick={onGetStarted}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 text-slate-900 text-sm font-semibold hover:bg-amber-400 transition-all hover:-translate-y-0.5 shadow-lg shadow-amber-500/30"
          >
            Start free trial <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={onSkip}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-700 text-slate-200 text-sm font-medium hover:border-slate-500 hover:bg-slate-900/60 transition-all"
          >
            <PlayCircle className="w-4 h-4 text-blue-400" /> View live demo
          </button>
        </div>

        <div className="mt-10 sm:mt-14">
          <HeroRoute />
        </div>
      </section>

      {/* STATS STRIP */}
      <section id="stats" className="border-y border-slate-800/80 bg-slate-950/40">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-8 grid grid-cols-2 sm:grid-cols-4 gap-6">
          {LANDING_STATS.map((s, i) => (
            <div key={s.label} style={{ animation: "fadeSlideUp .5s ease both", animationDelay: `${i * 70}ms` }}>
              <p className="font-display text-2xl sm:text-3xl font-bold text-white">{s.value}</p>
              <p className="text-xs text-slate-500 mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20">
        <p className="font-ticket text-xs tracking-widest uppercase text-amber-400">What's onboard</p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-2 max-w-lg">
          Everything a dispatcher checks before 9am.
        </h2>
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {LANDING_FEATURES.map((f, i) => {
            const t = tone(f.tone, true);
            return (
              <GlassCard
                key={f.title}
                dark={true}
                className="p-6"
                style={{ animation: "fadeSlideUp .5s ease both", animationDelay: `${i * 80}ms` }}
              >
                <div className={cx("w-10 h-10 rounded-xl flex items-center justify-center ring-1", t.bg, t.ring)}>
                  <f.icon className={cx("w-5 h-5", t.text)} />
                </div>
                <h3 className="font-display text-base font-semibold text-white mt-4">{f.title}</h3>
                <p className="text-sm text-slate-400 mt-1.5">{f.body}</p>
              </GlassCard>
            );
          })}
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" className="max-w-6xl mx-auto px-5 sm:px-6 py-16 sm:py-20">
        <p className="font-ticket text-xs tracking-widest uppercase text-amber-400">Fare card</p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-2 max-w-lg">
          Priced by the fleet you actually run.
        </h2>
        <div className="mt-9 grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-4 items-stretch">
          {PRICING_PLANS.map((plan, i) => (
            <PricingCard key={plan.name} plan={plan} delay={i * 90} onSelect={onGetStarted} />
          ))}
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="max-w-6xl mx-auto px-5 sm:px-6 pb-20">
        <GlassCard dark={true} hover={false} className="p-8 sm:p-12 text-center relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.06] pointer-events-none" style={{ backgroundImage: "linear-gradient(rgba(148,163,184,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.4) 1px, transparent 1px)", backgroundSize: "36px 36px" }} />
          <Navigation className="w-8 h-8 text-amber-400 mx-auto mb-4" style={{ animation: "floatY 3s ease-in-out infinite" }} />
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white max-w-lg mx-auto">
            Your fleet is already moving. Your dashboard should keep up.
          </h2>
          <button
            onClick={onGetStarted}
            className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 text-slate-900 text-sm font-semibold hover:bg-amber-400 transition-all hover:-translate-y-0.5 shadow-lg shadow-amber-500/30"
          >
            Start free trial <ArrowRight className="w-4 h-4" />
          </button>
        </GlassCard>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-800/80">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandMark size={28} />
          <p className="text-xs text-slate-500">© 2026 TransitOps · Built for fleets that don't stop moving.</p>
        </div>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  ROOT — landing → auth → dispatch console                           */
/* ------------------------------------------------------------------ */

export default function TransitOpsDashboard() {
  const [stage, setStage] = useState("landing"); // "landing" | "app"
  const [authMode, setAuthMode] = useState(null); // null | "login" | "register"

  return (
    <div className="dark min-h-screen font-sans antialiased">
      <GlobalStyles />

      {stage === "app" ? (
        <DispatchConsole onLogout={() => setStage("landing")} />
      ) : (
        <LandingPage
          onGetStarted={() => setAuthMode("register")}
          onLogin={() => setAuthMode("login")}
          onSkip={() => setStage("app")}
        />
      )}

      {authMode && (
        <AuthModal
          mode={authMode}
          setMode={setAuthMode}
          onClose={() => setAuthMode(null)}
          onAuthenticated={() => {
            setAuthMode(null);
            setStage("app");
          }}
        />
      )}
    </div>
  );
}

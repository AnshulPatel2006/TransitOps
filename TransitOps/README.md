# TransitOps — Smart Transport Operations Platform

FastAPI + SQLite + React (Vite, Tailwind, Recharts). JWT auth with 4-role RBAC,
10 server-enforced business rules, predictive maintenance (Isolation Forest) and
a dispatch delay-risk score.

## Run it

Two terminals:

```powershell
# Terminal 1 — backend (http://127.0.0.1:8000, docs at /docs)
cd backend
venv\Scripts\python.exe -m uvicorn app.main:app --port 8000

# Terminal 2 — frontend (http://localhost:5173, proxies /api to backend)
cd frontend
npm run dev
```

Reset demo data anytime: `cd backend; venv\Scripts\python.exe seed.py`
Re-verify all business rules: `venv\Scripts\python.exe test_rules.py` (needs server up; reseed after).
Rehearse the exact Section-8 demo flow automatically: `venv\Scripts\python.exe demo_rehearsal.py` (reseed after).
UI: light/dark toggle is in the top bar; every table supports search, sorting and pagination.

First-time setup on a new machine:
`python -m venv backend\venv`, `backend\venv\Scripts\pip install -r backend\requirements.txt`, `cd frontend && npm install`.

## Demo logins (password for all: `Demo@123`)

| Email | Role | Server-enforced powers |
|---|---|---|
| manager@transitops.com | Fleet Manager | Everything: vehicles, drivers (roster), trips, maintenance, finance, reports, ML re-run |
| driver@transitops.com | Driver | **Own trips only** (linked to driver record "Dev Sharma"): create/dispatch/complete/cancel only their own; can view vehicles; **no** finance, reports, maintenance admin, or roster access |
| safety@transitops.com | Safety Officer | Edit driver **compliance fields only** (licence no/category/expiry, safety score, status) — changing name/contact returns 403, creating drivers returns 403; can view fleet/trips; **no** finance or reports access |
| finance@transitops.com | Financial Analyst | Log fuel & expenses, view all reports/costs, CSV export; can view fleet/trips read-only; **no** trip operations, maintenance, roster edits, dispatch pools, or ML re-run |

Every restriction returns **403 from the API**, not just a hidden button — demo it by
logging in as the driver (their Trips page shows only Dev Sharma's trips) or by hitting
Swagger `/docs` with the wrong role's token.

## Where the 10 mandatory rules live (all server-side)

`backend/app/services.py` is the enforcement layer; routers never bypass it.

1. Unique registration number → `routers/vehicles.py` `create_vehicle` (+ DB UNIQUE constraint)
2. Retired/In Shop excluded from dispatch → `services.dispatchable_vehicles` + `validate_trip_assignment`
3. Expired-license / Suspended driver rejected → `services.validate_trip_assignment`
4. Vehicle/driver already On Trip rejected → `services.validate_trip_assignment`
5. `cargo_weight <= max_load_capacity` → `services.validate_trip_assignment`
6. Dispatch flips vehicle+driver+trip statuses → `services.dispatch_trip`
7. Complete captures odometer/fuel, flips back → `services.complete_trip`
8. Cancel only from Dispatched, reverts statuses → `services.cancel_trip`
9. Active maintenance → vehicle In Shop, hidden from dispatch → `services.open_maintenance`
10. Close maintenance → Available unless Retired → `services.close_maintenance`
11. **(Bonus)** Driver fatigue: >10h on-trip in last 24h blocks new assignment → `services.on_trip_hours_last_24h` (seeded driver **Deepak Verma** is at 10.5h and will be rejected with a clear message)

Rule-violation attempts return HTTP 400 with a human-readable `detail`
(e.g. `"Cargo weight 550kg exceeds vehicle capacity 500kg"`) which the UI
shows in a red "Rejected" banner — try it live from Swagger `/docs` too.

## ML (backend/app/ml.py)

**Predictive maintenance — Isolation Forest (scikit-learn).**
Features per vehicle: odometer, days since last maintenance, fuel-consumption
variance across trips, trips in last 30 days, total completed trips. Features are
z-normalized; contamination 0.2; anomalies get `maintenance_flag = 1`, shown as
"⚠️ Maintenance recommended" on Dashboard + Vehicle Registry.
*Why Isolation Forest:* no labeled failure history exists, so supervised models
are out; IF is unsupervised, works on small/sparse tabular data, and directly
answers "which vehicles' usage pattern deviates from the fleet norm". Seeded
vehicle **MH14-VAN-03** is engineered to flag (97k km, 200 days unserviced,
erratic fuel burn, heavy recent use).

**Dispatch risk score — weighted index, NOT live traffic (say this proactively).**
`risk = 0.25·rush_hour + 0.15·distance + 0.20·(1 − safety/100) + 0.25·weather + 0.15·route_history`
Weather uses OpenWeatherMap if `OPENWEATHER_API_KEY` is set, otherwise a
deterministic offline fallback so the demo never depends on network. Route
history comes from our own completed-trip data (fuel-per-km overruns as a delay
proxy). ≥0.55 → High, ≥0.35 → Medium. High-risk drafts get an early-dispatch
recommendation on the Dashboard. Seeded trip **Mumbai → Pune** scores High.

## Demo script (Section 8 of the brief)

1. Log in as manager → Vehicles → register "Van-05" (`MH12-VAN-05`), capacity 500 kg
2. Drivers → add "Alex", license expiry next year
3. Trips → New Trip: Van-05 + Alex, cargo **450** → creates fine (450 ≤ 500)
4. Dispatch → both badges flip to **On Trip** (check Vehicles/Drivers tabs)
5. Complete → enter final odometer + fuel → both flip back to **Available**
6. Maintenance → open "Oil Change" on Van-05 → badge **In Shop** → open New Trip:
   Van-05 is **gone from the dropdown**; close the log → **Available** again
7. Reports → costs/efficiency updated; click **Export CSV**
8. Flourish: Dashboard shows MH14-VAN-03 maintenance flag + Trip #72 High risk

**Violation attempts to show judges (expect red "Rejected" banners):**
- New trip with cargo 550 on a 500 kg vehicle (rule 5)
- New trip with fatigued driver **Deepak Verma** — 10.5h on-trip in last 24h (rule 11)
- Swagger `/docs`: POST /api/trips with suspended driver **Rakesh Jena** (rule 3)
- Duplicate registration number on vehicle create (rule 1)
- Log in as Financial Analyst and try to create a vehicle → 403 (RBAC is server-side)

**⚠️ Demo setup:** leave `OPENWEATHER_API_KEY` **unset** at the venue. The risk score's
offline weather fallback is what makes the Mumbai → Pune High-risk trip deterministic;
with a live key, real weather could silently downgrade it to Medium mid-demo.

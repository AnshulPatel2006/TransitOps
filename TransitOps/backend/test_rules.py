"""Live API test of all 10 mandatory business rules + RBAC.

Run with the server up:  python test_rules.py
Prints PASS/FAIL per rule. Re-run `python seed.py` afterwards to reset demo data.
"""
import sys
from datetime import date, timedelta

import httpx

BASE = "http://127.0.0.1:8000/api"
results = []


def check(name, cond, info=""):
    results.append((name, cond))
    print(f"{'PASS' if cond else 'FAIL'}  {name}" + (f"  [{info}]" if info and not cond else ""))


def login(email):
    r = httpx.post(f"{BASE}/auth/login", json={"email": email, "password": "Demo@123"})
    r.raise_for_status()
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def login_full(email):
    r = httpx.post(f"{BASE}/auth/login", json={"email": email, "password": "Demo@123"})
    r.raise_for_status()
    data = r.json()
    return {"Authorization": f"Bearer {data['access_token']}"}, data["user"]


mgr = login("manager@transitops.com")
drv, drv_user = login_full("driver@transitops.com")
fin = login("finance@transitops.com")
saf = login("safety@transitops.com")

# --- RBAC matrix ---
r = httpx.get(f"{BASE}/vehicles")
check("Unauthenticated request rejected", r.status_code in (401, 403))
r = httpx.post(f"{BASE}/vehicles", headers=fin, json={
    "registration_number": "XX-NOPE", "name_model": "x", "type": "Van",
    "max_load_capacity": 100})
check("Financial analyst cannot create vehicles (403)", r.status_code == 403)
r = httpx.post(f"{BASE}/trips", headers=saf, json={
    "source": "A", "destination": "B", "vehicle_id": 1, "driver_id": 1,
    "cargo_weight": 1, "planned_distance": 1})
check("Safety officer cannot create trips (403)", r.status_code == 403)
r = httpx.post(f"{BASE}/maintenance", headers=fin, json={
    "vehicle_id": 1, "description": "x", "type": "Other"})
check("Financial analyst cannot open maintenance (403)", r.status_code == 403)
r = httpx.post(f"{BASE}/finance/fuel", headers=saf, json={
    "vehicle_id": 1, "liters": 1, "cost": 1})
check("Safety officer cannot log fuel (403)", r.status_code == 403)

# --- Driver scoping: sees and operates only own trips ---
check("Driver login is linked to a Driver record", drv_user.get("driver_id") is not None)
own = httpx.get(f"{BASE}/trips", headers=drv).json()
check("Driver sees only own trips",
      len(own) > 0 and all(t["driver_id"] == drv_user["driver_id"] for t in own))
mgr_drafts = httpx.get(f"{BASE}/trips?status=Draft", headers=mgr).json()
foreign = next((t for t in mgr_drafts if t["driver_id"] != drv_user["driver_id"]), None)
r = httpx.post(f"{BASE}/trips/{foreign['id']}/dispatch", headers=drv)
check("Driver cannot dispatch another driver's trip (403)", r.status_code == 403, r.text)
r = httpx.post(f"{BASE}/trips", headers=drv, json={
    "source": "A", "destination": "B", "vehicle_id": foreign["vehicle_id"],
    "driver_id": foreign["driver_id"], "cargo_weight": 10, "planned_distance": 10})
check("Driver cannot create a trip for another driver (403)", r.status_code == 403, r.text)

# --- Rule 1: unique registration ---
r = httpx.post(f"{BASE}/vehicles", headers=mgr, json={
    "registration_number": "MH12-VAN-01", "name_model": "Dup", "type": "Van",
    "max_load_capacity": 500})
check("Rule 1: duplicate registration rejected", r.status_code == 400, r.text)

# fixture: create a fresh vehicle + valid driver for lifecycle tests
r = httpx.post(f"{BASE}/vehicles", headers=mgr, json={
    "registration_number": "TEST-VAN-99", "name_model": "Test Van", "type": "Van",
    "max_load_capacity": 500, "odometer": 1000, "acquisition_cost": 500000})
veh = r.json(); check("Fixture vehicle created", r.status_code == 201, r.text)
r = httpx.post(f"{BASE}/drivers", headers=mgr, json={
    "name": "Test Alex", "license_number": "TEST-001", "license_category": "LMV",
    "license_expiry_date": (date.today() + timedelta(days=365)).isoformat(),
    "contact_number": "000", "safety_score": 90})
drvr = r.json(); check("Fixture driver created", r.status_code == 201, r.text)

vehicles = httpx.get(f"{BASE}/vehicles", headers=mgr).json()
drivers = httpx.get(f"{BASE}/drivers", headers=mgr).json()
retired = next(v for v in vehicles if v["status"] == "Retired")
suspended = next(d for d in drivers if d["status"] == "Suspended")
expired = next(d for d in drivers if d["license_expiry_date"] < date.today().isoformat())

# --- Safety officer: compliance-only editing ---
r = httpx.put(f"{BASE}/drivers/{suspended['id']}", headers=saf,
              json={"safety_score": suspended["safety_score"]})
check("Safety officer CAN edit compliance fields (200)", r.status_code == 200, r.text)
r = httpx.put(f"{BASE}/drivers/{suspended['id']}", headers=saf,
              json={"name": "Hacked Name"})
check("Safety officer cannot edit driver name (403)", r.status_code == 403, r.text)
r = httpx.post(f"{BASE}/drivers", headers=saf, json={
    "name": "X", "license_number": "X-1", "license_category": "LMV",
    "license_expiry_date": (date.today() + timedelta(days=10)).isoformat(),
    "contact_number": "0"})
check("Safety officer cannot create drivers (403)", r.status_code == 403, r.text)

# --- Financial data is manager/analyst only ---
r = httpx.get(f"{BASE}/finance/fuel", headers=drv)
check("Driver cannot read fuel logs (403)", r.status_code == 403)
r = httpx.get(f"{BASE}/reports/vehicles", headers=saf)
check("Safety officer cannot read reports (403)", r.status_code == 403)
r = httpx.get(f"{BASE}/reports/vehicles", headers=fin)
check("Analyst CAN read reports (200)", r.status_code == 200)
r = httpx.get(f"{BASE}/vehicles/dispatchable", headers=fin)
check("Analyst cannot read dispatch pool (403)", r.status_code == 403)
r = httpx.post(f"{BASE}/ml/predictive-maintenance", headers=fin)
check("Analyst cannot trigger ML re-run (403)", r.status_code == 403)

# --- Rule 2: retired/in-shop excluded from dispatch pool + rejected on create ---
pool = httpx.get(f"{BASE}/vehicles/dispatchable", headers=mgr).json()
check("Rule 2: Retired/In Shop not in dispatchable pool",
      all(v["status"] == "Available" for v in pool))
r = httpx.post(f"{BASE}/trips", headers=mgr, json={
    "source": "A", "destination": "B", "vehicle_id": retired["id"],
    "driver_id": drvr["id"], "cargo_weight": 100, "planned_distance": 50})
check("Rule 2: trip with Retired vehicle rejected", r.status_code == 400, r.text)

# --- Rule 3: expired license / suspended driver rejected ---
r = httpx.post(f"{BASE}/trips", headers=mgr, json={
    "source": "A", "destination": "B", "vehicle_id": veh["id"],
    "driver_id": suspended["id"], "cargo_weight": 100, "planned_distance": 50})
check("Rule 3: Suspended driver rejected", r.status_code == 400, r.text)
r = httpx.post(f"{BASE}/trips", headers=mgr, json={
    "source": "A", "destination": "B", "vehicle_id": veh["id"],
    "driver_id": expired["id"], "cargo_weight": 100, "planned_distance": 50})
check("Rule 3: expired-license driver rejected", r.status_code == 400, r.text)

# --- Rule 11: driver fatigue (>10h on-trip in last 24h) ---
fatigued = next((d for d in drivers if d["name"] == "Deepak Verma"), None)
if fatigued:
    r = httpx.post(f"{BASE}/trips", headers=mgr, json={
        "source": "A", "destination": "B", "vehicle_id": veh["id"],
        "driver_id": fatigued["id"], "cargo_weight": 100, "planned_distance": 50})
    check("Rule 11: fatigued driver (10.5h/24h) rejected",
          r.status_code == 400 and "fatigue" in r.json()["detail"].lower(), r.text)
else:
    check("Rule 11: fatigued driver seeded", False, "Deepak Verma not found — reseed")

# --- Rule 5: cargo over capacity ---
r = httpx.post(f"{BASE}/trips", headers=mgr, json={
    "source": "A", "destination": "B", "vehicle_id": veh["id"],
    "driver_id": drvr["id"], "cargo_weight": 550, "planned_distance": 50})
check("Rule 5: cargo 550 > capacity 500 rejected with clear message",
      r.status_code == 400 and "exceeds" in r.json()["detail"], r.text)

# --- create valid trip + Rule 6: dispatch flips statuses ---
r = httpx.post(f"{BASE}/trips", headers=mgr, json={
    "source": "Pune", "destination": "Mumbai", "vehicle_id": veh["id"],
    "driver_id": drvr["id"], "cargo_weight": 450, "planned_distance": 150,
    "revenue": 5000})
trip = r.json(); check("Valid trip created (450 <= 500) with risk score",
                       r.status_code == 201 and trip.get("risk_label"), r.text)
r = httpx.post(f"{BASE}/trips/{trip['id']}/dispatch", headers=mgr)
t = r.json()
check("Rule 6: dispatch -> trip Dispatched, vehicle+driver On Trip",
      t["status"] == "Dispatched" and t["vehicle"]["status"] == "On Trip"
      and t["driver"]["status"] == "On Trip" and t["dispatched_at"], r.text)

# --- Rule 4: double-booking rejected ---
r = httpx.post(f"{BASE}/trips", headers=mgr, json={
    "source": "A", "destination": "B", "vehicle_id": veh["id"],
    "driver_id": drvr["id"], "cargo_weight": 100, "planned_distance": 50})
check("Rule 4: vehicle/driver already On Trip rejected", r.status_code == 400, r.text)

# --- Rule 7: complete flips back, captures odometer/fuel ---
r = httpx.post(f"{BASE}/trips/{trip['id']}/complete", headers=mgr,
               json={"final_odometer": 1150, "fuel_consumed": 14.5})
t = r.json()
check("Rule 7: complete -> Available/Available, odometer updated",
      t["status"] == "Completed" and t["vehicle"]["status"] == "Available"
      and t["driver"]["status"] == "Available"
      and t["vehicle"]["odometer"] == 1150 and t["fuel_consumed"] == 14.5, r.text)

# --- Rule 8: cancel only from Dispatched, reverts statuses ---
r = httpx.post(f"{BASE}/trips/{trip['id']}/cancel", headers=mgr)
check("Rule 8: cancelling a Completed trip rejected", r.status_code == 400, r.text)
r = httpx.post(f"{BASE}/trips", headers=mgr, json={
    "source": "A", "destination": "B", "vehicle_id": veh["id"],
    "driver_id": drvr["id"], "cargo_weight": 100, "planned_distance": 50})
trip2 = r.json()
httpx.post(f"{BASE}/trips/{trip2['id']}/dispatch", headers=mgr)
r = httpx.post(f"{BASE}/trips/{trip2['id']}/cancel", headers=mgr)
t = r.json()
check("Rule 8: cancel Dispatched -> statuses reverted",
      t["status"] == "Cancelled" and t["vehicle"]["status"] == "Available"
      and t["driver"]["status"] == "Available", r.text)

# --- Rule 9: active maintenance -> In Shop, gone from dispatch pool ---
r = httpx.post(f"{BASE}/maintenance", headers=mgr, json={
    "vehicle_id": veh["id"], "description": "Oil Change", "type": "Oil Change",
    "cost": 3500})
mlog = r.json()
check("Rule 9: open maintenance -> vehicle In Shop",
      r.status_code == 201 and mlog["vehicle"]["status"] == "In Shop", r.text)
pool = httpx.get(f"{BASE}/vehicles/dispatchable", headers=mgr).json()
check("Rule 9: In Shop vehicle hidden from dispatch pool",
      all(v["id"] != veh["id"] for v in pool))
r = httpx.post(f"{BASE}/trips", headers=mgr, json={
    "source": "A", "destination": "B", "vehicle_id": veh["id"],
    "driver_id": drvr["id"], "cargo_weight": 100, "planned_distance": 50})
check("Rule 9: trip against In Shop vehicle rejected", r.status_code == 400, r.text)

# --- Rule 10: close maintenance -> Available (unless Retired) ---
r = httpx.post(f"{BASE}/maintenance/{mlog['id']}/close", headers=mgr)
closed = r.json()
check("Rule 10: close maintenance -> vehicle Available",
      closed["status"] == "Closed" and closed["vehicle"]["status"] == "Available", r.text)

# --- extras: CSV export + reports + ML endpoints ---
r = httpx.get(f"{BASE}/reports/vehicles.csv", headers=fin)
check("CSV export works", r.status_code == 200 and r.text.startswith("vehicle_id"))
r = httpx.get(f"{BASE}/dashboard/kpis", headers=fin)
check("Dashboard KPIs", r.status_code == 200 and "fleet_utilization_pct" in r.json())
r = httpx.get(f"{BASE}/ml/predictive-maintenance", headers=mgr)
check("Predictive maintenance flags at least one vehicle",
      r.status_code == 200 and any(x["flagged"] for x in r.json()))

failed = [n for n, ok in results if not ok]
print(f"\n{len(results) - len(failed)}/{len(results)} passed")
sys.exit(1 if failed else 0)

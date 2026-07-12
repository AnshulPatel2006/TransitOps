"""Automated rehearsal of the exact Section-8 demo script.

Run with the server up:  python demo_rehearsal.py
Then run `python seed.py` to reset demo data before the real demo.

This mirrors what you'll click in the UI step by step, so if this passes,
the live demo path is clean.
"""
import sys
import httpx

BASE = "http://127.0.0.1:8000/api"
ok = True


def step(n, name, cond, detail=""):
    global ok
    ok = ok and bool(cond)
    print(f"{'PASS' if cond else 'FAIL'}  Step {n}: {name}" + (f"  [{detail}]" if detail and not cond else ""))


r = httpx.post(f"{BASE}/auth/login",
               json={"email": "manager@transitops.com", "password": "Demo@123"})
H = {"Authorization": f"Bearer {r.json()['access_token']}"}

# Step 1: register Van-05, capacity 500kg
r = httpx.post(f"{BASE}/vehicles", headers=H, json={
    "registration_number": "MH12-VAN-05", "name_model": "Van-05 (Tata Ace)",
    "type": "Van", "region": "West", "max_load_capacity": 500,
    "odometer": 12000, "acquisition_cost": 600000})
van = r.json()
step(1, "Register Van-05 (cap 500kg, Available)",
     r.status_code == 201 and van["status"] == "Available", r.text)

# Step 2: register driver Alex with valid license
r = httpx.post(f"{BASE}/drivers", headers=H, json={
    "name": "Alex", "license_number": "MH-2024-100200", "license_category": "LMV",
    "license_expiry_date": "2027-12-31", "contact_number": "98200-00000",
    "safety_score": 90})
alex = r.json()
step(2, "Register driver Alex (valid license)", r.status_code == 201, r.text)

# Step 3: create trip with cargo 450 <= 500
r = httpx.post(f"{BASE}/trips", headers=H, json={
    "source": "Pune", "destination": "Mumbai", "vehicle_id": van["id"],
    "driver_id": alex["id"], "cargo_weight": 450, "planned_distance": 150,
    "revenue": 5500})
trip = r.json()
step(3, "Create trip 450kg on 500kg van (validated, allowed)",
     r.status_code == 201, r.text)

# Rule-violation flourish: 550kg must be rejected with the clear message
r = httpx.post(f"{BASE}/trips", headers=H, json={
    "source": "Pune", "destination": "Mumbai", "vehicle_id": van["id"],
    "driver_id": alex["id"], "cargo_weight": 550, "planned_distance": 150})
step("3b", "Overload attempt 550kg rejected",
     r.status_code == 400 and "exceeds" in r.json().get("detail", ""), r.text)

# Step 4: dispatch -> both On Trip
r = httpx.post(f"{BASE}/trips/{trip['id']}/dispatch", headers=H)
t = r.json()
step(4, "Dispatch: vehicle + driver flip to On Trip",
     t["status"] == "Dispatched" and t["vehicle"]["status"] == "On Trip"
     and t["driver"]["status"] == "On Trip", r.text)

# Step 5: complete -> both Available, odometer updated
r = httpx.post(f"{BASE}/trips/{trip['id']}/complete", headers=H,
               json={"final_odometer": 12150, "fuel_consumed": 13.5})
t = r.json()
step(5, "Complete: both back to Available, odometer 12150",
     t["status"] == "Completed" and t["vehicle"]["status"] == "Available"
     and t["driver"]["status"] == "Available"
     and t["vehicle"]["odometer"] == 12150, r.text)

# Step 6: oil change -> In Shop -> hidden from dispatch dropdown
r = httpx.post(f"{BASE}/maintenance", headers=H, json={
    "vehicle_id": van["id"], "description": "Oil Change", "type": "Oil Change",
    "cost": 3500})
mlog = r.json()
step(6, "Oil Change opened: Van-05 -> In Shop",
     r.status_code == 201 and mlog["vehicle"]["status"] == "In Shop", r.text)
pool = httpx.get(f"{BASE}/vehicles/dispatchable", headers=H).json()
step("6b", "Van-05 hidden from new-trip vehicle dropdown",
     all(v["id"] != van["id"] for v in pool))
r = httpx.post(f"{BASE}/maintenance/{mlog['id']}/close", headers=H)
step("6c", "Close maintenance: Van-05 -> Available",
     r.json()["vehicle"]["status"] == "Available", r.text)

# Step 7: reports reflect the completed trip
rows = httpx.get(f"{BASE}/reports/vehicles", headers=H).json()
row = next((x for x in rows if x["vehicle_id"] == van["id"]), None)
step(7, "Reports: Van-05 shows 1 trip, cost & efficiency computed",
     row and row["completed_trips"] == 1 and row["fuel_efficiency_km_per_l"]
     and row["maintenance_cost"] == 3500, str(row))

# Step 8: flourishes present
flags = httpx.get(f"{BASE}/ml/predictive-maintenance", headers=H).json()
step(8, "Predictive maintenance flag visible (MH14-VAN-03)",
     any(f["flagged"] and f["registration_number"] == "MH14-VAN-03" for f in flags))
drafts = httpx.get(f"{BASE}/trips?status=Draft", headers=H).json()
step("8b", "High-risk draft trip with recommendation present",
     any(t["risk_label"] == "High" for t in drafts))

print("\nDemo rehearsal " + ("PASSED — run `python seed.py` to reset before the real demo."
                             if ok else "FAILED — see steps above."))
sys.exit(0 if ok else 1)

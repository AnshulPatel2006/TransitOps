"""Seed demo data. Run:  python seed.py

Resets the database, creates one user per role, a fleet with varied statuses,
90 days of trip/fuel/maintenance history, and deterministic ML demo hooks:
  - VAN-03 is engineered to be flagged "Maintenance Recommended" (huge odometer,
    no maintenance in months, erratic fuel consumption, heavy usage)
  - A Draft trip Mumbai -> Pune with a low-safety-score driver scores High risk
    (Mumbai hashes to 'Thunderstorm' in the offline weather fallback)

Demo logins (all password: Demo@123):
  manager@transitops.com  (Fleet Manager)
  driver@transitops.com   (Driver)
  safety@transitops.com   (Safety Officer)
  finance@transitops.com  (Financial Analyst)
"""
import random
from datetime import datetime, date, timedelta

from app.database import Base, engine, SessionLocal
from app import models, ml
from app.models import (
    UserRole, VehicleStatus, DriverStatus, TripStatus, MaintenanceStatus
)
from app.security import hash_password

random.seed(42)

Base.metadata.drop_all(bind=engine)
Base.metadata.create_all(bind=engine)
db = SessionLocal()

today = date.today()
now = datetime.utcnow()

# ---------- Users ----------
users = [
    models.User(name="Maya Iyer", email="manager@transitops.com",
                role=UserRole.fleet_manager, password_hash=hash_password("Demo@123")),
    models.User(name="Dev Sharma", email="driver@transitops.com",
                role=UserRole.driver, password_hash=hash_password("Demo@123")),
    models.User(name="Sana Qureshi", email="safety@transitops.com",
                role=UserRole.safety_officer, password_hash=hash_password("Demo@123")),
    models.User(name="Farhan Ali", email="finance@transitops.com",
                role=UserRole.financial_analyst, password_hash=hash_password("Demo@123")),
]
db.add_all(users)

# ---------- Vehicles ----------
def vehicle(reg, model, vtype, region, cap, odo, cost, status=VehicleStatus.available,
            created_days_ago=400):
    v = models.Vehicle(
        registration_number=reg, name_model=model, type=vtype, region=region,
        max_load_capacity=cap, odometer=odo, acquisition_cost=cost, status=status,
        created_at=now - timedelta(days=created_days_ago),
    )
    db.add(v)
    return v

v1 = vehicle("MH12-VAN-01", "Tata Ace Gold", "Van", "West", 750, 42_300, 650_000)
v2 = vehicle("MH12-VAN-02", "Mahindra Supro", "Van", "West", 900, 38_150, 700_000)
v3 = vehicle("MH14-VAN-03", "Tata Ace (2019)", "Van", "West", 750, 96_800, 550_000)  # ML flag target
v4 = vehicle("DL01-TRK-01", "Ashok Leyland Dost", "Truck", "North", 2500, 55_400, 1_450_000)
v5 = vehicle("DL01-TRK-02", "Eicher Pro 2049", "Truck", "North", 3500, 29_900, 1_900_000)
v6 = vehicle("KA05-BUS-01", "Force Traveller", "Bus", "South", 1200, 61_200, 1_600_000)
v7 = vehicle("MH12-VAN-04", "Maruti Super Carry", "Van", "West", 650, 18_700, 520_000)
v8 = vehicle("KA05-TRK-03", "Tata 407", "Truck", "South", 2200, 88_500, 1_100_000,
             status=VehicleStatus.retired)
db.flush()

# ---------- Drivers ----------
def driver(name, lic, cat, expiry, phone, score, status=DriverStatus.available):
    d = models.Driver(name=name, license_number=lic, license_category=cat,
                      license_expiry_date=expiry, contact_number=phone,
                      safety_score=score, status=status)
    db.add(d)
    return d

d1 = driver("Ravi Kumar", "MH-2021-448821", "LMV", today + timedelta(days=700), "98220-11001", 92)
d2 = driver("Sunil Pawar", "MH-2019-302214", "HMV", today + timedelta(days=420), "98220-11002", 85)
d3 = driver("Imran Shaikh", "DL-2020-118876", "HMV", today + timedelta(days=21), "98110-11003", 78)   # expiring <30d
d4 = driver("Prakash Rao", "KA-2018-556690", "LMV", today - timedelta(days=45), "99000-11004", 74)    # EXPIRED
d5 = driver("Vikram Singh", "DL-2017-887730", "HMV", today + timedelta(days=900), "98110-11005", 40)  # low safety
d6 = driver("Anil Yadav", "MH-2022-990011", "LMV", today + timedelta(days=1100), "98220-11006", 88)
d7 = driver("Rakesh Jena", "KA-2016-234567", "HMV", today + timedelta(days=300), "99000-11007", 55,
            status=DriverStatus.suspended)  # SUSPENDED
d8 = driver("Mohan Das", "MH-2020-776655", "LMV", today + timedelta(days=500), "98220-11008", 81,
            status=DriverStatus.off_duty)
# FATIGUED demo driver: 10.5h on-trip inside the last 24h (limit 10h) — valid
# licence, Available status, but rule 11 blocks any new assignment.
d9 = driver("Deepak Verma", "MH-2023-334455", "LMV", today + timedelta(days=800), "98220-11009", 82)
# Driver record for the driver-role LOGIN (driver@transitops.com) — that account
# can only see/operate trips assigned to this record.
d10 = driver("Dev Sharma", "MH-2022-445566", "LMV", today + timedelta(days=600), "98220-11010", 87)
db.flush()
users[1].driver_id = d10.id  # link driver@transitops.com -> Dev Sharma

for disp_hours_ago, comp_hours_ago in [(11, 5), (5, 0.5)]:  # 6h + 4.5h = 10.5h
    disp = now - timedelta(hours=disp_hours_ago)
    comp = now - timedelta(hours=comp_hours_ago)
    db.add(models.Trip(
        source="Pune", destination="Mumbai", vehicle_id=v7.id, driver_id=d9.id,
        cargo_weight=400, planned_distance=150, revenue=4800,
        status=TripStatus.completed,
        created_at=disp - timedelta(hours=1), dispatched_at=disp,
        completed_at=comp, fuel_consumed=14.0,
    ))

# ---------- Historical completed trips (last 90 days) ----------
routes = [
    ("Pune", "Mumbai", 150), ("Mumbai", "Pune", 150), ("Mumbai", "Nashik", 170),
    ("Delhi", "Jaipur", 280), ("Delhi", "Chandigarh", 250),
    ("Bengaluru", "Mysuru", 145), ("Bengaluru", "Chennai", 350),
]
fleet_pool = [v1, v2, v3, v4, v5, v6, v7]
driver_pool = [d1, d2, d3, d5, d6]

trip_id_counter = 0
for i in range(55):
    src, dst, dist = random.choice(routes)
    v = random.choice(fleet_pool)
    dr = random.choice(driver_pool)
    days_ago = random.randint(2, 90)
    start = now - timedelta(days=days_ago, hours=random.randint(1, 10))
    # VAN-03 burns fuel erratically (feeds the fuel-variance anomaly feature)
    if v is v3:
        lper100 = random.choice([8.5, 9.0, 14.5, 16.0, 19.5])
    else:
        lper100 = round(random.uniform(8.0, 11.5), 1)
    fuel = round(dist * lper100 / 100, 1)
    cargo = round(random.uniform(0.4, 0.95) * v.max_load_capacity)
    t = models.Trip(
        source=src, destination=dst, vehicle_id=v.id, driver_id=dr.id,
        cargo_weight=cargo, planned_distance=dist,
        revenue=round(dist * random.uniform(28, 45)),
        status=TripStatus.completed,
        created_at=start - timedelta(hours=2),
        dispatched_at=start,
        completed_at=start + timedelta(hours=dist / 45),
        final_odometer=None, fuel_consumed=fuel,
    )
    db.add(t)
    trip_id_counter += 1

# extra recent trips for VAN-03 (heavy recent usage -> anomaly)
for i in range(10):
    src, dst, dist = random.choice(routes[:3])
    start = now - timedelta(days=random.randint(1, 25), hours=5)
    db.add(models.Trip(
        source=src, destination=dst, vehicle_id=v3.id, driver_id=random.choice([d2, d6]).id,
        cargo_weight=600, planned_distance=dist,
        revenue=round(dist * 32),
        status=TripStatus.completed,
        created_at=start - timedelta(hours=2), dispatched_at=start,
        completed_at=start + timedelta(hours=dist / 45),
        fuel_consumed=round(dist * random.choice([9.0, 15.5, 18.0]) / 100, 1),
    ))

# Mumbai -> Pune congested history: high fuel per km => route-history delay signal
for i in range(6):
    start = now - timedelta(days=random.randint(5, 60), hours=9)
    db.add(models.Trip(
        source="Mumbai", destination="Pune", vehicle_id=v2.id, driver_id=d2.id,
        cargo_weight=500, planned_distance=150, revenue=5200,
        status=TripStatus.completed,
        created_at=start - timedelta(hours=1), dispatched_at=start,
        completed_at=start + timedelta(hours=5),
        fuel_consumed=round(150 * random.uniform(13.5, 17.0) / 100, 1),  # >12 L/100km
    ))
db.flush()

# ---------- Maintenance history ----------
# Every vehicle EXCEPT VAN-03 got serviced recently (VAN-03's neglect is the anomaly)
maint_data = [
    (v1, "Oil change + filter", "Oil Change", 3500, 20),
    (v2, "Brake pad replacement", "Brake Service", 6200, 35),
    (v4, "Full service", "General Service", 12500, 15),
    (v5, "Tyre rotation + alignment", "Tyres", 4800, 42),
    (v6, "AC + coolant service", "General Service", 7100, 28),
    (v7, "Oil change", "Oil Change", 3200, 12),
]
for v, desc, mtype, cost, days_ago in maint_data:
    created = now - timedelta(days=days_ago)
    db.add(models.MaintenanceLog(
        vehicle_id=v.id, description=desc, type=mtype, cost=cost,
        status=MaintenanceStatus.closed, created_at=created,
        closed_at=created + timedelta(days=1),
    ))
# VAN-03: last maintenance 200 days ago
old = now - timedelta(days=200)
db.add(models.MaintenanceLog(
    vehicle_id=v3.id, description="Oil change (long overdue since)", type="Oil Change",
    cost=3000, status=MaintenanceStatus.closed, created_at=old,
    closed_at=old + timedelta(days=1),
))

# ---------- Fuel logs & expenses ----------
for v in fleet_pool:
    for i in range(random.randint(4, 8)):
        liters = round(random.uniform(25, 60), 1)
        db.add(models.FuelLog(
            vehicle_id=v.id, liters=liters, cost=round(liters * 96.5, 0),
            date=today - timedelta(days=random.randint(1, 85)),
        ))
    for i in range(random.randint(2, 5)):
        db.add(models.Expense(
            vehicle_id=v.id, type=random.choice(["toll", "toll", "other"]),
            amount=round(random.uniform(150, 900), 0),
            date=today - timedelta(days=random.randint(1, 85)),
        ))

# ---------- Draft trips for the risk-score demo ----------
db.flush()
# HIGH risk: Mumbai (fallback weather: Thunderstorm) + low-safety driver + long haul + congested route
high = models.Trip(
    source="Mumbai", destination="Pune", vehicle_id=v5.id, driver_id=d5.id,
    cargo_weight=2800, planned_distance=450, revenue=14500, status=TripStatus.draft,
)
# LOW risk: short off-route hop with the best driver
low = models.Trip(
    source="Pune", destination="Nashik", vehicle_id=v7.id, driver_id=d1.id,
    cargo_weight=400, planned_distance=210, revenue=6800, status=TripStatus.draft,
)
# Dev Sharma's own trips (for the driver-login view): one completed, one draft
dev_done_start = now - timedelta(days=3, hours=6)
dev_done = models.Trip(
    source="Pune", destination="Nashik", vehicle_id=v1.id, driver_id=d10.id,
    cargo_weight=500, planned_distance=170, revenue=5400,
    status=TripStatus.completed,
    created_at=dev_done_start - timedelta(hours=1), dispatched_at=dev_done_start,
    completed_at=dev_done_start + timedelta(hours=4), fuel_consumed=16.2,
)
dev_draft = models.Trip(
    source="Nashik", destination="Pune", vehicle_id=v2.id, driver_id=d10.id,
    cargo_weight=550, planned_distance=170, revenue=5600, status=TripStatus.draft,
)
db.add_all([high, low, dev_done, dev_draft])
db.commit()

ml.score_trip_risk(db, high, when=datetime(2026, 1, 1, 18, 0))  # rush hour, deterministic
ml.score_trip_risk(db, low, when=datetime(2026, 1, 1, 13, 0))
ml.score_trip_risk(db, dev_draft, when=datetime(2026, 1, 1, 13, 0))

# ---------- Predictive maintenance pass ----------
results = ml.run_predictive_maintenance(db)

print("Seeded OK.")
print(f"  Users: 4 (password Demo@123) | Vehicles: 8 | Drivers: 10 | Trips: {db.query(models.Trip).count()}")
print("  Fatigued driver: Deepak Verma (10.5h on-trip in last 24h — dispatch will be blocked)")
print(f"  driver@transitops.com is linked to driver 'Dev Sharma' (#{d10.id}) — sees only own trips")
print(f"  High-risk draft trip #{high.id}: {high.risk_label} ({high.risk_score})")
print(f"  Low-risk draft trip #{low.id}: {low.risk_label} ({low.risk_score})")
flagged = [r["registration_number"] for r in results if r["flagged"]]
print(f"  Maintenance recommended: {flagged}")
db.close()

"""Business-rule enforcement layer.

Every mandatory rule from the spec lives here as an explicit, named check
with a clear error message. Routers call these; nothing is UI-only.
"""
from datetime import datetime, date, timedelta

from fastapi import HTTPException
from sqlalchemy.orm import Session

from . import models
from .models import VehicleStatus, DriverStatus, TripStatus, MaintenanceStatus


def fail(msg: str, code: int = 400):
    raise HTTPException(status_code=code, detail=msg)


# ---------- Driver fatigue (rule 11) ----------

FATIGUE_LIMIT_HOURS = 10.0


def on_trip_hours_last_24h(db: Session, driver_id: int) -> float:
    """Cumulative hours the driver spent On Trip within the last 24h window.

    Counts the overlap of each dispatched/completed trip's active interval
    [dispatched_at, completed_at or now] with [now - 24h, now].
    Cancelled trips are excluded.
    """
    now = datetime.utcnow()
    window_start = now - timedelta(hours=24)
    trips = (
        db.query(models.Trip)
        .filter(
            models.Trip.driver_id == driver_id,
            models.Trip.dispatched_at.isnot(None),
            models.Trip.status.in_([TripStatus.dispatched, TripStatus.completed]),
        )
        .all()
    )
    total = 0.0
    for t in trips:
        end = t.completed_at or now
        if end <= window_start:
            continue
        overlap = (min(end, now) - max(t.dispatched_at, window_start)).total_seconds() / 3600
        if overlap > 0:
            total += overlap
    return total


# ---------- Dispatch-eligibility queries (rules 2, 3, 4) ----------

def dispatchable_vehicles(db: Session):
    """Vehicles selectable for a new trip: not Retired, not In Shop, not On Trip."""
    return (
        db.query(models.Vehicle)
        .filter(models.Vehicle.status == VehicleStatus.available)
        .all()
    )


def dispatchable_drivers(db: Session):
    """Drivers selectable for a new trip: Available, license not expired."""
    return (
        db.query(models.Driver)
        .filter(
            models.Driver.status == DriverStatus.available,
            models.Driver.license_expiry_date >= date.today(),
        )
        .all()
    )


# ---------- Trip creation & lifecycle ----------

def validate_trip_assignment(db: Session, vehicle_id: int, driver_id: int,
                             cargo_weight: float):
    vehicle = db.query(models.Vehicle).get(vehicle_id)
    driver = db.query(models.Driver).get(driver_id)
    if vehicle is None:
        fail(f"Vehicle {vehicle_id} not found", 404)
    if driver is None:
        fail(f"Driver {driver_id} not found", 404)

    # Rule 2: Retired / In Shop vehicles are not dispatchable
    if vehicle.status == VehicleStatus.retired:
        fail(f"Vehicle {vehicle.registration_number} is Retired and cannot be assigned")
    if vehicle.status == VehicleStatus.in_shop:
        fail(f"Vehicle {vehicle.registration_number} is In Shop (active maintenance) and cannot be assigned")
    # Rule 4: already On Trip
    if vehicle.status == VehicleStatus.on_trip:
        fail(f"Vehicle {vehicle.registration_number} is already On Trip")
    if driver.status == DriverStatus.on_trip:
        fail(f"Driver {driver.name} is already On Trip")
    # Rule 3: suspended / expired license
    if driver.status == DriverStatus.suspended:
        fail(f"Driver {driver.name} is Suspended and cannot be dispatched")
    if driver.status == DriverStatus.off_duty:
        fail(f"Driver {driver.name} is Off Duty and cannot be dispatched")
    if driver.license_expiry_date < date.today():
        fail(f"Driver {driver.name}'s license expired on {driver.license_expiry_date.isoformat()}")
    # Rule 11: driver fatigue — block assignment past the 24h on-trip limit
    hours = on_trip_hours_last_24h(db, driver.id)
    if hours > FATIGUE_LIMIT_HOURS:
        fail(f"Driver {driver.name} has {hours:.1f}h on-trip in the last 24h "
             f"(fatigue limit {FATIGUE_LIMIT_HOURS:g}h) — assign a rested driver")
    # Rule 5: cargo weight vs capacity
    if cargo_weight > vehicle.max_load_capacity:
        fail(f"Cargo weight {cargo_weight:g}kg exceeds vehicle capacity {vehicle.max_load_capacity:g}kg")

    return vehicle, driver


def dispatch_trip(db: Session, trip: models.Trip):
    if trip.status != TripStatus.draft:
        fail(f"Only Draft trips can be dispatched (current status: {trip.status.value})")

    # Re-validate at dispatch time — state may have changed since the draft was created
    vehicle, driver = validate_trip_assignment(
        db, trip.vehicle_id, trip.driver_id, trip.cargo_weight
    )

    # Rule 6: flip statuses atomically
    vehicle.status = VehicleStatus.on_trip
    driver.status = DriverStatus.on_trip
    trip.status = TripStatus.dispatched
    trip.dispatched_at = datetime.utcnow()
    db.commit()
    db.refresh(trip)
    return trip


def complete_trip(db: Session, trip: models.Trip, final_odometer: float,
                  fuel_consumed: float):
    if trip.status != TripStatus.dispatched:
        fail(f"Only Dispatched trips can be completed (current status: {trip.status.value})")
    vehicle = trip.vehicle
    if final_odometer < vehicle.odometer:
        fail(f"Final odometer {final_odometer:g}km cannot be less than current odometer {vehicle.odometer:g}km")
    if fuel_consumed < 0:
        fail("Fuel consumed cannot be negative")

    # Rule 7
    trip.status = TripStatus.completed
    trip.completed_at = datetime.utcnow()
    trip.final_odometer = final_odometer
    trip.fuel_consumed = fuel_consumed
    vehicle.odometer = final_odometer
    vehicle.status = VehicleStatus.available
    trip.driver.status = DriverStatus.available
    db.commit()
    db.refresh(trip)
    return trip


def cancel_trip(db: Session, trip: models.Trip):
    # Rule 8: cancel only from Dispatched; revert statuses
    if trip.status != TripStatus.dispatched:
        fail(f"Only Dispatched trips can be cancelled (current status: {trip.status.value})")
    trip.status = TripStatus.cancelled
    trip.vehicle.status = VehicleStatus.available
    trip.driver.status = DriverStatus.available
    db.commit()
    db.refresh(trip)
    return trip


# ---------- Maintenance workflow ----------

def open_maintenance(db: Session, vehicle_id: int, description: str,
                     mtype: str, cost: float):
    vehicle = db.query(models.Vehicle).get(vehicle_id)
    if vehicle is None:
        fail(f"Vehicle {vehicle_id} not found", 404)
    if vehicle.status == VehicleStatus.on_trip:
        fail(f"Vehicle {vehicle.registration_number} is On Trip — complete or cancel the trip before opening maintenance")
    if vehicle.status == VehicleStatus.retired:
        fail(f"Vehicle {vehicle.registration_number} is Retired")

    log = models.MaintenanceLog(
        vehicle_id=vehicle_id, description=description, type=mtype, cost=cost,
        status=MaintenanceStatus.active,
    )
    # Rule 9: vehicle goes In Shop and disappears from dispatch pools
    vehicle.status = VehicleStatus.in_shop
    vehicle.maintenance_flag = 0  # recommendation satisfied once it's in the shop
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


def close_maintenance(db: Session, log: models.MaintenanceLog):
    if log.status == MaintenanceStatus.closed:
        fail("Maintenance log is already closed")
    log.status = MaintenanceStatus.closed
    log.closed_at = datetime.utcnow()

    # Rule 10: back to Available unless Retired, and only if no other
    # maintenance is still active on the same vehicle
    vehicle = log.vehicle
    other_active = (
        db.query(models.MaintenanceLog)
        .filter(
            models.MaintenanceLog.vehicle_id == vehicle.id,
            models.MaintenanceLog.status == MaintenanceStatus.active,
            models.MaintenanceLog.id != log.id,
        )
        .count()
    )
    if vehicle.status != VehicleStatus.retired and other_active == 0:
        vehicle.status = VehicleStatus.available
    db.commit()
    db.refresh(log)
    return log

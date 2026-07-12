import csv
import io

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func

from ..database import get_db
from .. import models
from ..models import TripStatus, VehicleStatus, UserRole
from ..security import require_roles

router = APIRouter(prefix="/api/reports", tags=["reports"])

# Spec: manager views all reports; analyst views cost reports. Nobody else.
reports_read = require_roles(UserRole.fleet_manager, UserRole.financial_analyst)


def _vehicle_report_rows(db: Session):
    """One row per vehicle: distance, fuel, efficiency, costs, revenue, ROI."""
    rows = []
    for v in db.query(models.Vehicle).order_by(models.Vehicle.id).all():
        trips = (
            db.query(models.Trip)
            .filter(models.Trip.vehicle_id == v.id,
                    models.Trip.status == TripStatus.completed)
            .all()
        )
        distance = sum(t.planned_distance or 0 for t in trips)
        trip_fuel = sum(t.fuel_consumed or 0 for t in trips)
        revenue = sum(t.revenue or 0 for t in trips)

        fuel_cost = db.query(func.coalesce(func.sum(models.FuelLog.cost), 0.0)) \
            .filter(models.FuelLog.vehicle_id == v.id).scalar()
        maint_cost = db.query(func.coalesce(func.sum(models.MaintenanceLog.cost), 0.0)) \
            .filter(models.MaintenanceLog.vehicle_id == v.id).scalar()
        other = db.query(func.coalesce(func.sum(models.Expense.amount), 0.0)) \
            .filter(models.Expense.vehicle_id == v.id).scalar()

        efficiency = round(distance / trip_fuel, 2) if trip_fuel else None  # km per liter
        total_cost = fuel_cost + maint_cost + other
        roi = None
        if v.acquisition_cost:
            roi = round((revenue - (maint_cost + fuel_cost)) / v.acquisition_cost, 3)

        rows.append({
            "vehicle_id": v.id,
            "registration_number": v.registration_number,
            "name_model": v.name_model,
            "type": v.type,
            "status": v.status.value,
            "completed_trips": len(trips),
            "total_distance_km": round(distance, 1),
            "fuel_consumed_l": round(trip_fuel, 1),
            "fuel_efficiency_km_per_l": efficiency,
            "fuel_cost": round(fuel_cost, 2),
            "maintenance_cost": round(maint_cost, 2),
            "other_expenses": round(other, 2),
            "total_operational_cost": round(total_cost, 2),
            "revenue": round(revenue, 2),
            "acquisition_cost": round(v.acquisition_cost or 0, 2),
            "roi": roi,
        })
    return rows


@router.get("/vehicles")
def vehicle_report(db: Session = Depends(get_db),
                   user: models.User = Depends(reports_read)):
    return _vehicle_report_rows(db)


@router.get("/summary")
def summary(db: Session = Depends(get_db),
            user: models.User = Depends(reports_read)):
    rows = _vehicle_report_rows(db)
    total_vehicles = db.query(models.Vehicle) \
        .filter(models.Vehicle.status != VehicleStatus.retired).count()
    on_trip = db.query(models.Vehicle) \
        .filter(models.Vehicle.status == VehicleStatus.on_trip).count()
    total_distance = sum(r["total_distance_km"] for r in rows)
    total_fuel = sum(r["fuel_consumed_l"] for r in rows)
    return {
        "fleet_utilization_pct": round(on_trip / total_vehicles * 100, 1) if total_vehicles else 0,
        "total_distance_km": round(total_distance, 1),
        "total_fuel_l": round(total_fuel, 1),
        "avg_fuel_efficiency_km_per_l": round(total_distance / total_fuel, 2) if total_fuel else None,
        "total_operational_cost": round(sum(r["total_operational_cost"] for r in rows), 2),
        "total_revenue": round(sum(r["revenue"] for r in rows), 2),
    }


@router.get("/vehicles.csv")
def vehicle_report_csv(db: Session = Depends(get_db),
                       user: models.User = Depends(reports_read)):
    rows = _vehicle_report_rows(db)
    buf = io.StringIO()
    if rows:
        writer = csv.DictWriter(buf, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=fleet_report.csv"},
    )

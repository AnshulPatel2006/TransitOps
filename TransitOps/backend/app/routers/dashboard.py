from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models
from ..models import VehicleStatus, DriverStatus, TripStatus
from ..security import get_current_user

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/kpis")
def kpis(db: Session = Depends(get_db),
         user: models.User = Depends(get_current_user)):
    V, D, T = models.Vehicle, models.Driver, models.Trip

    total_vehicles = db.query(V).filter(V.status != VehicleStatus.retired).count()
    available = db.query(V).filter(V.status == VehicleStatus.available).count()
    on_trip = db.query(V).filter(V.status == VehicleStatus.on_trip).count()
    in_shop = db.query(V).filter(V.status == VehicleStatus.in_shop).count()
    active_trips = db.query(T).filter(T.status == TripStatus.dispatched).count()
    pending_trips = db.query(T).filter(T.status == TripStatus.draft).count()
    drivers_on_duty = db.query(D).filter(
        D.status.in_([DriverStatus.available, DriverStatus.on_trip])
    ).count()
    flagged = db.query(V).filter(V.maintenance_flag == 1,
                                 V.status != VehicleStatus.retired).count()

    utilization = round(on_trip / total_vehicles * 100, 1) if total_vehicles else 0.0

    return {
        "active_vehicles": total_vehicles,
        "available_vehicles": available,
        "vehicles_on_trip": on_trip,
        "vehicles_in_maintenance": in_shop,
        "active_trips": active_trips,
        "pending_trips": pending_trips,
        "drivers_on_duty": drivers_on_duty,
        "fleet_utilization_pct": utilization,
        "maintenance_recommended": flagged,
    }

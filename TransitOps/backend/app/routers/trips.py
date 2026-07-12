from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from .. import models, schemas, services, ml
from ..models import UserRole
from ..security import get_current_user, require_roles

router = APIRouter(prefix="/api/trips", tags=["trips"])

can_operate = require_roles(UserRole.fleet_manager, UserRole.driver)


def _enforce_driver_scope(user: models.User, trip: models.Trip):
    """Drivers may only act on trips assigned to their own Driver record.
    Fleet managers are unrestricted. Enforced server-side, not just UI."""
    if user.role == UserRole.driver and trip.driver_id != user.driver_id:
        raise HTTPException(
            403, detail="Drivers can only operate trips assigned to them"
        )


def _trip_or_404(db: Session, trip_id: int) -> models.Trip:
    trip = (
        db.query(models.Trip)
        .options(joinedload(models.Trip.vehicle), joinedload(models.Trip.driver))
        .filter(models.Trip.id == trip_id)
        .first()
    )
    if trip is None:
        raise HTTPException(404, detail="Trip not found")
    return trip


@router.get("", response_model=List[schemas.TripOut])
def list_trips(status: Optional[str] = None, db: Session = Depends(get_db),
               user: models.User = Depends(get_current_user)):
    q = db.query(models.Trip).options(
        joinedload(models.Trip.vehicle), joinedload(models.Trip.driver)
    )
    # Drivers see only their assigned trips (spec: "view assigned trip only")
    if user.role == UserRole.driver:
        q = q.filter(models.Trip.driver_id == (user.driver_id or -1))
    if status:
        q = q.filter(models.Trip.status == status)
    return q.order_by(models.Trip.id.desc()).all()


@router.post("", response_model=schemas.TripOut, status_code=201)
def create_trip(body: schemas.TripCreate, db: Session = Depends(get_db),
                user: models.User = Depends(can_operate)):
    # Drivers can only create trips assigned to themselves
    if user.role == UserRole.driver and body.driver_id != user.driver_id:
        raise HTTPException(
            403, detail="Drivers can only create trips assigned to themselves"
        )
    # Rules 2-5 validated up front so a Draft is always dispatch-eligible at creation
    services.validate_trip_assignment(
        db, body.vehicle_id, body.driver_id, body.cargo_weight
    )
    if body.planned_distance <= 0:
        raise HTTPException(400, detail="Planned distance must be positive")
    trip = models.Trip(**body.model_dump())
    db.add(trip)
    db.commit()
    db.refresh(trip)
    # score dispatch risk on every new draft
    try:
        ml.score_trip_risk(db, trip)
    except Exception:
        pass  # risk scoring must never block trip creation
    return _trip_or_404(db, trip.id)


@router.post("/{trip_id}/dispatch", response_model=schemas.TripOut)
def dispatch(trip_id: int, db: Session = Depends(get_db),
             user: models.User = Depends(can_operate)):
    trip = _trip_or_404(db, trip_id)
    _enforce_driver_scope(user, trip)
    services.dispatch_trip(db, trip)
    return _trip_or_404(db, trip_id)


@router.post("/{trip_id}/complete", response_model=schemas.TripOut)
def complete(trip_id: int, body: schemas.TripComplete,
             db: Session = Depends(get_db),
             user: models.User = Depends(can_operate)):
    trip = _trip_or_404(db, trip_id)
    _enforce_driver_scope(user, trip)
    services.complete_trip(db, trip, body.final_odometer, body.fuel_consumed)
    return _trip_or_404(db, trip_id)


@router.post("/{trip_id}/cancel", response_model=schemas.TripOut)
def cancel(trip_id: int, db: Session = Depends(get_db),
           user: models.User = Depends(can_operate)):
    trip = _trip_or_404(db, trip_id)
    _enforce_driver_scope(user, trip)
    services.cancel_trip(db, trip)
    return _trip_or_404(db, trip_id)


@router.post("/{trip_id}/score-risk", response_model=schemas.TripOut)
def rescore_risk(trip_id: int, db: Session = Depends(get_db),
                 user: models.User = Depends(can_operate)):
    trip = _trip_or_404(db, trip_id)
    _enforce_driver_scope(user, trip)
    ml.score_trip_risk(db, trip)
    return _trip_or_404(db, trip_id)

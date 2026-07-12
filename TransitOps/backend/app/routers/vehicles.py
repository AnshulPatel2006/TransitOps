from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models, schemas, services
from ..models import UserRole
from ..security import get_current_user, require_roles

router = APIRouter(prefix="/api/vehicles", tags=["vehicles"])

manage = require_roles(UserRole.fleet_manager)
# Dispatch pools are an operational concern — trip-creating roles only
dispatch_roles = require_roles(UserRole.fleet_manager, UserRole.driver)


@router.get("", response_model=List[schemas.VehicleOut])
def list_vehicles(
    status: Optional[str] = None,
    type: Optional[str] = None,
    region: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    q = db.query(models.Vehicle)
    if status:
        q = q.filter(models.Vehicle.status == status)
    if type:
        q = q.filter(models.Vehicle.type == type)
    if region:
        q = q.filter(models.Vehicle.region == region)
    if search:
        like = f"%{search}%"
        q = q.filter(
            models.Vehicle.registration_number.ilike(like)
            | models.Vehicle.name_model.ilike(like)
        )
    return q.order_by(models.Vehicle.id).all()


@router.get("/dispatchable", response_model=List[schemas.VehicleOut])
def list_dispatchable(db: Session = Depends(get_db),
                      user: models.User = Depends(dispatch_roles)):
    """Rule 2/4: only Available vehicles appear in trip-creation dropdowns."""
    return services.dispatchable_vehicles(db)


@router.post("", response_model=schemas.VehicleOut, status_code=201)
def create_vehicle(body: schemas.VehicleCreate, db: Session = Depends(get_db),
                   user: models.User = Depends(manage)):
    # Rule 1: unique registration number, checked explicitly for a clear message
    exists = (
        db.query(models.Vehicle)
        .filter(models.Vehicle.registration_number == body.registration_number)
        .first()
    )
    if exists:
        raise HTTPException(
            400, detail=f"Registration number '{body.registration_number}' is already in use"
        )
    if body.max_load_capacity <= 0:
        raise HTTPException(400, detail="Max load capacity must be positive")
    vehicle = models.Vehicle(**body.model_dump())
    db.add(vehicle)
    db.commit()
    db.refresh(vehicle)
    return vehicle


@router.put("/{vehicle_id}", response_model=schemas.VehicleOut)
def update_vehicle(vehicle_id: int, body: schemas.VehicleUpdate,
                   db: Session = Depends(get_db),
                   user: models.User = Depends(manage)):
    vehicle = db.query(models.Vehicle).get(vehicle_id)
    if vehicle is None:
        raise HTTPException(404, detail="Vehicle not found")
    data = body.model_dump(exclude_unset=True)
    new_reg = data.get("registration_number")
    if new_reg and new_reg != vehicle.registration_number:
        if db.query(models.Vehicle).filter(
            models.Vehicle.registration_number == new_reg
        ).first():
            raise HTTPException(400, detail=f"Registration number '{new_reg}' is already in use")
    for k, v in data.items():
        setattr(vehicle, k, v)
    db.commit()
    db.refresh(vehicle)
    return vehicle


@router.delete("/{vehicle_id}", status_code=204)
def retire_vehicle(vehicle_id: int, db: Session = Depends(get_db),
                   user: models.User = Depends(manage)):
    """Soft delete: mark Retired (keeps history for reports)."""
    vehicle = db.query(models.Vehicle).get(vehicle_id)
    if vehicle is None:
        raise HTTPException(404, detail="Vehicle not found")
    if vehicle.status == models.VehicleStatus.on_trip:
        raise HTTPException(400, detail="Cannot retire a vehicle that is On Trip")
    vehicle.status = models.VehicleStatus.retired
    db.commit()

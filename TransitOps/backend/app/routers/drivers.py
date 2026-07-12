from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models, schemas, services
from ..models import UserRole
from ..security import get_current_user, require_roles

router = APIRouter(prefix="/api/drivers", tags=["drivers"])

# Fleet managers manage the roster; safety officers may only edit compliance.
roster_admin = require_roles(UserRole.fleet_manager)
can_edit = require_roles(UserRole.fleet_manager, UserRole.safety_officer)

# The only fields a safety officer may change (spec: licence status, compliance,
# safety scores). Everything else on a driver is roster administration.
SAFETY_OFFICER_FIELDS = {
    "license_number", "license_category", "license_expiry_date",
    "safety_score", "status",
}


@router.get("", response_model=List[schemas.DriverOut])
def list_drivers(status: Optional[str] = None, search: Optional[str] = None,
                 db: Session = Depends(get_db),
                 user: models.User = Depends(get_current_user)):
    q = db.query(models.Driver)
    if status:
        q = q.filter(models.Driver.status == status)
    if search:
        like = f"%{search}%"
        q = q.filter(models.Driver.name.ilike(like)
                     | models.Driver.license_number.ilike(like))
    return q.order_by(models.Driver.id).all()


@router.get("/dispatchable", response_model=List[schemas.DriverOut])
def list_dispatchable(db: Session = Depends(get_db),
                      user: models.User = Depends(
                          require_roles(UserRole.fleet_manager, UserRole.driver))):
    """Rule 3/4: Available drivers with valid (non-expired) licenses only."""
    return services.dispatchable_drivers(db)


@router.post("", response_model=schemas.DriverOut, status_code=201)
def create_driver(body: schemas.DriverCreate, db: Session = Depends(get_db),
                  user: models.User = Depends(roster_admin)):
    if not (0 <= body.safety_score <= 100):
        raise HTTPException(400, detail="Safety score must be between 0 and 100")
    driver = models.Driver(**body.model_dump())
    db.add(driver)
    db.commit()
    db.refresh(driver)
    return driver


@router.put("/{driver_id}", response_model=schemas.DriverOut)
def update_driver(driver_id: int, body: schemas.DriverUpdate,
                  db: Session = Depends(get_db),
                  user: models.User = Depends(can_edit)):
    driver = db.query(models.Driver).get(driver_id)
    if driver is None:
        raise HTTPException(404, detail="Driver not found")
    data = body.model_dump(exclude_unset=True)
    # Safety officers: compliance fields only — any attempt to change roster
    # fields (name, contact) is rejected server-side, not just hidden in UI
    if user.role == UserRole.safety_officer:
        blocked = sorted(
            k for k in data
            if k not in SAFETY_OFFICER_FIELDS and data[k] != getattr(driver, k)
        )
        if blocked:
            raise HTTPException(
                403,
                detail=f"Safety officers can only edit compliance fields — not: {', '.join(blocked)}",
            )
    if "safety_score" in data and not (0 <= data["safety_score"] <= 100):
        raise HTTPException(400, detail="Safety score must be between 0 and 100")
    if driver.status == models.DriverStatus.on_trip and data.get("status") \
            and data["status"] != models.DriverStatus.on_trip:
        raise HTTPException(400, detail="Driver is On Trip — complete or cancel the trip first")
    for k, v in data.items():
        setattr(driver, k, v)
    db.commit()
    db.refresh(driver)
    return driver

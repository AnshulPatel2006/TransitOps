from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from .. import models, schemas, services
from ..models import UserRole
from ..security import get_current_user, require_roles

router = APIRouter(prefix="/api/maintenance", tags=["maintenance"])

manage = require_roles(UserRole.fleet_manager)


@router.get("", response_model=List[schemas.MaintenanceOut])
def list_logs(vehicle_id: Optional[int] = None, status: Optional[str] = None,
              db: Session = Depends(get_db),
              user: models.User = Depends(get_current_user)):
    q = db.query(models.MaintenanceLog).options(
        joinedload(models.MaintenanceLog.vehicle)
    )
    if vehicle_id:
        q = q.filter(models.MaintenanceLog.vehicle_id == vehicle_id)
    if status:
        q = q.filter(models.MaintenanceLog.status == status)
    return q.order_by(models.MaintenanceLog.id.desc()).all()


@router.post("", response_model=schemas.MaintenanceOut, status_code=201)
def open_log(body: schemas.MaintenanceCreate, db: Session = Depends(get_db),
             user: models.User = Depends(manage)):
    # Rule 9 inside: vehicle -> In Shop
    return services.open_maintenance(
        db, body.vehicle_id, body.description, body.type, body.cost
    )


@router.post("/{log_id}/close", response_model=schemas.MaintenanceOut)
def close_log(log_id: int, db: Session = Depends(get_db),
              user: models.User = Depends(manage)):
    log = db.query(models.MaintenanceLog).get(log_id)
    if log is None:
        raise HTTPException(404, detail="Maintenance log not found")
    # Rule 10 inside: vehicle -> Available unless Retired
    return services.close_maintenance(db, log)

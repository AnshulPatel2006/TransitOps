from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func

from ..database import get_db
from .. import models, schemas
from ..models import UserRole
from ..security import get_current_user, require_roles

router = APIRouter(prefix="/api/finance", tags=["finance"])

log_entry = require_roles(UserRole.fleet_manager, UserRole.financial_analyst)
# Financial data is not for operational roles — manager and analyst only
finance_read = require_roles(UserRole.fleet_manager, UserRole.financial_analyst)


@router.get("/fuel", response_model=List[schemas.FuelLogOut])
def list_fuel(vehicle_id: Optional[int] = None, db: Session = Depends(get_db),
              user: models.User = Depends(finance_read)):
    q = db.query(models.FuelLog).options(joinedload(models.FuelLog.vehicle))
    if vehicle_id:
        q = q.filter(models.FuelLog.vehicle_id == vehicle_id)
    return q.order_by(models.FuelLog.id.desc()).all()


@router.post("/fuel", response_model=schemas.FuelLogOut, status_code=201)
def add_fuel(body: schemas.FuelLogCreate, db: Session = Depends(get_db),
             user: models.User = Depends(log_entry)):
    if db.query(models.Vehicle).get(body.vehicle_id) is None:
        raise HTTPException(404, detail="Vehicle not found")
    if body.liters <= 0 or body.cost < 0:
        raise HTTPException(400, detail="Liters must be positive and cost non-negative")
    data = body.model_dump()
    if data.get("date") is None:
        data.pop("date")
    log = models.FuelLog(**data)
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


@router.get("/expenses", response_model=List[schemas.ExpenseOut])
def list_expenses(vehicle_id: Optional[int] = None, db: Session = Depends(get_db),
                  user: models.User = Depends(finance_read)):
    q = db.query(models.Expense).options(joinedload(models.Expense.vehicle))
    if vehicle_id:
        q = q.filter(models.Expense.vehicle_id == vehicle_id)
    return q.order_by(models.Expense.id.desc()).all()


@router.post("/expenses", response_model=schemas.ExpenseOut, status_code=201)
def add_expense(body: schemas.ExpenseCreate, db: Session = Depends(get_db),
                user: models.User = Depends(log_entry)):
    if db.query(models.Vehicle).get(body.vehicle_id) is None:
        raise HTTPException(404, detail="Vehicle not found")
    if body.amount < 0:
        raise HTTPException(400, detail="Amount cannot be negative")
    data = body.model_dump()
    if data.get("date") is None:
        data.pop("date")
    exp = models.Expense(**data)
    db.add(exp)
    db.commit()
    db.refresh(exp)
    return exp


@router.get("/vehicle-costs")
def vehicle_costs(db: Session = Depends(get_db),
                  user: models.User = Depends(finance_read)):
    """Total Operational Cost per vehicle = fuel cost + maintenance cost (+ other expenses)."""
    out = []
    for v in db.query(models.Vehicle).order_by(models.Vehicle.id).all():
        fuel = db.query(func.coalesce(func.sum(models.FuelLog.cost), 0.0)) \
            .filter(models.FuelLog.vehicle_id == v.id).scalar()
        maint = db.query(func.coalesce(func.sum(models.MaintenanceLog.cost), 0.0)) \
            .filter(models.MaintenanceLog.vehicle_id == v.id).scalar()
        other = db.query(func.coalesce(func.sum(models.Expense.amount), 0.0)) \
            .filter(models.Expense.vehicle_id == v.id).scalar()
        out.append({
            "vehicle_id": v.id,
            "registration_number": v.registration_number,
            "name_model": v.name_model,
            "fuel_cost": round(fuel, 2),
            "maintenance_cost": round(maint, 2),
            "other_expenses": round(other, 2),
            "total_operational_cost": round(fuel + maint + other, 2),
        })
    return out

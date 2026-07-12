from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models, ml
from ..models import UserRole
from ..security import get_current_user, require_roles

router = APIRouter(prefix="/api/ml", tags=["ml"])


@router.post("/predictive-maintenance")
def run_predictive(db: Session = Depends(get_db),
                   user: models.User = Depends(require_roles(UserRole.fleet_manager))):
    """Explicitly re-run Isolation Forest across the fleet (manager only)."""
    return ml.run_predictive_maintenance(db)


@router.get("/predictive-maintenance")
def get_flags(db: Session = Depends(get_db),
              user: models.User = Depends(get_current_user)):
    return ml.run_predictive_maintenance(db)

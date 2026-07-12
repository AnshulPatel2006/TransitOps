from datetime import datetime, date
from typing import Optional, List

from pydantic import BaseModel, EmailStr, ConfigDict

from .models import (
    UserRole, VehicleStatus, DriverStatus, TripStatus, MaintenanceStatus
)


# ---------- Auth ----------

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: UserRole


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    email: str
    role: UserRole
    driver_id: Optional[int] = None
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Vehicles ----------

class VehicleBase(BaseModel):
    registration_number: str
    name_model: str
    type: str
    region: str = "Central"
    max_load_capacity: float
    odometer: float = 0.0
    acquisition_cost: float = 0.0


class VehicleCreate(VehicleBase):
    pass


class VehicleUpdate(BaseModel):
    registration_number: Optional[str] = None
    name_model: Optional[str] = None
    type: Optional[str] = None
    region: Optional[str] = None
    max_load_capacity: Optional[float] = None
    odometer: Optional[float] = None
    acquisition_cost: Optional[float] = None
    status: Optional[VehicleStatus] = None


class VehicleOut(VehicleBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    status: VehicleStatus
    maintenance_flag: int


# ---------- Drivers ----------

class DriverBase(BaseModel):
    name: str
    license_number: str
    license_category: str
    license_expiry_date: date
    contact_number: str
    safety_score: float = 80.0


class DriverCreate(DriverBase):
    pass


class DriverUpdate(BaseModel):
    name: Optional[str] = None
    license_number: Optional[str] = None
    license_category: Optional[str] = None
    license_expiry_date: Optional[date] = None
    contact_number: Optional[str] = None
    safety_score: Optional[float] = None
    status: Optional[DriverStatus] = None


class DriverOut(DriverBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    status: DriverStatus


# ---------- Trips ----------

class TripCreate(BaseModel):
    source: str
    destination: str
    vehicle_id: int
    driver_id: int
    cargo_weight: float
    planned_distance: float
    revenue: float = 0.0


class TripComplete(BaseModel):
    final_odometer: float
    fuel_consumed: float


class TripOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    source: str
    destination: str
    vehicle_id: int
    driver_id: int
    cargo_weight: float
    planned_distance: float
    revenue: float
    status: TripStatus
    created_at: datetime
    dispatched_at: Optional[datetime]
    completed_at: Optional[datetime]
    final_odometer: Optional[float]
    fuel_consumed: Optional[float]
    risk_score: Optional[float]
    risk_label: Optional[str]
    risk_reasons: Optional[str]
    vehicle: Optional[VehicleOut] = None
    driver: Optional[DriverOut] = None


# ---------- Maintenance ----------

class MaintenanceCreate(BaseModel):
    vehicle_id: int
    description: str
    type: str
    cost: float = 0.0


class MaintenanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    vehicle_id: int
    description: str
    type: str
    status: MaintenanceStatus
    created_at: datetime
    closed_at: Optional[datetime]
    cost: float
    vehicle: Optional[VehicleOut] = None


# ---------- Fuel / Expenses ----------

class FuelLogCreate(BaseModel):
    vehicle_id: int
    liters: float
    cost: float
    date: Optional[date] = None


class FuelLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    vehicle_id: int
    liters: float
    cost: float
    date: date
    vehicle: Optional[VehicleOut] = None


class ExpenseCreate(BaseModel):
    vehicle_id: int
    type: str
    amount: float
    date: Optional[date] = None


class ExpenseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    vehicle_id: int
    type: str
    amount: float
    date: date
    vehicle: Optional[VehicleOut] = None

"""ML layer.

1. Predictive maintenance — Isolation Forest (unsupervised outlier detection).
   Why Isolation Forest: we have no labeled failure data, fleets are small and
   sparse, and IF isolates anomalies (vehicles whose usage pattern deviates
   from the fleet norm) without needing failure labels.

2. Dispatch risk — weighted scoring model producing a *predicted delay risk
   index* (explicitly NOT live traffic data). Inputs: time-of-day rush-hour
   band, planned distance, driver safety score, weather at source (OpenWeather
   free tier if key present, deterministic fallback otherwise), and this
   fleet's own route delay history from past trips.
"""
import os
from datetime import datetime, date, timedelta

import numpy as np
from sklearn.ensemble import IsolationForest
from sqlalchemy.orm import Session

from . import models
from .models import TripStatus, MaintenanceStatus

OPENWEATHER_KEY = os.environ.get("OPENWEATHER_API_KEY", "")


# ---------- 1. Predictive maintenance ----------

def _vehicle_features(db: Session, vehicle: models.Vehicle):
    today = datetime.utcnow()

    # days since last closed maintenance (or since vehicle creation)
    last = (
        db.query(models.MaintenanceLog)
        .filter(models.MaintenanceLog.vehicle_id == vehicle.id)
        .order_by(models.MaintenanceLog.created_at.desc())
        .first()
    )
    ref = last.created_at if last else (vehicle.created_at or today)
    days_since_maint = (today - ref).days

    trips = (
        db.query(models.Trip)
        .filter(models.Trip.vehicle_id == vehicle.id,
                models.Trip.status == TripStatus.completed)
        .all()
    )
    trip_count = len(trips)

    # fuel-consumption variance: variance of liters-per-100km across trips
    effs = [
        t.fuel_consumed / t.planned_distance * 100
        for t in trips
        if t.fuel_consumed and t.planned_distance and t.planned_distance > 0
    ]
    fuel_variance = float(np.var(effs)) if len(effs) >= 2 else 0.0

    # recent trip frequency (last 30 days)
    recent = sum(
        1 for t in trips
        if t.completed_at and t.completed_at > today - timedelta(days=30)
    )

    return [vehicle.odometer, days_since_maint, fuel_variance, recent, trip_count]


def run_predictive_maintenance(db: Session):
    """Score every non-retired vehicle; set maintenance_flag on outliers.

    Returns list of dicts for the API/dashboard.
    """
    vehicles = (
        db.query(models.Vehicle)
        .filter(models.Vehicle.status != models.VehicleStatus.retired)
        .all()
    )
    if len(vehicles) < 3:
        return []  # not enough fleet data to define "normal"

    X = np.array([_vehicle_features(db, v) for v in vehicles])
    # normalize columns so odometer doesn't dominate
    std = X.std(axis=0)
    std[std == 0] = 1.0
    Xn = (X - X.mean(axis=0)) / std

    model = IsolationForest(contamination=0.2, random_state=42)
    model.fit(Xn)
    scores = model.decision_function(Xn)  # lower = more anomalous
    flags = model.predict(Xn)  # -1 = anomaly

    results = []
    for v, s, f, feats in zip(vehicles, scores, flags, X):
        flagged = bool(f == -1)
        # don't flag vehicles already in the shop
        if v.status == models.VehicleStatus.in_shop:
            flagged = False
        v.maintenance_flag = 1 if flagged else 0
        results.append({
            "vehicle_id": v.id,
            "registration_number": v.registration_number,
            "name_model": v.name_model,
            "anomaly_score": round(float(-s), 3),  # higher = more anomalous
            "flagged": flagged,
            "features": {
                "odometer_km": feats[0],
                "days_since_last_maintenance": int(feats[1]),
                "fuel_consumption_variance": round(feats[2], 2),
                "trips_last_30_days": int(feats[3]),
                "completed_trips_total": int(feats[4]),
            },
        })
    db.commit()
    results.sort(key=lambda r: r["anomaly_score"], reverse=True)
    return results


# ---------- 2. Dispatch risk score ----------

def _weather_factor(city: str):
    """Return (score 0-1, description). Uses OpenWeather if key set,
    otherwise a deterministic per-city fallback so the demo is stable offline."""
    if OPENWEATHER_KEY:
        try:
            import httpx
            r = httpx.get(
                "https://api.openweathermap.org/data/2.5/weather",
                params={"q": city, "appid": OPENWEATHER_KEY},
                timeout=4,
            )
            main = r.json()["weather"][0]["main"]
            bad = {"Thunderstorm": 1.0, "Snow": 0.9, "Rain": 0.7,
                   "Drizzle": 0.5, "Fog": 0.5, "Mist": 0.4, "Haze": 0.3}
            return bad.get(main, 0.1), main
        except Exception:
            pass
    # deterministic fallback: hash city name into a stable pseudo-forecast
    fallback = ["Clear", "Clouds", "Rain", "Thunderstorm"]
    idx = sum(ord(c) for c in city.lower()) % len(fallback)
    scores = {"Clear": 0.1, "Clouds": 0.2, "Rain": 0.7, "Thunderstorm": 1.0}
    cond = fallback[idx]
    return scores[cond], cond


def _route_history_factor(db: Session, source: str, destination: str):
    """Delay proxy from our own trip history: how often past trips on this
    route consumed noticeably more fuel/km than planned (proxy for congestion/
    detours in seeded data)."""
    past = (
        db.query(models.Trip)
        .filter(
            models.Trip.source == source,
            models.Trip.destination == destination,
            models.Trip.status == TripStatus.completed,
        )
        .all()
    )
    if not past:
        return 0.3, "no route history"
    overruns = sum(
        1 for t in past
        if t.final_odometer and t.fuel_consumed and t.planned_distance
        and (t.fuel_consumed / t.planned_distance) > 0.12  # >12 L/100km proxy
    )
    ratio = overruns / len(past)
    return ratio, f"{overruns}/{len(past)} past trips on this route showed delay patterns"


def score_trip_risk(db: Session, trip: models.Trip, when: datetime = None):
    """Weighted delay-risk index in [0,1] with a Low/Medium/High label."""
    when = when or datetime.now()
    hour = when.hour

    # rush-hour bands
    if 8 <= hour < 11 or 17 <= hour < 20:
        time_score, time_reason = 1.0, f"rush hour ({hour}:00)"
    elif 6 <= hour < 8 or 15 <= hour < 17 or 20 <= hour < 22:
        time_score, time_reason = 0.5, f"shoulder traffic hours ({hour}:00)"
    else:
        time_score, time_reason = 0.1, f"off-peak ({hour}:00)"

    dist_score = min(trip.planned_distance / 500.0, 1.0)  # 500km+ = max
    driver = trip.driver or db.query(models.Driver).get(trip.driver_id)
    safety_score = 1.0 - (driver.safety_score / 100.0)
    weather_score, weather_cond = _weather_factor(trip.source)
    history_score, history_reason = _route_history_factor(
        db, trip.source, trip.destination
    )

    weights = {"time": 0.25, "distance": 0.15, "driver": 0.20,
               "weather": 0.25, "history": 0.15}
    risk = (
        weights["time"] * time_score
        + weights["distance"] * dist_score
        + weights["driver"] * safety_score
        + weights["weather"] * weather_score
        + weights["history"] * history_score
    )
    risk = round(float(risk), 3)
    label = "High" if risk >= 0.55 else "Medium" if risk >= 0.35 else "Low"

    reasons = [time_reason,
               f"distance {trip.planned_distance:g}km",
               f"driver safety score {driver.safety_score:g}/100",
               f"weather at {trip.source}: {weather_cond}",
               history_reason]
    trip.risk_score = risk
    trip.risk_label = label
    trip.risk_reasons = "; ".join(reasons)
    db.commit()
    db.refresh(trip)
    return trip

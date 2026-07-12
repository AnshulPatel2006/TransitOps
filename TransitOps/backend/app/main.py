from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import Base, engine
from .routers import auth, vehicles, drivers, trips, maintenance, finance, dashboard, reports, mlrouter

Base.metadata.create_all(bind=engine)

app = FastAPI(title="TransitOps API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (auth, vehicles, drivers, trips, maintenance, finance,
          dashboard, reports, mlrouter):
    app.include_router(r.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}

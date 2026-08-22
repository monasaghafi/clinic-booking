from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.routers import (
    auth_router,
    doctors_router,
    appointments_router,
    admin_router,
    medical_records_router,
    notifications_router,
    payments_router,
    video_router,
)

# Creates tables automatically on startup. Fine for local development;
# for production you'd use Alembic migrations instead.
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Clinic Booking API",
    description="Backend for the online clinic appointment booking system",
    version="0.1.0",
)

# Allow the local Angular dev server to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200", "http://localhost:4300", "http://127.0.0.1:4300"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(doctors_router.router)
app.include_router(appointments_router.router)
app.include_router(admin_router.router)
app.include_router(medical_records_router.router)
app.include_router(notifications_router.router)
app.include_router(payments_router.router)
app.include_router(video_router.router)


@app.get("/")
def health_check():
    return {"status": "Clinic Booking API is running"}

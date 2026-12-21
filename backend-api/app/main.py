import asyncio
import os
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import reminders
from app.migrations import run_migrations
from app.routers import (
    auth_router,
    doctors_router,
    appointments_router,
    admin_router,
    medical_records_router,
    notifications_router,
    payments_router,
    video_router,
    settings_router,
    seo_router,
)

RUN_MIGRATIONS_ON_STARTUP = os.getenv("RUN_MIGRATIONS_ON_STARTUP", "true").lower() in (
    "1",
    "true",
    "yes",
)

# Comma-separated list of frontend origins allowed to call the API.
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:4200,http://127.0.0.1:4200,http://localhost:4300,http://127.0.0.1:4300",
    ).split(",")
    if origin.strip()
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Brings the database schema up to date with Alembic (see alembic/).
    # Disable with RUN_MIGRATIONS_ON_STARTUP=false if you run
    # `alembic upgrade head` yourself as a deploy step.
    if RUN_MIGRATIONS_ON_STARTUP:
        run_migrations()

    reminder_task = None
    if reminders.REMINDERS_ENABLED:
        reminder_task = asyncio.create_task(reminders.reminder_loop())
    try:
        yield
    finally:
        if reminder_task:
            reminder_task.cancel()
            with suppress(asyncio.CancelledError):
                await reminder_task


app = FastAPI(
    title="Clinic Booking API",
    description="Backend for the online clinic appointment booking system",
    version="0.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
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
app.include_router(seo_router.router)
app.include_router(video_router.router)
app.include_router(settings_router.router)


@app.get("/")
def health_check():
    return {"status": "Clinic Booking API is running"}

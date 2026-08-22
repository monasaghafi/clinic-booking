# Online Clinic Appointment Booking System

A full-stack portfolio project combining **Angular**, **FastAPI**, and **PostgreSQL**. Built as a demonstration of production-style backend architecture, role-based access control, and clean full-stack integration.

## Architecture

```
Angular (Frontend)
       │  REST / JSON
       ▼
FastAPI Backend (Python)
       │  SQLAlchemy ORM
       ▼
PostgreSQL (Docker)
```

Three user roles are supported end-to-end: **patient**, **doctor**, and **admin**, each with its own permissions enforced server-side.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Angular 18+ (standalone components), TypeScript, RxJS |
| Backend | FastAPI, SQLAlchemy ORM, Pydantic |
| Database | PostgreSQL (via Docker) |
| Auth | JWT (python-jose), bcrypt password hashing |

## Project Structure

```
clinic-booking/
├── docker-compose.yml            ← PostgreSQL container
├── clinic-booking-design-preview.html  ← standalone clickable UI demo (open directly, no build step)
├── backend-api/
│   ├── requirements.txt
│   ├── .env.example
│   └── app/
│       ├── main.py                    ← FastAPI entrypoint
│       ├── database.py                ← DB session/connection setup
│       ├── models.py                  ← SQLAlchemy models
│       ├── schemas.py                 ← Pydantic request/response schemas
│       ├── auth.py                    ← JWT auth + role-based access control
│       ├── notifications.py           ← notification provider interface + mock (Phase 3)
│       ├── payments.py                 ← payment gateway interface + mock (Phase 4)
│       └── routers/
│           ├── auth_router.py             ← register, login, /me, profile update
│           ├── doctors_router.py          ← doctor listing + availability
│           ├── appointments_router.py     ← booking + status updates
│           ├── admin_router.py            ← specialty/doctor management
│           ├── medical_records_router.py  ← patient medical history (Phase 2)
│           ├── notifications_router.py    ← notification history (Phase 3)
│           ├── payments_router.py         ← payment initiate/confirm (Phase 4)
│           └── video_router.py            ← video sessions + WebRTC signaling (Phase 5)
├── frontend/                       ← the real Angular 18 app (standalone components, lazy routes)
│   └── src/app/
│       ├── auth/login/                     ← login screen
│       ├── guards/                         ← authGuard, roleGuard
│       ├── core/session-restore.ts         ← APP_INITIALIZER that restores the session on refresh
│       ├── patient/                        ← doctors list, booking → payment → ticket, appointments, records, profile
│       ├── doctor/                         ← today's schedule, patient record modal, profile
│       └── shared/                         ← rail-nav, topbar, notification bell, toast, modal, video-call, icon, etc.
└── frontend-integration/          ← original reference copy of services/models/styles (source of truth for frontend/)
    └── src/
        ├── styles.scss                     ← global stylesheet entry point
        ├── styles/
        │   ├── _variables.scss             ← design tokens (colors, type, spacing)
        │   ├── _mixins.scss                ← button/card/form mixins
        │   └── _typography.scss
        ├── environments/environment.ts
        └── app/
            ├── models/models.ts
            ├── services/
            │   ├── auth.service.ts
            │   ├── doctors.service.ts
            │   ├── appointments.service.ts
            │   ├── medical-records.service.ts
            │   ├── notifications.service.ts
            │   ├── payments.service.ts
            │   └── video.service.ts
            ├── interceptors/auth.interceptor.ts
            └── app.config.example.ts
```

## Features

### Phase 1 — Core Booking (done)
- JWT authentication with three roles: patient, doctor, admin
- Admin-managed specialties and doctor accounts (patients cannot self-assign the doctor/admin role — this is an intentional security boundary)
- Weekly recurring doctor schedules
- **Dynamic availability calculation**: free slots are computed on the fly from working hours minus existing bookings — no separate "slots" table to keep in sync
- Double-booking prevention at the database query level

### Phase 2 — Medical Records (done)
- Doctors can create and update medical records (diagnosis, notes, prescription) for their patients, optionally linked to a specific appointment
- **Visibility control**: a record can be marked `visible_to_patient` or `staff_only`. Patients only ever see records marked visible to them — filtering happens server-side, not just hidden in the UI
- Doctors/admins can view a patient's full history (including staff-only notes)
- Ownership checks prevent a doctor from editing another doctor's record, and prevent patients from writing records at all

### Phase 3 — Appointment Notifications (done)
- Booking an appointment fires a background notification (SMS by default) via a pluggable `NotificationProvider` interface
- Ships with a `MockProvider` that logs to console + a `notification_logs` table — the entire flow works with zero external accounts
- Swapping in a real provider (Twilio for SMS, SendGrid for email) means implementing one small class; the rest of the app is untouched (see `app/notifications.py` for the exact extension point)
- `GET /notifications/me` lets a patient see their own reminder/confirmation history
- Uses FastAPI `BackgroundTasks` so the HTTP response doesn't wait on the provider call; each background task opens its own DB session (a common gotcha — reusing the request's session after the response is sent raises a `DetachedInstanceError`)

### Phase 4 — Online Payment (done)
- `POST /payments/initiate` creates a pending payment and returns a transaction ID from a `PaymentGateway` interface
- Ships with a `MockGateway` that always succeeds — the full booking → pay → confirmed flow works with no merchant account
- `POST /payments/{id}/confirm` verifies the payment and **automatically confirms the appointment** — this is what moves an appointment from `pending` to `confirmed`
- Ownership check: a patient can't pay for (or confirm payment on) someone else's appointment
- Swapping in a real gateway (e.g. ZarinPal, a common Iranian provider, or Stripe) means implementing the same two methods (`initiate_payment` / `verify_payment`) — see `app/payments.py` for the exact extension point and what a real integration needs

### Phase 5 — Video Consultation (done)
- `POST /video-sessions/{appointment_id}/start` creates (or rejoins) a video "room" — either the patient or doctor on that appointment can start it, and whoever joins second gets the same `room_code`
- **Real WebRTC signaling**, not just a stub: a WebSocket endpoint at `/ws/video/{room_code}` relays SDP offers/answers and ICE candidates between exactly the two participants in that room. No media (audio/video) ever passes through this server — it only helps the two browsers' `RTCPeerConnection`s find each other, which is what "signaling" means in WebRTC
- Tested with two simulated WebSocket clients exchanging a message through the relay
- The frontend's `VideoService` wraps the WebSocket connection; wiring up `RTCPeerConnection`, `getUserMedia`, and the actual `<video>` elements is a component-level concern (documented with example code in the service's docstring), since a Python backend has no camera to test against

### User Profile (done)
- Extended the `User` model with date of birth, gender, address, and national ID
- `PATCH /auth/me` lets any logged-in role (patient or doctor) update their own profile fields — all fields optional, so the client only sends what changed
- A doctor's *clinical* profile (bio, visit price/duration) is edited separately via the existing doctor endpoints, since those are doctor-specific and not part of the base user record

### Design System (SCSS)
A complete, reusable SCSS token system lives in `frontend-integration/src/styles/`:
- `_variables.scss` — colors, typography, spacing scale, radius/shadow tokens
- `_mixins.scss` — button variants, card, pill, form input, avatar-circle mixins
- `_typography.scss` — heading/mono/muted utility classes
- `styles.scss` — global entry point (Google Fonts import, resets, focus-visible, reduced-motion)

This is the same visual language used in the HTML design preview (`clinic-booking-design-preview.html`), so building real Angular components against these tokens will match it exactly.

### Interactive Design Preview
`clinic-booking-design-preview.html` is a **standalone, clickable demo** (no server, no build step — just open it in a browser) covering the full experience with mock data: patient login → doctor browsing → booking → payment (online or pay-at-clinic) → ticket confirmation → appointments list → video call screen → profile editing, plus a parallel doctor login → today's schedule → patient record modal → profile. Use it to sign off on the visual direction before wiring real components to the backend.

## Getting Started

### 1. Start the database
```bash
cd clinic-booking
docker compose up -d
```

### 2. Start the backend
```bash
cd backend-api
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```
API docs available at `http://localhost:8000/docs`.

### 3. Start the frontend
The real Angular app lives in `frontend/` (already scaffolded from `frontend-integration/`,
which remains as the original reference copy of the services/models/styles). CORS on the
backend allows `http://localhost:4200` and `http://localhost:4300`.
```bash
cd frontend
npm install
ng serve
```
Open `http://localhost:4200` (or whichever port `ng serve` picks).

### Seeding data for local development
The public `/auth/register` endpoint only creates patients. To get a doctor/admin/specialty set
up for testing, create an admin user directly in the database, log in as them, then use
`POST /admin/specialties`, `POST /admin/doctors`, and `POST /admin/doctors/{id}/schedules`
(see the Manual Testing Walkthrough below).

## API Overview

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register a new patient account |
| POST | `/auth/login` | Public | Login, returns JWT |
| GET | `/auth/me` | Authenticated | Current user info |
| GET | `/doctors` | Public | List doctors (optional `specialty_id` filter) |
| GET | `/doctors/{id}/availability` | Public | Free slots for a doctor on a given date |
| PATCH | `/doctors/me` | Doctor | Edit own clinical profile (bio, visit duration/price) |
| POST | `/appointments` | Patient | Book an appointment |
| GET | `/appointments/me` | Patient | My appointments |
| GET | `/appointments/doctor-view` | Doctor | Appointments for the logged-in doctor |
| PATCH | `/appointments/{id}/status` | Doctor/Admin | Update appointment status |
| PATCH | `/auth/me` | Authenticated | Update own profile (name, phone, DOB, gender, address, national ID) |
| POST | `/admin/specialties` | Admin | Create a specialty |
| POST | `/admin/doctors` | Admin | Create a doctor account |
| POST | `/admin/doctors/{id}/schedules` | Admin | Set a doctor's weekly hours |
| POST | `/medical-records` | Doctor | Create a medical record for a patient |
| PATCH | `/medical-records/{id}` | Doctor | Update a medical record (own records only) |
| GET | `/medical-records/me` | Patient | My visible medical records |
| GET | `/medical-records/patient/{id}` | Doctor/Admin | Full medical history for a patient |
| GET | `/notifications/me` | Authenticated | My notification/reminder history |
| POST | `/payments/initiate` | Patient | Create a pending payment for an appointment |
| POST | `/payments/{id}/confirm` | Patient | Confirm payment (auto-confirms the appointment) |
| GET | `/payments/me` | Patient | My payment history |
| POST | `/video-sessions/{appointment_id}/start` | Patient/Doctor | Start or join the video room for an appointment |
| GET | `/video-sessions/{appointment_id}` | Patient/Doctor | Get the current video session info |
| POST | `/video-sessions/{appointment_id}/end` | Patient/Doctor | End the video session |
| WS | `/ws/video/{room_code}` | — | WebRTC signaling relay (SDP/ICE exchange) |

## Manual Testing Walkthrough

1. `POST /auth/register` → create a patient account
2. Create an admin user directly in the database (the public register endpoint intentionally only creates patients — this is a security decision, not an oversight)
3. Log in as admin, `POST /admin/specialties`, then `POST /admin/doctors`
4. `POST /admin/doctors/{doctor_id}/schedules` → set working hours
5. `GET /doctors/{doctor_id}/availability?target_date=2026-08-24` → see free slots
6. Log in as the patient, `POST /appointments` → book a slot
7. Log in as the doctor, `POST /medical-records` → add a diagnosis/notes for that patient
8. Log in as the patient again, `GET /medical-records/me` → confirm the record is visible

Every endpoint above has been run end-to-end during development, including the access-control edge cases (a patient cannot create a medical record, a patient never sees `staff_only` notes, a doctor cannot edit another doctor's record, a patient cannot pay for someone else's appointment, WebRTC signaling correctly relays between exactly two peers in the same room).

## Notes on Design Decisions

- **Dynamic slot calculation** instead of pre-generated slot rows: fewer moving parts to keep in sync, and schedule changes take effect immediately.
- **Role enforcement at the dependency level** (`require_role(...)` in FastAPI) rather than scattered `if` checks inside each endpoint — keeps authorization logic consistent and easy to audit.
- **Visibility flag on medical records** rather than a separate "internal notes" table — simpler schema, same guarantee, enforced server-side so it can't be bypassed from the client.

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
├── docker-compose.yml            ← PostgreSQL + API + frontend (or just the database)
├── .github/workflows/tests.yml   ← runs backend and frontend tests on every push / PR
├── clinic-booking-design-preview.html  ← standalone clickable UI demo (open directly, no build step)
├── backend-api/
│   ├── Dockerfile
│   ├── requirements.txt / requirements-dev.txt
│   ├── .env.example                   ← every setting, with defaults
│   ├── alembic.ini, alembic/          ← database migrations
│   ├── tests/                         ← pytest suite
│   └── app/
│       ├── main.py                    ← FastAPI entrypoint (runs migrations + reminder loop on startup)
│       ├── database.py                ← DB session/connection setup (PostgreSQL or SQLite)
│       ├── models.py                  ← SQLAlchemy models
│       ├── schemas.py                 ← Pydantic request/response schemas
│       ├── auth.py                    ← JWT auth + role-based access control
│       ├── availability.py            ← free-slot calculation (shared by availability + booking)
│       ├── migrations.py              ← applies Alembic migrations from inside the app
│       ├── seed.py                    ← `python -m app.seed [--demo]`: first admin + demo data
│       ├── reminders.py               ← periodic "your appointment is coming up" reminders
│       ├── notifications.py           ← notification provider interface + mock
│       ├── payments.py                ← payment gateways: mock and ZarinPal
│       └── routers/                   ← auth, doctors, appointments, admin, medical records,
│                                         notifications, payments, video (+ WebRTC signaling)
└── frontend/                       ← Angular 18 app (standalone components, lazy routes, Persian RTL UI)
    ├── Dockerfile, server.ts          ← Node server: renders public pages (SSR), serves the app
    ├── karma.conf.js
    └── src/app/
        ├── home/, auth/                    ← landing page, login, register
        ├── guards/, core/, interceptors/   ← auth/role guards, session restore, JWT interceptor
        ├── patient/                        ← doctors, booking → payment → (gateway) → ticket, appointments, records, profile
        ├── doctor/                         ← today, appointment history, weekly schedule, patient records, profile
        ├── admin/                          ← dashboard, specialties, doctors + schedules, all appointments, profile
        └── shared/                         ← rail-nav, topbar, notifications, toast, modal, video-call, etc.
```

## Features

### Phase 1 — Core Booking (done)
- JWT authentication with three roles: patient, doctor, admin
- Admin-managed specialties and doctor accounts (patients cannot self-assign the doctor/admin role — this is an intentional security boundary)
- Weekly recurring doctor schedules
- **Dynamic availability calculation**: free slots are computed on the fly from working hours minus existing bookings — no separate "slots" table to keep in sync
- Booking only accepts slots the availability endpoint would offer: inside working hours, aligned to the visit length, in the future, not overlapping another appointment, and only with active doctors (this is also what prevents double-booking)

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

### Appointment Reminders (done)
- A background loop in the API (every `REMINDER_CHECK_INTERVAL_MINUTES`) sends a reminder to each pending/confirmed appointment starting within `REMINDER_HOURS_BEFORE` hours
- Each appointment is reminded exactly once (`reminder_sent_at`); a failing provider is logged as `failed` instead of crashing the loop
- Can also run from cron: `python -m app.reminders`

### ZarinPal Payments (done, sandbox by default)
- `PAYMENT_GATEWAY=zarinpal` switches from the mock gateway to ZarinPal's v4 API; amounts are sent in Toman (`IRT`)
- The patient is redirected to ZarinPal's payment page, comes back to `/patient/payment/callback`, and the backend verifies the payment (codes 100/101) before confirming the appointment
- With `ZARINPAL_SANDBOX=true` (default) any 36-character merchant id works and no real money moves. Going live: set your real merchant id, `ZARINPAL_SANDBOX=false`, and a public `PAYMENT_CALLBACK_URL`

### Clinic or single-doctor practice (done, chosen by the admin)
- **Admin → تنظیمات سایت** picks the site type:
  - `multi_doctor` (default): a clinic with several doctors; patients pick a doctor, then a time
  - `single_doctor`: one doctor's own practice; the home page becomes that doctor's page (bio, about, services with prices, address/phone) and patients go straight to booking with them
- The same page sets the name, tagline, about text, address and phone shown on the site
- **Services**: each doctor can offer several bookable services, each with its own duration and price (empty = the doctor's regular visit duration/price). Managed by the admin (**خدمات**) or the doctor (**خدمات من**)
- When a doctor has services, the patient chooses one first; free slots are sized to that service's duration, and its price is fixed on the appointment at booking time (later price changes don't affect it)
- A service that was already booked is deactivated instead of deleted, so appointment history keeps its name

### Logo, illustrations and doctor photos
- All images live in `frontend/public/images/` and are served from `/images/...`:
  - `logo-mark.svg` – the logo on white (login, register) and `logo-mark-light.svg` – the logo on lapis (navigation, sidebar, footer); `frontend/public/favicon.svg` is the browser tab icon. Replace all three to use your own logo
  - `doctors/doctor-*.svg` – illustrated sample portraits used by the demo data
  - `illustrations/clinic-room.svg` – the picture in the single-doctor "about" section
- Service cards get a matching line icon automatically from words in the service name (heart, echo, ECG, laser, injection, hair, eye, ...)
- **Real photos**: the admin uploads a doctor's photo from **پزشکان → ویرایش**, and a doctor from their own profile. The browser crops it to a square and shrinks it to 400×400 JPEG (about 30–60 KB) before saving it on the user's `avatar_url`. A link (`https://...`) also works. SVG uploads and non-image links are rejected by the API

### Search engines (SEO) (done)
- **Server rendering**: public pages (home, doctor pages, specialty pages) are rendered by a small Node server (`frontend/server.ts`, Angular SSR) so search engines and link previews get the whole page, not an empty shell; the browser then takes over (hydration). Signed-in areas (`/patient`, `/doctor`, `/admin`, `/call`) and login/register are still drawn in the browser and are sent with `X-Robots-Tag: noindex`
- **Readable addresses**: `/doctors/3-دکتر-سارا-احمدی` and `/specialties/1-قلب-و-عروق`. Only the leading number is used to find the doctor, so renaming a doctor never breaks an old link (and `/doctors/3` still works); the canonical link always points at the current name
- **Specialty pages**: `/specialties` lists every specialty with an active doctor, and each specialty page lists its doctors under a title such as «نوبت قلب و عروق در تهران». The city comes from the new **شهر** field in the admin's site settings
- **Title, description, Open Graph and Twitter tags** for every public page, plus a canonical link; every other page is marked `noindex, nofollow`
- **Schema.org (JSON-LD)**: `MedicalClinic` (address, phone, doctors) and `FAQPage` on the home page, `Physician` (specialty, price, services as offers, address) with a `BreadcrumbList` on doctor pages, `ItemList` + `BreadcrumbList` on specialty pages. There is no patient review data yet, so no `Review`/`AggregateRating`
- **`/sitemap.xml` and `/robots.txt`** are built by the API from the database (`GET /seo/sitemap.xml`, `GET /seo/robots.txt`) and served on the site's own address by the Node server. Set `SITE_URL` (API and frontend) to the public address of the site

### Tests (done)
- Backend: pytest suite covering every router, including the access-control edge cases, booking rules, payments (mock and a faked ZarinPal), reminders, migrations and the seed script. Also passes against PostgreSQL (`TEST_DATABASE_URL=postgresql://...` pointing at a disposable database)
- Frontend: Jasmine/Karma unit tests for the auth service, interceptor, guards, payment flow, the gateway callback page, and the SEO pieces (addresses, meta tags, structured data, specialty pages)

### Design System (SCSS)
A complete, reusable SCSS token system lives in `frontend/src/styles/`:
- `_variables.scss` — colors, typography, spacing scale, radius/shadow tokens
- `_mixins.scss` — button variants, card, pill, form input, avatar-circle mixins
- `_typography.scss` — heading/mono/muted utility classes
- `styles.scss` — global entry point (Google Fonts import, resets, focus-visible, reduced-motion)

This is the same visual language used in the HTML design preview (`clinic-booking-design-preview.html`), so building real Angular components against these tokens will match it exactly.

### Interactive Design Preview
`clinic-booking-design-preview.html` is a **standalone, clickable demo** (no server, no build step — just open it in a browser) covering the full experience with mock data: patient login → doctor browsing → booking → payment (online or pay-at-clinic) → ticket confirmation → appointments list → video call screen → profile editing, plus a parallel doctor login → today's schedule → patient record modal → profile. Use it to sign off on the visual direction before wiring real components to the backend.

## Getting Started

There are three ways to run it. Pick one.

### Option A: everything in Docker (one command)

Needs [Docker Desktop](https://www.docker.com/products/docker-desktop/) (on Windows, enable WSL 2 during install).

```bash
cd clinic-booking
docker compose up -d --build
```

- Frontend: http://localhost:4200
- API docs: http://localhost:8000/docs

On first start the API applies the database migrations, creates the admin account and loads demo
data (4 specialties, 4 doctors with weekly hours, 1 patient). Logins:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@clinic.example` | `admin12345` |
| Doctor | `dr.ahmadi@clinic.example` (also `dr.karimi`, `dr.rahimi`, `dr.hosseini`) | `demo12345` |
| Patient | `patient@clinic.example` | `demo12345` |

Change them with environment variables before the first start, e.g.
`ADMIN_EMAIL=me@myclinic.ir ADMIN_PASSWORD='...' SEED_DEMO=false docker compose up -d --build`.

`docker compose down` stops everything; add `-v` to also delete the database.

> **Building in Iran:** Docker Hub, PyPI and npm may be blocked or slow. Add a registry mirror in
> Docker Desktop → Settings → Docker Engine, e.g. `"registry-mirrors": ["https://docker.arvancloud.ir"]`,
> and if needed pass package mirrors to the build:
> `docker compose build --build-arg PIP_INDEX_URL=<pypi mirror> --build-arg NPM_REGISTRY=<npm mirror>`.

### Option B: no Docker at all (SQLite)

Needs Python 3.10+ and Node.js 20+. No database server: the data lives in `backend-api/clinic.db`.

```bash
# terminal 1: API
cd backend-api
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # Windows: copy .env.example .env
# in .env, use the SQLite line:  DATABASE_URL=sqlite:///./clinic.db
python -m app.seed --demo         # migrations + admin + demo data (same logins as above)
uvicorn app.main:app --reload

# terminal 2: frontend
cd frontend
npm install
npm start                         # http://localhost:4200
```

`npm start` draws every page in the browser. To try the server-rendered pages as in production:
`npx ng build && API_INTERNAL_URL=http://localhost:8000 SITE_URL=http://localhost:4000 npm run serve:ssr` (http://localhost:4000).

### Option C: PostgreSQL, without Docker for the app

Install PostgreSQL yourself (or run only the database container: `docker compose up -d postgres`),
create a database, put its URL in `backend-api/.env` as `DATABASE_URL`, then follow Option B from
`python -m app.seed --demo` onwards.

### Demo build (no server at all)

`npm run build:demo` (in `frontend/`) builds the app into `frontend/dist/demo/browser` with the API
faked in the browser (`src/app/demo/mock-backend.interceptor.ts`, sample doctors, appointments and
records) and hash-based routes. Open it from any static host; the login page has one-click demo
accounts for patient, doctor and admin. Data lives in memory and resets on reload.

### Accounts

The public `/auth/register` endpoint only creates patients (an intentional security boundary).
The first admin comes from `python -m app.seed` (`--email` / `--password`, or `ADMIN_EMAIL` /
`ADMIN_PASSWORD`). After that, the admin panel creates specialties, doctors and schedules.

### Database migrations

Schema changes are Alembic migrations in `backend-api/alembic/versions/`, applied automatically on
API startup (set `RUN_MIGRATIONS_ON_STARTUP=false` to run `alembic upgrade head` yourself). A
database created by an older version of this project (before migrations) is detected and upgraded
in place. After changing `app/models.py`:

```bash
cd backend-api
alembic revision --autogenerate -m "describe the change"
```

### Running the tests

```bash
# backend (uses a throwaway SQLite database)
cd backend-api
pip install -r requirements-dev.txt
pytest

# frontend
cd frontend
npm test            # opens Chrome and re-runs on changes
npm run test:ci     # once, headless
```

Both suites also run on GitHub Actions for every push and pull request.

### Settings

Every setting is listed with its default in `backend-api/.env.example`. The main ones:

| Variable | Default | What it does |
|---|---|---|
| `DATABASE_URL` | local PostgreSQL | PostgreSQL or `sqlite:///./clinic.db` |
| `SECRET_KEY` | dev value | JWT signing key: **change it in production** |
| `CORS_ORIGINS` | localhost:4200/4300 | comma-separated frontend origins |
| `REMINDERS_ENABLED` | `true` | send reminders before appointments |
| `REMINDER_HOURS_BEFORE` | `24` | how long before the appointment |
| `PAYMENT_GATEWAY` | `mock` | `mock` or `zarinpal` |
| `ZARINPAL_MERCHANT_ID` / `ZARINPAL_SANDBOX` | — / `true` | ZarinPal credentials and sandbox switch |
| `PAYMENT_CALLBACK_URL` | `http://localhost:4200/patient/payment/callback` | where the gateway sends the patient back |
| `TZ` | server's zone (`Asia/Tehran` in Docker) | clinic time zone, used for "now" |
| `SITE_URL` | `http://localhost:4200` | public address of the site, used in the sitemap, robots.txt and canonical links (set it on the frontend server too) |
| `API_INTERNAL_URL` (frontend server) | `http://backend:8000` in Docker | where the page-rendering server reaches the API |

## API Overview

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register a new patient account |
| POST | `/auth/login` | Public | Login, returns JWT |
| GET | `/auth/me` | Authenticated | Current user info |
| GET | `/doctors` | Public | List doctors (optional `specialty_id` filter) |
| GET | `/doctors/{id}/availability` | Public | Free slots for a doctor on a given date (optional `service_id` sizes them for a service) |
| GET | `/doctors/{id}/services` | Public | Active services a patient can book with this doctor |
| GET/POST/PATCH/DELETE | `/doctors/me/services` | Doctor | Manage own services |
| GET | `/settings` | Public | Site settings: mode (`multi_doctor`/`single_doctor`), name, contact info, the practice's doctor |
| PUT | `/admin/settings` | Admin | Change the site settings |
| GET/POST/PATCH/DELETE | `/admin/services` | Admin | Manage any doctor's services |
| PATCH | `/doctors/me` | Doctor | Edit own clinical profile (bio, visit duration/price) |
| GET/POST/PATCH/DELETE | `/doctors/me/schedules` | Doctor | Manage own weekly hours |
| POST | `/appointments` | Patient | Book an appointment (optional `service_id`) |
| GET | `/appointments/me` | Patient | My appointments |
| GET | `/appointments/doctor-view` | Doctor | Appointments for the logged-in doctor |
| POST | `/appointments/{id}/cancel` | Patient/Doctor/Admin | Cancel an appointment (own only, admin any) |
| PATCH | `/appointments/{id}/status` | Doctor/Admin | Update appointment status |
| PATCH | `/auth/me` | Authenticated | Update own profile (name, phone, DOB, gender, address, national ID) |
| POST | `/admin/specialties` | Admin | Create a specialty |
| POST | `/admin/doctors` | Admin | Create a doctor account |
| POST | `/admin/doctors/{id}/schedules` | Admin | Set a doctor's weekly hours (also GET/PATCH/DELETE) |
| PATCH | `/admin/doctors/{id}` | Admin | Edit a doctor, (de)activate the account |
| GET | `/admin/appointments`, `/admin/stats` | Admin | All appointments, dashboard numbers |
| POST | `/medical-records` | Doctor | Create a medical record for a patient |
| PATCH | `/medical-records/{id}` | Doctor | Update a medical record (own records only) |
| GET | `/medical-records/me` | Patient | My visible medical records |
| GET | `/medical-records/patient/{id}` | Doctor/Admin | Full medical history for a patient |
| GET | `/notifications/me` | Authenticated | My notification/reminder history |
| POST | `/payments/initiate` | Patient | Create a pending payment for an appointment |
| POST | `/payments/{id}/confirm` | Patient | Confirm a mock payment (auto-confirms the appointment) |
| POST | `/payments/verify` | Patient | Verify a gateway payment from its callback (`authority`, `status`) |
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

Every endpoint above is covered by the automated tests, including the access-control edge cases (a patient cannot create a medical record, a patient never sees `staff_only` notes, a doctor cannot edit another doctor's record, a patient cannot pay for someone else's appointment, WebRTC signaling correctly relays between exactly two peers in the same room).

## Notes on Design Decisions

- **Dynamic slot calculation** instead of pre-generated slot rows: fewer moving parts to keep in sync, and schedule changes take effect immediately.
- **Role enforcement at the dependency level** (`require_role(...)` in FastAPI) rather than scattered `if` checks inside each endpoint — keeps authorization logic consistent and easy to audit.
- **Visibility flag on medical records** rather than a separate "internal notes" table — simpler schema, same guarantee, enforced server-side so it can't be bypassed from the client.

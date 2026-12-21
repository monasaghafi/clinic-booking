/**
 * Demo mode: an in-browser fake of the whole FastAPI backend.
 *
 * Only used by the `demo` build (`npm run build:demo`), which lets the app be
 * opened as a static page with no server: every API call is answered here
 * from in-memory sample data that mirrors the backend's rules (roles,
 * availability, double-booking, payments confirming appointments, record
 * visibility...). Nothing leaves the browser and a page reload resets it.
 */
import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of, throwError } from 'rxjs';

import { environment } from '../../environments/environment';

type Role = 'patient' | 'doctor' | 'admin';

interface DUser {
  id: number; email: string; password: string; full_name: string; phone: string | null; role: Role;
  is_active: boolean; date_of_birth: string | null; gender: string | null; address: string | null;
  national_id: string | null; avatar_url: string | null;
}
interface DSpecialty { id: number; name: string; description: string | null }
interface DDoctor { id: number; user_id: number; specialty_id: number; bio: string | null; visit_duration_minutes: number; visit_price: number }
interface DSchedule { id: number; doctor_id: number; day_of_week: number; start_time: string; end_time: string }
interface DAppointment { id: number; patient_id: number; doctor_id: number; scheduled_at: string; duration_minutes: number; status: string; visit_type: 'in_person' | 'online'; reason: string | null; service_id: number | null; price: number | null }
interface DService { id: number; doctor_id: number; name: string; description: string | null; duration_minutes: number | null; price: number | null; is_active: boolean; sort_order: number }
interface DSettings { mode: 'multi_doctor' | 'single_doctor'; clinic_name: string; tagline: string | null; about: string | null; address: string | null; city: string | null; phone: string | null; primary_doctor_id: number | null }
interface DRecord { id: number; patient_id: number; doctor_id: number; appointment_id: number | null; diagnosis: string | null; notes: string | null; prescription: string | null; visibility: string; created_at: string; updated_at: string }
interface DPayment { id: number; appointment_id: number; amount: number; status: string; provider: string; transaction_id: string; created_at: string; paid_at: string | null }
interface DNotification { id: number; user_id: number; channel: string; message: string; status: string; created_at: string }
interface DVideo { id: number; appointment_id: number; room_code: string; status: string; started_at: string | null; ended_at: string | null }

// ---------------- helpers ----------------

const pad = (n: number) => String(n).padStart(2, '0');
/** Naive local ISO string, the same shape the backend returns. */
const iso = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
const dateOnly = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => {
  const [d, t = '00:00'] = s.replace('Z', '').split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [h, mi] = t.split(':').map(Number);
  return new Date(y, m - 1, day, h, mi);
};
/** Python weekday: Monday=0 ... Sunday=6 */
const weekday = (d: Date) => (d.getDay() + 6) % 7;
const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const hms = (t: string) => (t.length === 5 ? `${t}:00` : t);

class HttpFail {
  constructor(readonly status: number, readonly detail: string) {}
}
const fail = (status: number, detail: string): never => {
  throw new HttpFail(status, detail);
};

// ---------------- sample data ----------------

let nextId = 100;
const id = () => ++nextId;

const db = {
  users: [] as DUser[],
  specialties: [] as DSpecialty[],
  doctors: [] as DDoctor[],
  schedules: [] as DSchedule[],
  appointments: [] as DAppointment[],
  records: [] as DRecord[],
  payments: [] as DPayment[],
  notifications: [] as DNotification[],
  videos: [] as DVideo[],
  services: [] as DService[],
  settings: {
    mode: 'multi_doctor', clinic_name: 'کلینیک آنلاین', tagline: null, about: null,
    address: null, city: null, phone: null, primary_doctor_id: null
  } as DSettings
};

function user(email: string, full_name: string, role: Role, password: string, phone: string | null = null): DUser {
  const u: DUser = {
    id: id(), email, password, full_name, phone, role, is_active: true, date_of_birth: null,
    gender: null, address: null, national_id: null, avatar_url: null
  };
  db.users.push(u);
  return u;
}

function seed(): void {
  user('admin@clinic.example', 'مدیر سیستم', 'admin', 'admin12345');
  const patient = user('patient@clinic.example', 'نگار محمدی', 'patient', 'demo12345', '09120000000');
  patient.gender = 'female';
  patient.date_of_birth = '1994-03-21';

  const specs: [string, string][] = [
    ['قلب و عروق', 'تشخیص و درمان بیماری‌های قلب و عروق'],
    ['پوست و مو', 'مشکلات پوست، مو و ناخن'],
    ['اطفال', 'مراقبت و درمان کودکان'],
    ['داخلی', 'بیماری‌های داخلی بزرگسالان'],
    ['چشم‌پزشکی', 'معاینه، عینک و بیماری‌های چشم']
  ];
  for (const [name, description] of specs) db.specialties.push({ id: id(), name, description });

  const docs: [string, string, number, string, number, number, [string, string]][] = [
    ['dr.ahmadi@clinic.example', 'دکتر سارا احمدی', 0, 'متخصص قلب و عروق با ۱۲ سال سابقه', 30, 450000, ['09:00', '13:00']],
    ['dr.karimi@clinic.example', 'دکتر علی کریمی', 1, 'متخصص پوست، مو و زیبایی', 20, 380000, ['10:00', '14:00']],
    ['dr.rahimi@clinic.example', 'دکتر مریم رحیمی', 2, 'فوق تخصص بیماری‌های کودکان', 30, 400000, ['15:00', '19:00']],
    ['dr.hosseini@clinic.example', 'دکتر رضا حسینی', 3, 'متخصص بیماری‌های داخلی', 15, 300000, ['08:00', '12:00']],
    ['dr.moradi@clinic.example', 'دکتر نازنین مرادی', 4, 'جراح و متخصص چشم', 20, 420000, ['16:00', '20:00']]
  ];
  docs.forEach(([email, name, spec, bio, mins, price, [start, end]], index) => {
    const u = user(email, name, 'doctor', 'demo12345');
    u.avatar_url = `images/doctors/doctor-${index + 1}.svg`;
    const d: DDoctor = { id: id(), user_id: u.id, specialty_id: db.specialties[spec].id, bio, visit_duration_minutes: mins, visit_price: price };
    db.doctors.push(d);
    // Works every day except Friday (Python weekday 4).
    for (const day of [5, 6, 0, 1, 2, 3]) {
      db.schedules.push({ id: id(), doctor_id: d.id, day_of_week: day, start_time: hms(start), end_time: hms(end) });
    }
  });

  const services: [number, string, string, number | null, number | null][] = [
    [0, 'ویزیت تخصصی قلب', 'معاینه، بررسی سوابق و تجویز درمان', null, null],
    [0, 'اکوکاردیوگرافی', 'بررسی ساختار و عملکرد قلب با سونوگرافی', 45, 1200000],
    [0, 'نوار قلب (ECG)', 'ثبت فعالیت الکتریکی قلب، همراه با تفسیر', 15, 250000],
    [0, 'تست ورزش', 'بررسی عملکرد قلب هنگام فعالیت بدنی', 60, 1500000],
    [0, 'هولتر مانیتورینگ', 'ثبت ۲۴ ساعته ریتم قلب', 30, 900000],
    [1, 'ویزیت پوست و مو', 'معاینه و مشاوره درمانی', null, null],
    [1, 'لیزر موهای زائد', 'هر جلسه، بسته به ناحیه', 40, 900000],
    [1, 'تزریق بوتاکس', 'رفع چین و چروک صورت', 30, 3500000],
    [1, 'مزوتراپی مو', 'تقویت و جلوگیری از ریزش مو', 30, 1800000]
  ];
  services.forEach(([doc, name, description, mins, price], order) => {
    db.services.push({
      id: id(), doctor_id: db.doctors[doc].id, name, description, duration_minutes: mins, price,
      is_active: true, sort_order: order
    });
  });
  db.settings.tagline = 'مراقبت تخصصی از قلب شما، با حوصله و دقت';
  db.settings.about =
    'دکتر سارا احمدی، متخصص بیماری‌های قلب و عروق، بیش از ۱۲ سال سابقه درمان و پیگیری بیماران قلبی دارد.\n' +
    'در این مطب، علاوه بر ویزیت تخصصی، خدمات تشخیصی مثل اکوکاردیوگرافی، نوار قلب، تست ورزش و هولتر انجام می‌شود تا بیمار برای همه‌ی بررسی‌ها به یک‌جا مراجعه کند.';
  db.settings.address = 'تهران، خیابان ولیعصر، بالاتر از میدان ونک، ساختمان پزشکان سینا، طبقه ۳';
  db.settings.city = 'تهران';
  db.settings.phone = '021-8800 0000';

  // A few appointments so every panel has something to show.
  const today = new Date();
  const at = (dayOffset: number, h: number, m = 0) => {
    const d = new Date(today);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(h, m, 0, 0);
    return iso(d);
  };
  const others = [
    user('ali.rezaei@example.com', 'علی رضایی', 'patient', 'demo12345', '09121111111'),
    user('maryam.k@example.com', 'مریم کاظمی', 'patient', 'demo12345', '09122222222')
  ];
  const ahmadi = db.doctors[0];
  const book = (p: DUser, d: DDoctor, when: string, status: string, reason: string | null, visit_type: 'in_person' | 'online' = 'in_person') => {
    const a: DAppointment = { id: id(), patient_id: p.id, doctor_id: d.id, scheduled_at: when, duration_minutes: d.visit_duration_minutes, status, visit_type, reason, service_id: null, price: d.visit_price };
    db.appointments.push(a);
    return a;
  };
  const past = book(patient, ahmadi, at(-7, 10), 'completed', 'تپش قلب');
  book(others[0], ahmadi, at(0, 9), 'confirmed', 'درد قفسه سینه', 'online');
  book(others[1], ahmadi, at(0, 10, 30), 'pending', 'چکاپ دوره‌ای');
  book(patient, ahmadi, at(0, 12), 'confirmed', 'پیگیری آزمایش', 'online');
  book(patient, db.doctors[2], at(2, 16), 'pending', null);

  db.records.push({
    id: id(), patient_id: patient.id, doctor_id: ahmadi.id, appointment_id: past.id,
    diagnosis: 'فشار خون بالا (مرحله ۱)', notes: 'کاهش مصرف نمک و پیاده‌روی روزانه ۳۰ دقیقه.',
    prescription: 'لوزارتان ۲۵ میلی‌گرم، روزی یک عدد', visibility: 'visible_to_patient',
    created_at: past.scheduled_at, updated_at: past.scheduled_at
  });
  db.records.push({
    id: id(), patient_id: patient.id, doctor_id: ahmadi.id, appointment_id: null,
    diagnosis: 'یادداشت داخلی', notes: 'در ویزیت بعدی نوار قلب گرفته شود.', prescription: null,
    visibility: 'staff_only', created_at: past.scheduled_at, updated_at: past.scheduled_at
  });
  for (const a of db.appointments.filter((x) => x.status === 'confirmed')) {
    db.payments.push({
      id: id(), appointment_id: a.id, amount: doctorById(a.doctor_id).visit_price, status: 'paid',
      provider: 'mock', transaction_id: `MOCK-${a.id}`, created_at: a.scheduled_at, paid_at: a.scheduled_at
    });
  }
  notify(patient.id, `نوبت شما با ${userById(ahmadi.user_id).full_name} برای ${when(at(0, 12))} ثبت شد.`);
}

// ---------------- lookups and serializers ----------------

const userById = (uid: number) => db.users.find((u) => u.id === uid) ?? fail(404, 'User not found');
const doctorById = (did: number) => db.doctors.find((d) => d.id === did) ?? fail(404, 'Doctor not found');
const doctorOfUser = (u: DUser) => db.doctors.find((d) => d.user_id === u.id) ?? fail(400, 'No doctor profile');
const when = (s: string) => {
  const d = parse(s);
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ساعت ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function notify(userId: number, message: string): void {
  db.notifications.push({ id: id(), user_id: userId, channel: 'sms', message, status: 'sent', created_at: iso(new Date()) });
}

const userOut = (u: DUser) => {
  const { password, ...rest } = u;
  return rest;
};
const specialtyOut = (s: DSpecialty) => ({ ...s });
const doctorOut = (d: DDoctor) => ({
  id: d.id, bio: d.bio, visit_duration_minutes: d.visit_duration_minutes, visit_price: d.visit_price,
  user: userOut(userById(d.user_id)),
  specialty: specialtyOut(db.specialties.find((s) => s.id === d.specialty_id)!)
});
const serviceOut = (sv: DService) => {
  const d = doctorById(sv.doctor_id);
  return {
    ...sv,
    effective_duration: sv.duration_minutes || d.visit_duration_minutes || 30,
    effective_price: sv.price ?? d.visit_price ?? 0
  };
};
const sortedServices = (doctorId: number) =>
  db.services.filter((sv) => sv.doctor_id === doctorId).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
const appointmentOut = (a: DAppointment) => {
  const sv = db.services.find((x) => x.id === a.service_id);
  return { ...a, patient: userOut(userById(a.patient_id)), service: sv ? { id: sv.id, name: sv.name } : null };
};
function primaryDoctor(): DDoctor | null {
  const active = (d?: DDoctor) => (d && userById(d.user_id).is_active ? d : undefined);
  return active(db.doctors.find((d) => d.id === db.settings.primary_doctor_id)) ?? db.doctors.find((d) => active(d)) ?? null;
}
function settingsOut() {
  const d = db.settings.mode === 'single_doctor' ? primaryDoctor() : null;
  return { ...db.settings, primary_doctor: d ? doctorOut(d) : null };
}
function bookableService(d: DDoctor, serviceId: unknown): DService | null {
  if (serviceId === undefined || serviceId === null || serviceId === '') return null;
  const sv = db.services.find((x) => x.id === Number(serviceId));
  if (!sv || sv.doctor_id !== d.id || !sv.is_active) fail(404, 'Service not found for this doctor');
  return sv!;
}
function addService(doctorId: number, body: any) {
  if (!body.name?.trim()) fail(422, 'name is required');
  const sv: DService = {
    id: id(), doctor_id: doctorId, name: body.name, description: body.description ?? null,
    duration_minutes: body.duration_minutes ?? null, price: body.price ?? null,
    is_active: body.is_active ?? true, sort_order: body.sort_order ?? 0
  };
  db.services.push(sv);
  return serviceOut(sv);
}
function editService(sv: DService, body: any) {
  Object.assign(sv, body);
  return serviceOut(sv);
}
function removeService(sv: DService) {
  if (db.appointments.some((a) => a.service_id === sv.id)) sv.is_active = false;
  else db.services = db.services.filter((x) => x.id !== sv.id);
  return null;
}
const myService = (d: DDoctor, sid: number) => {
  const sv = db.services.find((x) => x.id === sid);
  if (!sv || sv.doctor_id !== d.id) fail(404, 'Service not found');
  return sv!;
};
const scheduleOut = (s: DSchedule) => ({ id: s.id, day_of_week: s.day_of_week, start_time: s.start_time, end_time: s.end_time });

function freeSlots(d: DDoctor, target: Date, duration?: number): { start: string; end: string }[] {
  const now = new Date();
  const dur = duration || d.visit_duration_minutes;
  const blocks = db.schedules
    .filter((s) => s.doctor_id === d.id && s.day_of_week === weekday(target))
    .sort((a, b) => a.start_time.localeCompare(b.start_time));
  const taken = db.appointments
    .filter((a) => a.doctor_id === d.id && a.status !== 'cancelled' && dateOnly(parse(a.scheduled_at)) === dateOnly(target))
    .map((a) => {
      const s = parse(a.scheduled_at);
      const start = s.getHours() * 60 + s.getMinutes();
      return [start, start + a.duration_minutes];
    });
  const out: { start: string; end: string }[] = [];
  for (const b of blocks) {
    for (let m = minutes(b.start_time); m + dur <= minutes(b.end_time); m += dur) {
      const start = new Date(target.getFullYear(), target.getMonth(), target.getDate(), 0, m);
      const end = new Date(start.getTime() + dur * 60000);
      if (start <= now) continue;
      if (taken.some(([s, e]) => s < m + dur && m < e)) continue;
      out.push({ start: iso(start), end: iso(end) });
    }
  }
  return out;
}

// ---------------- the fake API ----------------

let currentToken: string | null = null;

function authUser(req: HttpRequest<unknown>): DUser {
  const header = req.headers.get('Authorization') ?? '';
  const token = header.replace('Bearer ', '');
  const uid = Number(token.replace('demo-token-', ''));
  const u = db.users.find((x) => x.id === uid);
  if (!token || !u || !u.is_active) fail(401, 'Could not validate credentials');
  return u!;
}
function role(req: HttpRequest<unknown>, ...roles: Role[]): DUser {
  const u = authUser(req);
  if (!roles.includes(u.role)) fail(403, "You don't have permission to perform this action");
  return u;
}

type Handler = (req: HttpRequest<any>, m: string[]) => unknown;
const routes: [string, RegExp, Handler][] = [
  // ---- auth ----
  ['POST', /^\/auth\/login$/, (req) => {
    const form = new URLSearchParams(req.body as string);
    const u = db.users.find((x) => x.email === form.get('username'));
    if (!u || u.password !== form.get('password')) fail(401, 'Incorrect email or password');
    if (!u!.is_active) fail(403, 'This account has been deactivated');
    currentToken = `demo-token-${u!.id}`;
    return { access_token: currentToken, token_type: 'bearer' };
  }],
  ['POST', /^\/auth\/register$/, (req) => {
    const b = req.body;
    if (db.users.some((u) => u.email === b.email)) fail(400, 'Email already registered');
    return userOut(user(b.email, b.full_name, 'patient', b.password, b.phone ?? null));
  }],
  ['GET', /^\/auth\/me$/, (req) => userOut(authUser(req))],
  ['PATCH', /^\/auth\/me$/, (req) => {
    const u = Object.assign(authUser(req), req.body);
    if (u.avatar_url === '') u.avatar_url = null;
    return userOut(u);
  }],

  // ---- doctors ----
  ['GET', /^\/doctors$/, (req) => {
    const spec = Number(req.params.get('specialty_id'));
    return db.doctors
      .filter((d) => userById(d.user_id).is_active && (!spec || d.specialty_id === spec))
      .map(doctorOut);
  }],
  ['PATCH', /^\/doctors\/me$/, (req) => doctorOut(Object.assign(doctorOfUser(role(req, 'doctor')), req.body))],
  ['GET', /^\/doctors\/me\/schedules$/, (req) => {
    const d = doctorOfUser(role(req, 'doctor'));
    return db.schedules.filter((s) => s.doctor_id === d.id).sort((a, b) => a.day_of_week - b.day_of_week).map(scheduleOut);
  }],
  ['POST', /^\/doctors\/me\/schedules$/, (req) => addSchedule(doctorOfUser(role(req, 'doctor')).id, req.body)],
  ['PATCH', /^\/doctors\/me\/schedules\/(\d+)$/, (req, m) => editSchedule(doctorOfUser(role(req, 'doctor')).id, +m[1], req.body)],
  ['DELETE', /^\/doctors\/me\/schedules\/(\d+)$/, (req, m) => removeSchedule(doctorOfUser(role(req, 'doctor')).id, +m[1])],
  ['GET', /^\/doctors\/me\/services$/, (req) => sortedServices(doctorOfUser(role(req, 'doctor')).id).map(serviceOut)],
  ['POST', /^\/doctors\/me\/services$/, (req) => addService(doctorOfUser(role(req, 'doctor')).id, req.body)],
  ['PATCH', /^\/doctors\/me\/services\/(\d+)$/, (req, m) => editService(myService(doctorOfUser(role(req, 'doctor')), +m[1]), req.body)],
  ['DELETE', /^\/doctors\/me\/services\/(\d+)$/, (req, m) => removeService(myService(doctorOfUser(role(req, 'doctor')), +m[1]))],
  ['GET', /^\/doctors\/(\d+)$/, (_r, m) => doctorOut(doctorById(+m[1]))],
  ['GET', /^\/doctors\/(\d+)\/services$/, (_r, m) =>
    sortedServices(doctorById(+m[1]).id).filter((sv) => sv.is_active).map(serviceOut)],
  ['GET', /^\/doctors\/(\d+)\/availability$/, (req, m) => {
    const d = doctorById(+m[1]);
    const sv = bookableService(d, req.params.get('service_id'));
    return freeSlots(d, parse(req.params.get('target_date') ?? dateOnly(new Date())), sv ? serviceOut(sv).effective_duration : undefined);
  }],

  // ---- clinic settings ----
  ['GET', /^\/settings$/, () => settingsOut()],
  ['PUT', /^\/admin\/settings$/, (req) => {
    role(req, 'admin');
    const before = { ...db.settings };
    Object.assign(db.settings, req.body);
    if (db.settings.mode === 'single_doctor' && !primaryDoctor()) {
      db.settings = before;
      fail(400, 'Single-doctor mode needs at least one active doctor');
    }
    return settingsOut();
  }],

  // ---- appointments ----
  ['POST', /^\/appointments$/, (req) => {
    const p = role(req, 'patient');
    const d = doctorById(req.body.doctor_id);
    const sv = bookableService(d, req.body.service_id);
    const duration = sv ? serviceOut(sv).effective_duration : d.visit_duration_minutes;
    const start = iso(parse(req.body.scheduled_at));
    if (parse(start) <= new Date()) fail(400, 'Cannot book a time in the past');
    if (!freeSlots(d, parse(start), duration).some((s) => s.start === start)) fail(409, 'This time slot is already booked');
    const a: DAppointment = {
      id: id(), patient_id: p.id, doctor_id: d.id, scheduled_at: start,
      duration_minutes: duration, status: 'pending', visit_type: req.body.visit_type === 'online' ? 'online' : 'in_person', reason: req.body.reason ?? null,
      service_id: sv ? sv.id : null, price: sv ? serviceOut(sv).effective_price : d.visit_price
    };
    db.appointments.push(a);
    notify(p.id, `نوبت شما با ${userById(d.user_id).full_name} برای ${when(start)} ثبت شد.`);
    return appointmentOut(a);
  }],
  ['GET', /^\/appointments\/me$/, (req) => {
    const p = role(req, 'patient');
    return db.appointments.filter((a) => a.patient_id === p.id).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)).map(appointmentOut);
  }],
  ['GET', /^\/appointments\/doctor-view$/, (req) => {
    const d = doctorOfUser(role(req, 'doctor'));
    return db.appointments.filter((a) => a.doctor_id === d.id).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)).map(appointmentOut);
  }],
  ['POST', /^\/appointments\/(\d+)\/cancel$/, (req, m) => {
    const u = authUser(req);
    const a = db.appointments.find((x) => x.id === +m[1]) ?? fail(404, 'Appointment not found');
    if (u.role === 'patient' && a.patient_id !== u.id) fail(403, 'Not your appointment');
    if (u.role === 'doctor' && doctorOfUser(u).id !== a.doctor_id) fail(403, 'Not your appointment');
    if (a.status === 'completed' || a.status === 'cancelled') fail(400, 'This appointment can no longer be cancelled');
    a.status = 'cancelled';
    return appointmentOut(a);
  }],
  ['PATCH', /^\/appointments\/(\d+)\/status$/, (req, m) => {
    const u = role(req, 'doctor', 'admin');
    const a = db.appointments.find((x) => x.id === +m[1]) ?? fail(404, 'Appointment not found');
    if (u.role === 'doctor' && doctorOfUser(u).id !== a.doctor_id) fail(403, 'Not your appointment');
    a.status = req.params.get('new_status') ?? a.status;
    return appointmentOut(a);
  }],

  // ---- payments (mock gateway: no redirect, confirmed right away) ----
  ['POST', /^\/payments\/initiate$/, (req) => {
    const p = role(req, 'patient');
    const a = db.appointments.find((x) => x.id === req.body.appointment_id) ?? fail(404, 'Appointment not found');
    if (a.patient_id !== p.id) fail(403, 'Not your appointment');
    if (db.payments.some((x) => x.appointment_id === a.id && x.status === 'paid')) fail(400, 'This appointment is already paid');
    const pay: DPayment = {
      id: id(), appointment_id: a.id, amount: a.price ?? doctorById(a.doctor_id).visit_price, status: 'pending',
      provider: 'mock', transaction_id: `MOCK-${Date.now()}`, created_at: iso(new Date()), paid_at: null
    };
    db.payments.push(pay);
    return { ...pay, redirect_url: null };
  }],
  ['POST', /^\/payments\/(\d+)\/confirm$/, (req, m) => {
    role(req, 'patient');
    const pay = db.payments.find((x) => x.id === +m[1]) ?? fail(404, 'Payment not found');
    pay.status = 'paid';
    pay.paid_at = iso(new Date());
    db.appointments.find((x) => x.id === pay.appointment_id)!.status = 'confirmed';
    return pay;
  }],
  ['POST', /^\/payments\/verify$/, () => fail(400, 'Payment gateways are not available in the demo')],
  ['GET', /^\/payments\/me$/, (req) => {
    const p = role(req, 'patient');
    const mine = new Set(db.appointments.filter((a) => a.patient_id === p.id).map((a) => a.id));
    return db.payments.filter((x) => mine.has(x.appointment_id)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }],

  // ---- medical records ----
  ['POST', /^\/medical-records$/, (req) => {
    const d = doctorOfUser(role(req, 'doctor'));
    const now = iso(new Date());
    const r: DRecord = {
      id: id(), patient_id: req.body.patient_id, doctor_id: d.id, appointment_id: req.body.appointment_id ?? null,
      diagnosis: req.body.diagnosis ?? null, notes: req.body.notes ?? null, prescription: req.body.prescription ?? null,
      visibility: req.body.visibility ?? 'visible_to_patient', created_at: now, updated_at: now
    };
    db.records.push(r);
    return r;
  }],
  ['PATCH', /^\/medical-records\/(\d+)$/, (req, m) => {
    const d = doctorOfUser(role(req, 'doctor'));
    const r = db.records.find((x) => x.id === +m[1]) ?? fail(404, 'Medical record not found');
    if (r.doctor_id !== d.id) fail(403, 'Not your medical record');
    return Object.assign(r, req.body, { updated_at: iso(new Date()) });
  }],
  ['GET', /^\/medical-records\/me$/, (req) => {
    const p = role(req, 'patient');
    return db.records.filter((r) => r.patient_id === p.id && r.visibility === 'visible_to_patient');
  }],
  ['GET', /^\/medical-records\/patient\/(\d+)$/, (req, m) => {
    role(req, 'doctor', 'admin');
    return db.records.filter((r) => r.patient_id === +m[1]);
  }],

  // ---- notifications ----
  ['GET', /^\/notifications\/me$/, (req) => {
    const u = authUser(req);
    return db.notifications.filter((n) => n.user_id === u.id).sort((a, b) => b.id - a.id);
  }],

  // ---- video (no signaling server in the demo) ----
  ['POST', /^\/video-sessions\/(\d+)\/start$/, (req, m) => {
    authUser(req);
    const appt = db.appointments.find((x) => x.id === +m[1]) ?? fail(404, 'Appointment not found');
    if (appt.visit_type !== 'online') fail(400, 'This is an in-person visit');
    let v = db.videos.find((x) => x.appointment_id === +m[1]);
    if (!v) {
      v = { id: id(), appointment_id: +m[1], room_code: `demo-${m[1]}`, status: 'active', started_at: iso(new Date()), ended_at: null };
      db.videos.push(v);
    }
    return v;
  }],
  ['GET', /^\/video-sessions\/(\d+)$/, (_r, m) => db.videos.find((x) => x.appointment_id === +m[1]) ?? fail(404, 'No video session')],
  ['POST', /^\/video-sessions\/(\d+)\/end$/, (_r, m) => {
    const v = db.videos.find((x) => x.appointment_id === +m[1]) ?? fail(404, 'No video session');
    v.status = 'ended';
    v.ended_at = iso(new Date());
    return v;
  }],

  // ---- admin ----
  ['GET', /^\/admin\/specialties$/, (req) => (role(req, 'admin'), db.specialties.map(specialtyOut))],
  ['POST', /^\/admin\/specialties$/, (req) => {
    role(req, 'admin');
    if (db.specialties.some((s) => s.name === req.body.name)) fail(400, 'Specialty already exists');
    const s = { id: id(), name: req.body.name, description: req.body.description ?? null };
    db.specialties.push(s);
    return s;
  }],
  ['PATCH', /^\/admin\/specialties\/(\d+)$/, (req, m) => {
    role(req, 'admin');
    return Object.assign(db.specialties.find((s) => s.id === +m[1]) ?? fail(404, 'Specialty not found'), req.body);
  }],
  ['DELETE', /^\/admin\/specialties\/(\d+)$/, (req, m) => {
    role(req, 'admin');
    if (db.doctors.some((d) => d.specialty_id === +m[1])) fail(400, 'Cannot delete a specialty that still has doctors assigned to it');
    db.specialties = db.specialties.filter((s) => s.id !== +m[1]);
    return null;
  }],
  ['GET', /^\/admin\/doctors$/, (req) => (role(req, 'admin'), db.doctors.map(doctorOut))],
  ['POST', /^\/admin\/doctors$/, (req) => {
    role(req, 'admin');
    const b = req.body;
    if (db.users.some((u) => u.email === b.email)) fail(400, 'Email already registered');
    const u = user(b.email, b.full_name, 'doctor', b.password, b.phone ?? null);
    const d: DDoctor = {
      id: id(), user_id: u.id, specialty_id: b.specialty_id, bio: b.bio ?? null,
      visit_duration_minutes: b.visit_duration_minutes ?? 30, visit_price: b.visit_price ?? 0
    };
    db.doctors.push(d);
    return doctorOut(d);
  }],
  ['PATCH', /^\/admin\/doctors\/(\d+)$/, (req, m) => {
    role(req, 'admin');
    const d = doctorById(+m[1]);
    const { is_active, avatar_url, ...rest } = req.body;
    Object.assign(d, rest);
    if (is_active !== undefined && is_active !== null) userById(d.user_id).is_active = is_active;
    if (avatar_url !== undefined) userById(d.user_id).avatar_url = avatar_url || null;
    return doctorOut(d);
  }],
  ['GET', /^\/admin\/doctors\/(\d+)\/schedules$/, (req, m) => {
    role(req, 'admin');
    return db.schedules.filter((s) => s.doctor_id === +m[1]).sort((a, b) => a.day_of_week - b.day_of_week).map(scheduleOut);
  }],
  ['POST', /^\/admin\/doctors\/(\d+)\/schedules$/, (req, m) => (role(req, 'admin'), addSchedule(+m[1], req.body))],
  ['PATCH', /^\/admin\/doctors\/(\d+)\/schedules\/(\d+)$/, (req, m) => (role(req, 'admin'), editSchedule(+m[1], +m[2], req.body))],
  ['DELETE', /^\/admin\/doctors\/(\d+)\/schedules\/(\d+)$/, (req, m) => (role(req, 'admin'), removeSchedule(+m[1], +m[2]))],
  ['GET', /^\/admin\/services$/, (req) => {
    role(req, 'admin');
    const doctorId = Number(req.params.get('doctor_id'));
    return db.services
      .filter((sv) => !doctorId || sv.doctor_id === doctorId)
      .sort((a, b) => a.doctor_id - b.doctor_id || a.sort_order - b.sort_order || a.id - b.id)
      .map(serviceOut);
  }],
  ['POST', /^\/admin\/services$/, (req) => (role(req, 'admin'), addService(doctorById(req.body.doctor_id).id, req.body))],
  ['PATCH', /^\/admin\/services\/(\d+)$/, (req, m) => {
    role(req, 'admin');
    return editService(db.services.find((x) => x.id === +m[1]) ?? fail(404, 'Service not found'), req.body);
  }],
  ['DELETE', /^\/admin\/services\/(\d+)$/, (req, m) => {
    role(req, 'admin');
    return removeService(db.services.find((x) => x.id === +m[1]) ?? fail(404, 'Service not found'));
  }],
  ['GET', /^\/admin\/appointments$/, (req) => {
    role(req, 'admin');
    const status = req.params.get('status');
    return db.appointments
      .filter((a) => !status || a.status === status)
      .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at))
      .map(appointmentOut);
  }],
  ['GET', /^\/admin\/stats$/, (req) => {
    role(req, 'admin');
    const today = dateOnly(new Date());
    return {
      total_patients: db.users.filter((u) => u.role === 'patient').length,
      total_doctors: db.doctors.length,
      total_specialties: db.specialties.length,
      appointments_today: db.appointments.filter((a) => a.scheduled_at.startsWith(today)).length,
      pending_appointments: db.appointments.filter((a) => a.status === 'pending').length,
      confirmed_appointments: db.appointments.filter((a) => a.status === 'confirmed').length,
      total_revenue: db.payments.filter((p) => p.status === 'paid').reduce((sum, p) => sum + p.amount, 0)
    };
  }]
];

function checkTimes(s: { start_time: string; end_time: string }) {
  if (s.start_time >= s.end_time) fail(422, 'start_time must be before end_time');
}
function addSchedule(doctorId: number, body: any) {
  const s: DSchedule = { id: id(), doctor_id: doctorId, day_of_week: body.day_of_week, start_time: hms(body.start_time), end_time: hms(body.end_time) };
  checkTimes(s);
  db.schedules.push(s);
  return scheduleOut(s);
}
function editSchedule(doctorId: number, scheduleId: number, body: any) {
  const s = db.schedules.find((x) => x.id === scheduleId && x.doctor_id === doctorId) ?? fail(404, 'Schedule not found');
  const next = { ...s, ...body };
  next.start_time = hms(next.start_time);
  next.end_time = hms(next.end_time);
  checkTimes(next);
  Object.assign(s, next);
  return scheduleOut(s);
}
function removeSchedule(doctorId: number, scheduleId: number) {
  db.schedules = db.schedules.filter((x) => !(x.id === scheduleId && x.doctor_id === doctorId));
  return null;
}

seed();

/** Demo only: switch the site type without logging in as admin. */
export function setDemoClinicMode(mode: DSettings['mode']): void {
  db.settings.mode = mode;
  if (mode === 'single_doctor' && db.settings.primary_doctor_id === null) {
    db.settings.primary_doctor_id = db.doctors[0].id;
    db.settings.clinic_name = 'مطب دکتر سارا احمدی';
  }
  if (mode === 'multi_doctor' && db.settings.clinic_name === 'مطب دکتر سارا احمدی') {
    db.settings.clinic_name = 'کلینیک آنلاین';
  }
}

export const mockBackendInterceptor: HttpInterceptorFn = (req, next): Observable<HttpEvent<unknown>> => {
  if (!req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }
  const path = req.url.slice(environment.apiUrl.length).split('?')[0];
  for (const [method, pattern, handler] of routes) {
    const match = path.match(pattern);
    if (method === req.method && match) {
      try {
        const body = JSON.parse(JSON.stringify(handler(req, match) ?? null));
        return of(new HttpResponse({ status: 200, body, url: req.url })).pipe(delay(120));
      } catch (e) {
        if (e instanceof HttpFail) {
          return throwError(
            () => new HttpErrorResponse({ status: e.status, error: { detail: e.detail }, url: req.url })
          ).pipe(delay(120));
        }
        throw e;
      }
    }
  }
  return throwError(() => new HttpErrorResponse({ status: 404, error: { detail: 'Not found' }, url: req.url }));
};

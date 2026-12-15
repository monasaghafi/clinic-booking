# راهنمای وصل کردن Angular به بک‌اند

> **به‌روزرسانی:** این مراحل انجام شده و پوشه `frontend-integration/` حذف شده؛ کد واقعی الان داخل `frontend/` است. بخش Git پایین همچنان کاربردی است. برای اجرای پروژه README را ببینید.

فایل‌های آماده رو توی پوشه `frontend-integration/` گذاشتم. اینا رو باید داخل پروژه Angular واقعیت کپی کنی.

## قدم ۱: ساخت پروژه Angular (اگه هنوز نساختی)

از پوشه اصلی `clinic-booking`:
```bash
ng new frontend --routing --style=scss --ssr=false
```

## قدم ۲: کپی کردن فایل‌ها

از پوشه `frontend-integration/src/`، این فایل‌ها رو با همون مسیر داخل `frontend/src/` کپی کن:

| فایل مبدأ | مقصد داخل پروژه Angular |
|---|---|
| `environments/environment.ts` | `frontend/src/environments/environment.ts` (جایگزین کن) |
| `app/models/models.ts` | `frontend/src/app/models/models.ts` (پوشه جدید بساز) |
| `app/services/auth.service.ts` | `frontend/src/app/services/auth.service.ts` |
| `app/services/doctors.service.ts` | `frontend/src/app/services/doctors.service.ts` |
| `app/services/appointments.service.ts` | `frontend/src/app/services/appointments.service.ts` |
| `app/interceptors/auth.interceptor.ts` | `frontend/src/app/interceptors/auth.interceptor.ts` |

**فایل `app.config.example.ts` رو کپی نکن** — فقط بازش کن و دو خط مربوط به `provideHttpClient` رو دستی به فایل `frontend/src/app/app.config.ts` خودت اضافه کن (که از قبل توسط `ng new` ساخته شده و provider های دیگه‌ای هم داخلشه که نباید حذفشون کنی).

## قدم ۳: اجرای هم‌زمان هر دو سرور

دو تا ترمینال جدا باز کن:

**ترمینال ۱ (بک‌اند):**
```bash
cd clinic-booking/backend-api
source venv/bin/activate
uvicorn app.main:app --reload
```

**ترمینال ۲ (فرانت):**
```bash
cd clinic-booking/frontend
ng serve
```

مطمئن شو Docker هم روشنه (برای دیتابیس):
```bash
cd clinic-booking
docker compose up -d
```

## قدم ۴: تست اتصال (نمونه کد در یک کامپوننت)

برای تست سریع، توی هر کامپوننتی (مثلاً `app.component.ts`) این کد رو امتحان کن:

```typescript
import { Component, inject } from '@angular/core';
import { DoctorsService } from './services/doctors.service';

@Component({
  selector: 'app-root',
  template: `<pre>{{ doctors | json }}</pre>`,
  standalone: true,
  imports: [/* CommonModule برای json pipe */],
})
export class AppComponent {
  private doctorsService = inject(DoctorsService);
  doctors: any;

  constructor() {
    this.doctorsService.listDoctors().subscribe((data) => (this.doctors = data));
  }
}
```

اگه لیست دکترها (که قبلاً توی بک‌اند تست کردیم) توی صفحه نمایش داده شد، یعنی اتصال کامل برقراره. 🎉

## نکته مهم درباره CORS

بک‌اند از قبل تنظیم شده که فقط به `http://localhost:4200` (پورت پیش‌فرض Angular) اجازه بده. اگه Angular رو با پورت دیگه‌ای اجرا کردی (مثلاً چون ۴۲۰۰ اشغال بود)، باید توی `backend-api/app/main.py` خط `allow_origins` رو آپدیت کنی.

---

# راه‌اندازی Git برای Sync دائم

## قدم ۱: ساخت `.gitignore`

این فایل رو توی ریشه پروژه (`clinic-booking/.gitignore`) بساز — همراه با این پاسخ یک نسخه آماده‌شو هم گذاشتم که مستقیم کپی کنی.

## قدم ۲: ساخت مخزن گیت (اگه هنوز نساختی)

```bash
cd clinic-booking
git init
git add .
git commit -m "Phase 1: backend API with auth, doctors, appointments"
```

## قدم ۳: ساخت ریپازیتوری روی GitHub

**روش گرافیکی (پیشنهاد می‌کنم، چون GitHub Desktop رو داری):**
1. GitHub Desktop رو باز کن
2. File → Add Local Repository → پوشه `clinic-booking` رو انتخاب کن
3. اگه گفت "this isn't a git repository"، دکمه‌ای میاد که خودش `git init` بزنه
4. بالای صفحه بزن **Publish repository** → اسم بده (مثلاً `clinic-booking`) → مشخص کن Public یا Private باشه → Publish

**یا روش ترمینال:**
1. برو به [github.com/new](https://github.com/new) و یک ریپازیتوری خالی بساز (بدون README، بدون .gitignore — چون از قبل داریمشون)
2. آدرسی که گیت‌هاب میده رو کپی کن (چیزی شبیه `https://github.com/username/clinic-booking.git`)
3. توی ترمینال:
```bash
git remote add origin https://github.com/username/clinic-booking.git
git branch -M main
git push -u origin main
```

## قدم ۴: ادامه کار (روتین روزانه)

از این به بعد، هر بار که تغییری دادی:

```bash
git add .
git commit -m "توضیح کوتاه تغییرات، مثلاً: Add appointment booking UI"
git push
```

**یا از GitHub Desktop:** فقط فایل‌های تغییریافته رو می‌بینی، یک پیام commit می‌نویسی، دکمه **Commit to main** رو می‌زنی، بعد **Push origin** رو می‌زنی.

## پیشنهاد من برای commit ها (مهم برای رزومه)

چون قراره این پروژه رو به‌عنوان نمونه‌کار نشون بدی، commit history تمیز خیلی مهمه. به‌جای یک commit بزرگ در آخر:

- هر فیچر کوچیک = یک commit جدا (مثلاً: "Add doctor availability endpoint", "Add Angular auth service", "Fix CORS config")
- از پیام‌های واضح و به انگلیسی استفاده کن (چون قراره خارج از ایران نشونش بدی)
- می‌تونی حتی از الان یک فایل `CHANGELOG.md` نگه داری که فازها رو مستند کنه

## قدم ۵ (اختیاری ولی مهم): branch جدا برای هر فاز

وقتی وارد فاز ۲ (پرونده پزشکی) شدی، به‌جای کار مستقیم روی `main`:

```bash
git checkout -b feature/medical-records
# کار کن، commit کن
git push -u origin feature/medical-records
```

بعد یک **Pull Request** روی گیت‌هاب بزن و merge کن به `main`. این دقیقاً همون workflow ایه که تیم‌های واقعی استفاده می‌کنن و توی مصاحبه خیلی خوب نشون میده که با Git workflow حرفه‌ای آشنایی.

---

## خلاصه سریع دستورات پرکاربرد

| کاری که می‌خوای بکنی | دستور |
|---|---|
| دیدن وضعیت فایل‌های تغییریافته | `git status` |
| اضافه کردن همه تغییرات | `git add .` |
| ثبت تغییرات | `git commit -m "پیام"` |
| ارسال به GitHub | `git push` |
| گرفتن آخرین تغییرات از GitHub | `git pull` |
| ساخت شاخه جدید | `git checkout -b نام-شاخه` |
| برگشت به شاخه main | `git checkout main` |

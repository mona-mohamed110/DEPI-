# شفاء (Shefaa) — منصة طبية متكاملة

منصة ويب تربط **المريض والطبيب والمعمل والاستقبال والإدارة** في مكان واحد: حجز المواعيد، الملف الطبي، الروشتات، طلبات التحاليل ونتائجها، الإشعارات، ومراجعة تراخيص الأطباء والمعامل.

- **الواجهة:** React 19 + Vite (عربي/إنجليزي، فاتح/داكن، RTL/LTR)
- **الخادم:** Express 5 + Mongoose + JWT
- **قاعدة البيانات:** MongoDB (Atlas في الإنتاج)
- **النشر:** GitHub + Vercel كمشروع واحد (الواجهة + `/api` كـ Serverless)

---

## الأدوار

| الدور | ما يفعله |
|---|---|
| **المريض** | حجز موعد، ملفه الطبي، الروشتات، نتائج التحاليل، فرز الأعراض، صلاحيات الاطلاع على ملفه، الإشعارات، سجل النشاط |
| **الطبيب** | جدول المواعيد، الكشف، كتابة الروشتة، طلب تحاليل، ملفات المرضى (بإذن المريض)، الفريق، سجل النشاط |
| **المعمل** | استقبال الطلبات، رفع النتائج (التعديل متاح 5 دقائق فقط بعد الرفع، ولا يوجد حذف)، بيانات المعمل وتحاليله |
| **الاستقبال** | قبول/رفض/إلغاء الحجوزات وطلبات التعديل، مع إشعار تلقائي للمريض |
| **الإدارة** | مراجعة التراخيص، إدارة الحسابات، الرسائل، التقييمات، تصميم الإيميلات، المراقبة، سجل النشاط |

## أهم المميزات

- **الحجز:** مواعيد الطبيب، قبول/رفض/إلغاء من الاستقبال، وإشعار داخل التطبيق للمريض (جرس إشعارات، يُحذف تلقائياً بعد 90 يوماً).
- **الأمان:** JWT مع `tokenVersion`، تشفير كلمات المرور بـ bcrypt، تحقق بخطوتين اختياري بكود عبر الإيميل، ومنع دخول الطبيب/المعمل قبل اعتماد الترخيص.
- **مراجعة التراخيص:** عند الرفض يُمنع الدخول، ويستطيع الطبيب/المعمل تسجيل الدخول لينتقل إلى نموذج **إعادة إرسال البيانات** (رابط صالح 30 دقيقة) لتصحيح الترخيص وإعادة المراجعة.
- **نتائج المعمل والملفات:** الملفات تُخزَّن داخل MongoDB (الحد الأقصى 4MB للملف).
- **سجلات النشاط:** لكل دور سجل خاص (مريض، طبيب، معمل، استقبال، إدارة) + سجل الاطلاع على ملف المريض.
- **الموبايل:** قائمة جانبية منزلقة بزر ☰ (يمين في العربية، يسار في الإنجليزية)، وتحويل الجداول إلى بطاقات.
- **فرز الأعراض:** بمحرك قواعد مدمج، أو بنموذج Claude عند ضبط `ANTHROPIC_API_KEY`.
- **وضع تجريبي (Mock):** تشغيل الواجهة وحدها ببيانات وهمية بدون خادم.

---

## هيكل المشروع

```
.
├── api/                  # نقطة دخول Vercel (api/index.js يستورد backend/app.js)
├── backend/
│   ├── app.js            # تطبيق Express (يُستخدم محلياً وعلى Vercel)
│   ├── index.js          # تشغيل محلي (المنفذ 5000)
│   ├── routes/           # auth, patient, doctor, lab, reception, admin, public, reviews, support, drugs, me
│   ├── models/           # 22 مجموعة MongoDB
│   ├── middleware/       # requireAuth وغيره
│   ├── utils/            # البريد، الإشعارات، السجلات
│   └── *.js              # سكربتات: createAdmin, createLab, resetPassword, seed, enable2fa, testEmail
├── src/
│   ├── pages/            # Patient, Doctor, Lab, reception, Admin, auth, home
│   ├── components/       # DashShell (القائمة الجانبية) وغيره
│   ├── api/              # طبقة الاتصال بالخادم
│   ├── mock/             # بيانات وهمية للوضع التجريبي
│   ├── i18n/             # الترجمات عربي/إنجليزي
│   ├── styles/           # theme.css
│   └── router.jsx
├── public/
├── vercel.json
├── .env.example          # متغيرات الواجهة
├── backend/.env.example  # متغيرات الخادم
├── README-BACKEND.md     # تفاصيل الـ API والجداول
└── VERCEL.md             # دليل النشر
```

### مجموعات قاعدة البيانات

`User`, `Booking`, `Prescription`, `MedicalRecord`, `LabRequest`, `LabResult`, `DoctorTest`, `AccessGrant`, `AccessRequest`, `AccessLog`, `Review`, `ContactMessage`, `Notification`, `StoredFile`, `SiteSettings`, `EmailDesign`, `ApiRequestStat`, و`PatientLog`, `DoctorLog`, `LabLog`, `ReceptionLog`, `AdminLog`.

---

## التشغيل المحلي

المتطلبات: Node.js 18+ وMongoDB (محلي أو Atlas).

### 1) وضع تجريبي (بدون خادم)

```bash
npm install
npm run dev
```

اترك `VITE_API_URL` فارغاً في `.env` فتعمل الواجهة على البيانات الوهمية.

| الدور | الإيميل | كلمة المرور |
|---|---|---|
| مريض | patient@shefaa.com | Patient@123 |
| طبيب | doctor@shefaa.com | Doctor@123 |
| معمل | lab@shefaa.com | Lab@12345 |
| استقبال | reception@shefaa.com | Reception@123 |
| إدارة | admin@shefaa.com | Admin@123 |

> هذه الحسابات للوضع التجريبي فقط ولا توجد في قاعدة البيانات الحقيقية.

### 2) تشغيل كامل (واجهة + خادم)

```bash
# الخادم
cd backend
npm install
cp .env.example .env        # ثم عدّل القيم
node createAdmin.js admin@example.com كلمة_مرور_قوية
node index.js               # http://localhost:5000

# الواجهة (في نافذة أخرى، من جذر المشروع)
npm install
npm run dev
```

ملف `.env` في جذر المشروع للواجهة:

```env
VITE_API_URL=http://localhost:5000/api
VITE_USE_MOCK=false
```

### سكربتات الخادم

| الأمر | الوظيفة |
|---|---|
| `node createAdmin.js EMAIL PASSWORD` | إنشاء مدير |
| `node createLab.js EMAIL PASSWORD` | إنشاء حساب معمل |
| `node resetPassword.js` | إعادة تعيين كلمة مرور |
| `node enable2fa.js` | تفعيل التحقق بخطوتين لحساب |
| `node testEmail.js` | اختبار إعدادات البريد |

### سكربتات الواجهة

| الأمر | الوظيفة |
|---|---|
| `npm run dev` | تشغيل التطوير |
| `npm run build` | بناء الإنتاج |
| `npm run preview` | معاينة البناء |
| `npm run lint` | فحص الكود |

---

## متغيرات البيئة

### الخادم (`backend/.env` أو إعدادات Vercel)

| المتغير | مطلوب | الوصف |
|---|---|---|
| `MONGO_URI` | نعم | رابط MongoDB |
| `JWT_SECRET` | نعم | نص طويل عشوائي لتوقيع الجلسات |
| `PORT` | لا | المنفذ المحلي (افتراضي 5000) |
| `EMAIL_USER` / `EMAIL_PASS` | لا | Gmail لإرسال الأكواد والإيميلات |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | لا | بديل SMTP عام، يُستخدم بدل Gmail إن ضُبط |
| `MAIL_FROM_NAME` | لا | اسم المرسل الظاهر |
| `ANTHROPIC_API_KEY` | لا | لتفعيل فرز الأعراض بنموذج Claude |
| `TRIAGE_MODEL` | لا | اسم النموذج المستخدم للفرز |

### الواجهة (`.env` في الجذر)

| المتغير | الوصف |
|---|---|
| `VITE_API_URL` | رابط الـ API. فارغ = وضع تجريبي |
| `VITE_USE_MOCK` | `true` لفرض البيانات الوهمية |
| `VITE_API_CREDENTIALS` | `same-origin` أو `include` |
| `VITE_API_TIMEOUT` | مهلة الطلب بالمللي ثانية (افتراضي 15000) |
| `VITE_REQUIRE_LICENSE_APPROVAL` | اشتراط اعتماد الترخيص قبل الدخول |

---

## النشر على Vercel

المشروع كله (الواجهة + الـ API) يُنشر كمشروع واحد.

1. ارفع المشروع إلى GitHub واربطه بـ Vercel (Framework: Vite).
2. من **Settings → Environment Variables** أضف: `MONGO_URI` و`JWT_SECRET` (+ متغيرات البريد إن لزم).
3. **لا تضبط** `VITE_API_URL` ولا `VITE_USE_MOCK` ولا `PORT` على Vercel؛ الواجهة تستخدم `/api` تلقائياً.
4. في MongoDB Atlas: **Network Access → Allow `0.0.0.0/0`** حتى يتصل Vercel.
5. كل `git push` يعيد النشر تلقائياً.
6. للتحقق افتح `/api/health` — يجب أن ترى `server: ok` و`db: connected`.

للتفاصيل راجع [`VERCEL.md`](VERCEL.md) و[`README-BACKEND.md`](README-BACKEND.md).

---

## حدود معروفة

- أقصى حجم لأي ملف مرفوع **4MB** (حد Vercel Serverless)، والملفات مخزنة في MongoDB.
- حدود معدل الطلبات (rate limit) تُحسب لكل نسخة Serverless على حدة.
- مهلة طلبات الواجهة الافتراضية 15 ثانية؛ ارفعها عبر `VITE_API_TIMEOUT` عند رفع ملفات كبيرة على اتصال بطيء.

## ملاحظات أمنية

- **لا ترفع ملفات `.env` إلى GitHub** (هي مستثناة في `.gitignore`)؛ استخدم `.env.example` فقط كنموذج.
- غيّر `JWT_SECRET` إلى قيمة عشوائية طويلة قبل الإنتاج.
- أنشئ حساب المدير بكلمة مرور قوية وفعّل التحقق بخطوتين له.

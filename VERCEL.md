# النشر على Vercel (مشروع واحد: الواجهة + الباك إند)

## 1) متغيرات البيئة (Vercel → Settings → Environment Variables)
- `MONGO_URI`  رابط MongoDB Atlas (مع اسم القاعدة `shifa` قبل علامة `?`)
- `JWT_SECRET`  نص طويل عشوائي
- `EMAIL_USER` و`EMAIL_PASS`  (أو `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `MAIL_FROM`)
- (اختياري) `ANTHROPIC_API_KEY` و`MAIL_FROM_NAME`

لا حاجة لـ `VITE_API_URL`: يضبطه `vercel.json` تلقائياً على `/api`.

## 2) MongoDB Atlas
Network Access → Add IP Address → `0.0.0.0/0` (عناوين Vercel متغيّرة).

## 3) النشر
ادفع التغييرات إلى GitHub، فتنشر Vercel تلقائياً. بعد تغيير المتغيرات اعمل Redeploy.

## 4) التحقق
افتح `https://موقعك.vercel.app/api/` يجب أن يظهر: Shifa backend is working

## ملاحظات
- الملفات المرفوعة (نتائج، تقارير، تراخيص) تُحفظ داخل MongoDB، والحد 4MB لكل رفع (حد Vercel 4.5MB للطلب).
- الملفات القديمة التي كانت على قرص جهازك فقط لن تظهر على Vercel (تُرفع من جديد).
- التشغيل المحلي لم يتغير: `cd backend && node index.js` ثم `npm run dev`.

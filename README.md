# 8enwa (غنوة) — متجر ملابس مصري

موقع متجر متكامل لبراند **8enwa (غنوة)** مع لوحة تحكم لإدارة المنتجات والأوردرات وربط واتساب وGoogle Sheets.

## التشغيل محلياً (Production)
```bash
npm install
npm run build
npm start
```
ثم افتح المتجر على: `http://localhost:5173`  
وللدخول إلى لوحة التحكم: `http://localhost:5173/#/admin`  
- كلمة المرور الافتراضية للوحة التحكم: `8enwa2026` (يمكنك تغييرها من تبويب **الواتساب والربط** داخل لوحة التحكم أو عبر متغير البيئة `ADMIN_PASSWORD`).

## النشر أونلاين (Render / Railway / VPS)
- Build Command: `npm install && npm run build`
- Start Command: `npm start`
- Environment Variables (اختياري):
  - `PORT` (يتم ضبطه تلقائياً من الاستضافة)
  - `ADMIN_PASSWORD` (كلمة مرور لوحة التحكم)
  - `TOKEN_SECRET` (مفتاح توقيع الجلسة)

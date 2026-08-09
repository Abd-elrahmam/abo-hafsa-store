# Abo Hafsa Store — نظام إدارة محل الموبايلات

مشروع MERN كامل لمحل **Abo Hafsa Store**: صفحة هبوط عامة للعملاء + لوحة تحكم داخلية للموظفين.

## المحتويات
- **صفحة هبوط (Landing Page)**: عرض المحل، الخدمات، كتالوج الموبايلات المتاحة، استعلام عن حالة الصيانة برقم التذكرة، وزرار واتساب للتواصل.
- **لوحة تحكم (Dashboard)** بعد تسجيل الدخول:
  - **المخزون**: إضافة/تعديل/مسح موبايلات وإكسسوارات، تسجيل حالة كل قطعة (متاح/اتباع/محجوز).
  - **الصيانة**: فتح تذاكر صيانة جديدة (بيتولّد رقم تذكرة تلقائي زي AH-1001)، تحديث حالة كل تذكرة (استلام → فحص → قيد الإصلاح → جاهز → تم التسليم). العميل يقدر يتابع حالته بنفس الرقم من الصفحة الرئيسية.
  - **فودافون كاش / انستا باي**: تقدر تضيف أكتر من خط فودافون كاش أو حساب انستاباي، وكل خط بيتحسب لوحده (إجمالي المبالغ والعمولة كل يوم منفصل عن التاني).
  - **إعدادات المحل**: رفع صورة المحل وصورة صاحب المحل، اسم المحل، رقم الواتساب، ونبذة تظهر في الصفحة الرئيسية.
  - **وضع فاتح / غامق (Dark Mode)**: زرار تبديل المظهر موجود في أعلى الصفحة الرئيسية ولوحة التحكم.

## التقنيات المستخدمة
- **Backend**: Node.js, Express, MongoDB (Mongoose), JWT للمصادقة, bcrypt لتشفير الباسورد.
- **Frontend**: React (Vite), React Router, Tailwind CSS, Axios.

---

## طريقة التشغيل محليًا

### المتطلبات
- Node.js (v18 أو أحدث)
- MongoDB مثبت محليًا، أو حساب مجاني على [MongoDB Atlas](https://www.mongodb.com/atlas)

### 1) تشغيل الـ Backend
```bash
cd backend
npm install
cp .env.example .env
# افتح ملف .env وحط فيه MONGO_URI بتاعك و JWT_SECRET (أي نص عشوائي طويل)
npm run dev
```
السيرفر هيشتغل على `http://localhost:5000`.

### 2) إنشاء أول حساب (صاحب المحل)
أول حساب بيتعمل بيبقى تلقائيًا `owner`. استخدم أي أداة زي Postman أو curl:
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"صاحب المحل","username":"admin","password":"كلمة سر قوية"}'
```
بعد كده أي حساب موظف جديد لازم يتضاف من حساب الـ owner (فيه توكن JWT في الهيدر).

### 3) تشغيل الـ Frontend
```bash
cd frontend
npm install
npm run dev
```
هيفتح على `http://localhost:5173` — فيه إعادة توجيه (proxy) تلقائي لأي طلب `/api` على الباك اند شغال على البورت 5000.

### 4) الدخول على لوحة التحكم
افتح `http://localhost:5173/login` وسجل دخول بالحساب اللي عملته.

---

## حاجات محتاج تعدلها قبل ما تنشر الموقع فعليًا

1. **رقم الواتساب**: في `frontend/src/pages/Landing.jsx` غيّر الرابط `https://wa.me/201000000000` برقم المحل الحقيقي.
2. **JWT_SECRET**: لازم يكون نص عشوائي طويل وسري في بيئة الإنتاج، متسيبوش زي ما هو في المثال.
3. **قاعدة البيانات**: لو هتنشر الموقع، استخدم MongoDB Atlas بدل قاعدة بيانات محلية.
4. **الاستضافة**: تقدر تنشر الـ backend على Render/Railway، والـ frontend على Vercel/Netlify، وتحدث رابط الـ API في `frontend/vite.config.js` أو تستخدم environment variable.

---

## هيكل المشروع
```
abo-hafsa-store/
├── backend/
│   ├── config/db.js
│   ├── models/           # User, Product, MaintenanceTicket, CashTransaction
│   ├── routes/           # auth, products, maintenance, cash
│   ├── middleware/auth.js
│   └── server.js
└── frontend/
    ├── src/
    │   ├── pages/        # Landing, Login, Dashboard*, Inventory, Maintenance, Cash
    │   ├── components/   # PublicNav, DashboardLayout, TicketTag
    │   ├── context/       # AuthContext
    │   └── api/axios.js
```

## أفكار للتطوير لاحقًا
- إشعارات واتساب تلقائية للعميل لما تتغير حالة تذكرة الصيانة.
- صلاحيات أدق بين `owner` و `staff` (مثلاً الموظف العادي مايقدرش يمسح عمليات كاش).
- تصدير تقرير يومي/شهري كـ PDF أو Excel لعمليات الكاش.
- إضافة صور للمنتجات في المخزون.

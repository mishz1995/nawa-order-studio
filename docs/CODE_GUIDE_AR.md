# دليل قراءة كود STEP

## من أين أبدأ؟

1. `server.js` يشغّل الخادم ويربط المسارات والخدمات.
2. `config/runtime.js` يقرأ إعدادات التشغيل.
3. `routes/` يحدد مسارات API وصلاحيات الوصول إليها.
4. `services/` يحتوي منطق الطلبات والتخزين والجلسات والثيمات.
5. `public/index.html` يحمّل ملفات الواجهة، وتبدأ الواجهة من `public/scripts/app.js`.

## ملفات الواجهة

| الملف | وظيفته |
| --- | --- |
| `public/scripts/core.js` | الاتصال بالخادم وأدوات الواجهة واللغة |
| `public/scripts/features/admin.js` | إعدادات لوحة الأدمن |
| `public/scripts/features/admin-shops.js` | إدارة المتاجر ونماذجها |
| `public/scripts/features/shop-branding.js` | حقول الشعار والصور ومعاينة تخطيط البطاقة |
| `public/scripts/features/theme-settings-ui.js` | مجموعات الألوان وحقول تحرير الثيم |
| `public/scripts/features/store.js` | واجهة المتجر والطلبات |
| `public/scripts/features/customer.js` | بطاقة العميل وشاشة QR |
| `public/scripts/features/chat.js` | المحادثات وتنبيهاتها |

ملفات الواجهة تشترك في نطاق المتصفح. ترتيب تحميلها موجود في `public/index.html`. عند نقل دالة، تأكد من تحميل ملفها قبل استعمالها.

## أين أعدل التصميم؟

- `public/styles/tokens.css` يحتوي قيم التصميم الأساسية.
- `public/styles/base.css` يحتوي القواعد العامة للعناصر.
- `public/styles/style.css` يحتوي تخطيط اللوحات.
- `public/styles/customer.css` يحتوي قواعد بطاقة العميل وشاشة العرض.
- `public/styles/theme-system.css` يربط قواعد العرض بإعدادات الثيم.
- `public/styles/custom-overrides.css` يحتوي تعديلات CSS اليدوية.

تؤثر قواعد CSS المتأخرة وقواعد الشاشات الصغيرة في النتيجة. افحص القاعدة الفعالة في أدوات المتصفح قبل دمج قواعد متشابهة.

## أوامر مفيدة

```sh
npm run format
npm run format:check
npm test
npm run test:browser
npm start
```

يشغّل `format` تنسيق الملفات. يفحص `format:check` التنسيق دون تعديلها. شغّل الاختبارات قبل نشر التغييرات.

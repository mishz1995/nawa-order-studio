# دليل التطوير للمبتدئ

## قبل التغيير

خذ فرعًا أو نسخة احتياطية، وحدد هل التغيير في الواجهة أم API أم البيانات أم الثيم. لا تستخدم أسرارًا حقيقية في الاختبار.

## أماكن التعديل

- بدء الواجهة والتوجيه: `public/scripts/app.js`. الأدوات المشتركة في `public/scripts/core.js` والصفحات في `public/scripts/features/`.
- مسارات API في `routes/`، والمنطق في `services/`. يركب `server.js` هذه الوحدات.
- القيم المرئية: `public/scripts/theme-system.js` و`public/styles/tokens.css`.
- الثيمات الأربعة الثابتة: `public/scripts/theme-system.js`؛ يحددها الأدمن لكل متجر.
- بطاقة العميل: `public/styles/customer.css` مع إعدادات الثيم.
- تخصيص CSS: `public/styles/custom-overrides.css`.
- إشعارات Push: `services/order-service.js` و`public/sw.js`.

## طريقة البحث والتجربة

- ابحث بـ `rg` عن اسم الدالة أو مسار API.
- اقرأ تعليق القسم أعلى المكان قبل تغييره.
- لا تعتمد على إخفاء الأزرار كحماية؛ أضف الفحص للخادم.
- لا تغيّر بنية البيانات دون تحديث التطبيع والترحيل.
- لا تضف حزمة تشغيل بلا حاجة واضحة.
- افحص الصياغة عبر `node --check server.js` و`node --check public/scripts/app.js`.
- شغّل `npm test` لاختبارات الخدمات والتكامل. لتجربة المتصفح شغّل `npm run test:browser` مع Node 22 أو أحدث ومتصفح Chromium.
- استخدم مجلد بيانات وحسابات اصطناعية منفصلة عن `data/`.
- راجع `git diff` وتأكد من عدم تضمين `.env` أو البيانات قبل النشر.

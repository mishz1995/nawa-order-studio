# مرجع API

لم تتغير عناوين المسارات في مرحلة الفصل. توجد التعريفات الحالية في routes، ويحتفظ API_AUDIT_INVENTORY.md بأرقام أسطر النسخة السابقة.

المسارات التالية تستخدم Cookie الجلسة. عمليات POST/PATCH/DELETE تتحقق من Origin. `:id` جزء متغير من عنوان المسار.

## عامة

| الطريقة | المسار                             | الغرض                         |
| ------- | ---------------------------------- | ----------------------------- |
| GET     | `/healthz`                         | فحص الخدمة.                   |
| GET     | `/api/public/settings`             | هوية المنصة والنصوص العامة.   |
| GET     | `/api/public/manifest.webmanifest` | manifest ديناميكي.            |
| GET     | `/api/public/fonts/:id`            | خط مخصص.                      |
| GET     | `/api/public/push-key`             | مفتاح Push العام.             |
| GET     | `/api/public/screen/:slug`         | شاشة المتجر والطلب النشط.     |
| GET     | `/scan/:id`                        | تسجيل مسح QR ثم توجيه العميل. |
| GET     | `/api/public/orders/:id`           | بطاقة طلب بعد المسح.          |
| GET     | `/api/public/orders/:id/artwork`   | أصول البطاقة.                 |
| POST    | `/api/public/orders/:id/push`      | تسجيل اشتراك الإشعار.         |

مسارات CSS القديمة تعيد 410.

## الدخول

`POST /api/auth/login`, `POST /api/auth/verify-2fa`, `POST /api/auth/logout`, `GET /api/auth/me`.

## الأدمن (تتطلب جلسة ودور admin)

- المتاجر: `GET|POST /api/admin/shops`, `PATCH|DELETE /api/admin/shops/:id`.
- أصناف وطلبات متجر: المسارات تحت `/api/admin/shops/:id/items` و`/orders`.
- المحادثة: `GET /api/admin/chat/inbox` و`/api/admin/shops/:id/chat`.
- الإعدادات: `GET|PATCH /api/admin/settings`.
- الثيمات الثابتة: `GET /api/admin/store-themes` يعرض النماذج الأربعة لاختيارها عند إنشاء متجر أو تعديله. مسارات المحرر القديم وإنشاء الثيمات والخطوط المخصصة تعيد `410`.
- كلمة المرور و2FA: `POST /api/admin/password`, `/api/admin/2fa/setup`, `/enable`, `/disable`.

## المتجر (تتطلب جلسة متجر نشطة)

`GET /api/shop/orders`, `POST /api/shop/orders`, `PATCH /api/shop/orders/:id`, `DELETE /api/shop/orders/completed`; قائمة الأصناف تحت `/api/shop/items`; الإعدادات `GET /api/shop/config` و`PATCH /api/shop/settings`; المحادثة `GET|POST /api/shop/chat`.

الاستجابات التفصيلية ورسائل الأخطاء معرفة قرب كل مسار في `server.js`. 401 يعني جلسة مفقودة، 403 صلاحية مرفوضة، 404 سجل غير موجود أو خارج نطاق المتجر، 429 تجاوز الحد.

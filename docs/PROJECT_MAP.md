# خريطة مشروع STEP

## نطاق المراجعة

الأساس Git عند 85cdedd بتاريخ 2026-12-22، مع تعديلين محليين سابقين على index.html وcustomer.js. بعد التدقيق فُصلت المسارات والخدمات وملفات الواجهة كما في الجدول. لم نفك تشفير بيانات المتاجر أو نقرأ قيم الأسرار. لا تدخل مكتبات node_modules أو بيانات التشغيل في خريطة المصدر.

## نقطة التشغيل

يشغّل npm start ملف server.js. يقرأ config/runtime.js متغيرات البيئة، ثم يحمّل الخادم التخزين المشفر ويهيئه. يقدم Express ملفات public ومسارات API. تحمّل index.html ملفات الأنماط والبرامج، ويختار app.js الواجهة حسب الجلسة والمسار. تستخدم واجهات العميل والعرض customer.js، وتشارك الواجهات theme-system.js في تفسير الثيم.

## الملفات

| المسار | الوظيفة والارتباط |
|---|---|
| server.js | نقطة تركيب Express والوسائط والخدمات وتسجيل المسارات وتشغيل الخادم. |
| routes/auth.js | مسارات المصادقة والجلسة. |
| routes/admin.js | مسارات إدارة المنصة والمتاجر والثيمات. |
| routes/shop.js | مسارات المتجر والطلبات والأصناف والمحادثات. |
| routes/public.js | مسارات العرض العامة وQR وبطاقة العميل وPush. |
| services/encrypted-storage.js | حفظ الحالة المشفرة وتحميلها. |
| services/session-stores.js | مخازن الجلسات المشفرة المحلية والبعيدة. |
| services/credentials.js | اشتقاق كلمات المرور والتحقق من TOTP. |
| services/access-control.js | وسائط فحص الجلسة ودور المستخدم والمتجر. |
| services/validation.js | التحقق من النصوص والصور وروابط Google وتواريخ الاشتراك. |
| services/shop-data.js | تشكيل بيانات المتجر والطلب وإدارة الأصناف. |
| services/theme-settings.js | التحقق من الثيم والخطوط وحل إعدادات العرض. |
| services/branding.js | الهوية الافتراضية والهوية العامة. |
| services/normalize-data.js | تهيئة البيانات القديمة عند الإقلاع. |
| services/order-service.js | إنشاء الطلب وتحديث الحالة وإرسال Push. |
| services/chat-service.js | قراءة المحادثات وإرسالها وتنظيف الرسائل المقروءة. |
| config/runtime.js | قراءة البيئة والتحقق منها قبل التشغيل. |
| package.json | أوامر التشغيل والاعتماديات وإصدار Node. |
| package-lock.json | تثبيت إصدارات الاعتماديات الفعلية عبر npm ci. |
| .env.example | أسماء إعدادات البيئة دون قيم إنتاج حقيقية. |
| .gitignore | استبعاد الأسرار وبيانات التشغيل والسجلات والمكتبات. |
| .prettierrc.json | تنسيق المصدر. |
| .vscode/launch.json | إعداد تشغيل المصحح في VS Code. |
| .vscode/settings.json | إعدادات المحرر للمشروع. |
| render.yaml | تعريف خدمة Render ومتغيراتها المطلوبة. |
| README.md | مدخل التشغيل العام. |
| دليل-المشروع.md | دليل عربي سابق للمشروع. |
| public/index.html | قالب HTML وتحميل الأنماط والبرامج. |
| public/scripts/app.js | بدء الواجهة وتوجيه المستخدم إلى الصفحة المناسبة. |
| public/scripts/core.js | اللغة وعميل API وتطبيق الثيم والأدوات المشتركة. |
| public/scripts/features/shell.js | القائمة والهوية وتسجيل الدخول. |
| public/scripts/features/chat.js | نافذة المحادثة وتنبيهاتها. |
| public/scripts/features/admin.js | لوحة الأدمن وإعدادات النظام. |
| public/scripts/features/admin-shops.js | إدارة المتاجر وتخصيصها من الأدمن. |
| public/scripts/features/catalog.js | إدارة أصناف المتجر. |
| public/scripts/features/store.js | مساحة المتجر والكاشير وإنشاء الطلبات. |
| tests/unit/services.test.js | اختبارات الخدمات والتشفير والجلسات المحلية. |
| tests/integration/smoke.test.js | اختبار HTTP معزول لرحلة الطلب والعزل. |
| tests/browser/smoke.js | اختبار متصفح اختياري للأدمن والمتجر وبطاقة العميل. |
| public/scripts/features/customer.js | بطاقة العميل وشاشة العرض وQR والصوت وتسجيل Push. |
| public/scripts/theme-system.js | تعريف الثيمات والرموز والتحقق من تخصيصات التصميم. |
| public/scripts/icons.js | رسومات SVG مشتركة للواجهات. |
| public/sw.js | استقبال Push وفتح صفحة الطلب عند الضغط على الإشعار. |
| public/styles/style.css | نقطة تجميع الأنماط الأساسية. |
| public/styles/base.css | قواعد العرض الأساسية والمكونات العامة. |
| public/styles/tokens.css | قيم تصميم مشتركة وألوان وخطوط. |
| public/styles/feature.css | أنماط ميزات لوحات العمل. |
| public/styles/interaction.css | أنماط التفاعل والنوافذ. |
| public/styles/customer.css | شكل بطاقة العميل وشاشة العرض. |
| public/styles/theme-system.css | ربط متغيرات الثيم بالمكونات. |
| public/styles/custom-overrides.css | تجاوزات تصميم إضافية تحتاج مراجعة أولوية CSS عند التعديل. |
| public/assets/stap/app-icon-light.svg وapp-icon-dark.svg | أيقونتا التطبيق للوضعين. |
| public/assets/stap/logo-light.svg وlogo-dark.svg | شعارا الهوية للوضعين. |
| public/assets/stap/product-placeholder.svg | صورة بديلة للصنف. |
| public/icon.svg | أيقونة عامة تستخدمها خدمة الإشعارات. |
| public/sounds/glass.mp3 | ملف صوت الجاهزية. |
| public/fonts/thmanyah/*.woff2 | عائلات Thmanyah Sans وSerif Display وSerif Text، لكل منها الأوزان light وregular وmedium وbold وblack. |
| docs/PROJECT_OVERVIEW.md | تعريف سابق بالمشروع. |
| docs/FILE_MAP.md | خريطة ملفات سابقة. |
| docs/ARCHITECTURE.md | شرح البنية. |
| docs/DATA_FLOW.md | شرح تدفق البيانات. |
| docs/API_REFERENCE.md | مرجع مسارات API السابق. |
| docs/API_AUDIT_INVENTORY.md | جرد المسارات وحواجز الصلاحية وملاحظات المراجعة. |
| docs/THEME_SYSTEM.md | شرح الثيمات. |
| docs/SECURITY.md | شرح الأمان السابق. |
| docs/DEVELOPMENT_GUIDE.md | دليل التطوير السابق. |
| docs/TROUBLESHOOTING.md | حلول أعطال التشغيل. |
| docs/مرجع-تعديل-سريع.md | مرجع تعديل الواجهة. |
| docs/AUDIT_REPORT.md وDATABASE.md وCHANGELOG.md | نتائج المراجعات السابقة وتوثيق التخزين وسجل التغييرات. |
| docs/SECURITY_REPORT.md وDEVELOPMENT_PLAN.md وTEST_REPORT.md وDEPLOYMENT_GUIDE.md وRELEASE_CHECKLIST.md | مخرجات التدقيق الحالي وخطة الجاهزية. |
| docs/PROJECT_MAP.md | خريطة هذا التدقيق. |

## ما لا يدخل Git

ملف .env وبيانات data بما فيها الملفات المشفرة والجلسات والنسخ المحلية وسجلات التشغيل وnode_modules. قد تختلف محتويات هذه المسارات بين البيئات. لا تحذفها اعتمادًا على الخريطة.

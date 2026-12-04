/**
 * واجهة محرر الثيمات للأدمن.
 * تتعامل مع واجهات /api/admin/theme-builder، وتعرض معاينة محلية للمسودة
 * قبل أن ينشر الأدمن الإعدادات على المنصة أو متجر محدد.
 */
(function () {
  const labels = {
    name: "اسم الثيم",
    appearance: "نمط العرض",
    light: "الوضع الفاتح",
    dark: "الوضع الداكن",
    colors: "الألوان",
    background: "الخلفية",
    backgroundSubtle: "خلفية ثانوية",
    text: "النص",
    textSecondary: "النص الثانوي",
    muted: "النص الخافت",
    accent: "اللون الرئيسي",
    accentText: "النص فوق اللون الرئيسي",
    card: "البطاقات",
    panel: "اللوحة الداكنة",
    panelText: "نص اللوحة",
    sidebar: "الشريط الجانبي",
    sidebarText: "نص الشريط",
    border: "الحدود",
    success: "النجاح",
    warning: "تحذير",
    error: "خطأ",
    info: "معلومة",
    typography: "الخطوط والنص",
    bodyFont: "خط النص",
    headingFont: "خط العناوين",
    numberFont: "خط الأرقام",
    bodySize: "حجم النص",
    headingSize: "حجم العنوان",
    bodyWeight: "وزن النص",
    headingWeight: "وزن العنوان",
    lineHeight: "ارتفاع السطر",
    letterSpacing: "تباعد الحروف",
    textAlign: "محاذاة النص",
    layout: "تخطيط الصفحة",
    sidebarPosition: "موضع القائمة",
    sidebarWidth: "عرض القائمة",
    contentWidth: "عرض المحتوى",
    columns: "عدد الأعمدة",
    headerHeight: "ارتفاع الرأس",
    sectionGap: "المسافة بين الأقسام",
    cardGap: "المسافة بين البطاقات",
    tabletColumns: "أعمدة الآيباد",
    mobileColumns: "أعمدة الجوال",
    tabletContentWidth: "عرض محتوى الآيباد",
    mobileContentWidth: "عرض محتوى الجوال",
    showLogo: "إظهار الشعار",
    showStoreName: "إظهار اسم المتجر",
    showPoweredBy: "إظهار عبارة Stap أسفل الصفحة",
    components: "المكونات",
    button: "الأزرار",
    card: "البطاقات",
    input: "حقول الإدخال",
    sidebar: "القائمة الجانبية",
    table: "الجداول",
    modal: "النوافذ المنبثقة",
    notification: "الإشعارات",
    orderStatus: "حالة الطلب",
    progress: "مؤشر التقدم",
    banner: "البانر",
    qr: "رمز QR",
    radius: "استدارة الحواف",
    height: "الارتفاع",
    paddingX: "الحشو الأفقي",
    paddingY: "الحشو العمودي",
    padding: "الحشو الداخلي",
    borderWidth: "سماكة الحدود",
    fontSize: "حجم الخط",
    shadow: "الظل",
    itemRadius: "استدارة عناصر القائمة",
    itemHeight: "ارتفاع عناصر القائمة",
    rowHeight: "ارتفاع الصف",
    density: "كثافة الجدول",
    width: "العرض",
    widthPercent: "عرض العنصر بالنسبة للقسم",
    xPercent: "الموضع الأفقي داخل البطاقة",
    yPercent: "الموضع العمودي داخل البطاقة",
    marginTop: "مسافة أعلى العنصر",
    align: "محاذاة النص",
    textColor: "لون النص",
    backgroundColor: "لون خلفية العنصر",
    markSize: "حجم المؤشر",
    rowGap: "المسافة بين الخطوات",
    lineWidth: "سماكة الخط",
    overlay: "تعتيم الصورة",
    size: "مقاس رمز QR",
    background: "الخلفية",
    motion: "الحركة",
    enabled: "تفعيل الحركة",
    durationMs: "مدة الحركة (ms)",
    entry: "حركة الظهور",
    status: "تغيير الحالة",
    qr: "حركة رمز QR",
    assets: "الهوية والصور",
    logoLight: "شعار الوضع الفاتح",
    logoDark: "شعار الوضع الداكن",
    storeIcon: "أيقونة المتجر",
    favicon: "Favicon",
    background: "صورة الخلفية",
    banner: "صورة البانر",
  };
  Object.assign(labels, {
    sidebarActive: "خلفية العنصر المحدد",
    sidebarActiveText: "نص العنصر المحدد",
    cardBackground: "صورة خلفية البطاقة",
    customerCardRadius: "تقويس بطاقة العميل",
    customerCardPadding: "الحشو الداخلي للبطاقة",
    templateEnabled: "تفعيل قالب الصورة الكامل",
    templateImage: "صورة قالب البطاقة الكامل",
    elements: "عناصر البطاقة",
    visible: "إظهار العنصر للعميل",
    zone: "القسم الذي يظهر فيه العنصر",
    order: "ترتيب العنصر داخل القسم",
    brand: "اسم المتجر وشريط اللغة",
    status: "حالة الطلب الحالية",
    progress: "مراحل الطلب",
    notifications: "زر إشعارات الجاهزية",
    sound: "زر صوت الجاهزية",
    completion: "رسالة الشكر والتقييم",
    notificationButton: "زر إشعارات الجاهزية نفسه",
    notificationHint: "نص مساعدة الإشعارات",
    soundButton: "زر الصوت نفسه",
    soundHint: "نص مساعدة الصوت",
    completionMark: "علامة اكتمال الطلب",
    completionTitle: "عنوان الشكر",
    reviewPrompt: "رسالة طلب التقييم",
    reviewButton: "زر التقييم على Google Maps",
    orderNumber: "رقم الطلب",
    customerName: "اسم العميل",
    logo: "شعار المتجر",
    divider: "الفاصل",
    item: "تفاصيل الأصناف",
    prepTime: "مدة التحضير",
  });
  const enums = {
    appearance: ["light", "dark", "system"],
    sidebarPosition: ["right", "left", "bottom"],
    textAlign: ["start", "center", "end"],
    zone: ["status", "details"],
    order: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
    shadow: ["none", "soft", "medium"],
    density: ["compact", "normal", "comfortable"],
    entry: ["none", "fade", "fade-up", "slide"],
    status: ["none", "fade", "slide"],
    qr: ["none", "fade", "scale"],
    bodyFont: [
      "thmanyah-sans",
      "thmanyah-serif-text",
      "system",
      "sans",
      "serif",
      "rounded",
      "mono",
    ],
    headingFont: [
      "thmanyah-serif-display",
      "thmanyah-sans",
      "thmanyah-serif-text",
      "system",
      "sans",
      "serif",
      "rounded",
      "mono",
    ],
    numberFont: [
      "thmanyah-sans",
      "thmanyah-serif-text",
      "system",
      "sans",
      "serif",
      "rounded",
      "mono",
    ],
  };
  const enumLabels = {
    appearance: { light: "فاتح دائمًا", dark: "داكن دائمًا", system: "حسب إعداد الجهاز" },
    sidebarPosition: { right: "يمين الصفحة", left: "يسار الصفحة", bottom: "أسفل الشاشة" },
    textAlign: { start: "بداية السطر", center: "الوسط", end: "نهاية السطر" },
    zone: { status: "قسم حالة الطلب", details: "قسم تفاصيل الطلب" },
    shadow: { none: "بدون ظل", soft: "ظل خفيف", medium: "ظل واضح" },
    density: { compact: "مضغوط", normal: "عادي", comfortable: "واسع" },
    entry: { none: "بدون حركة", fade: "ظهور تدريجي", "fade-up": "ظهور من الأسفل", slide: "انزلاق" },
    status: { none: "بدون حركة", fade: "تلاشي", slide: "انزلاق" },
    qr: { none: "بدون حركة", fade: "تلاشي", scale: "تكبير تدريجي" },
    order: Object.fromEntries(
      ["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((value, index) => [
        value,
        `الموضع ${index + 1}`,
      ]),
    ),
  };
  const componentTitles = {
    button: "الأزرار",
    card: "بطاقات المحتوى",
    input: "حقول الإدخال",
    sidebar: "القائمة الجانبية",
    table: "الجداول",
    modal: "النوافذ المنبثقة",
    notification: "التنبيهات",
    orderStatus: "شارة حالة الطلب",
    progress: "مراحل تقدم الطلب",
    banner: "بانر المتجر",
    qr: "رمز QR",
  };
  const componentHints = {
    button: "شكل الأزرار وأحجامها داخل هذه الوجهة.",
    card: "شكل بطاقات المحتوى العامة. إعداد عناصر بطاقة العميل موجود في محرر البطاقة أعلاه.",
    input: "مظهر حقول الكتابة والإدخال.",
    sidebar: "حجم عناصر القائمة الجانبية واستدارتها.",
    table: "ارتفاع صفوف الجداول وكثافة عرضها.",
    modal: "عرض النافذة المنبثقة واستدارة زواياها.",
    notification: "شكل صناديق التنبيه داخل الواجهة.",
    orderStatus: "مظهر شارة الحالة التي توضّح مرحلة الطلب.",
    progress: "حجم دوائر وخطوات متابعة حالة الطلب.",
    banner: "حجم بانر المتجر وتعتيم صورته ومحاذاة نصه.",
    qr: "مقاس رمز QR وحواف وخلفية المساحة المحيطة به.",
  };
  const groupHints = {
    colors: "ألوان هذه الوجهة؛ تتغير حسب اختيار الوضع الفاتح أو الداكن أعلاه.",
    typography: "الخطوط وأحجام النصوص والأوزان المستخدمة في هذه الوجهة.",
    layout: "عرض المحتوى ومكان القائمة وتوزيع الأعمدة والمسافات.",
    components: "افتح مجموعة المكوّن المطلوب. كل مجموعة تغيّر شكله داخل الوجهة الحالية فقط.",
    motion: "تأثيرات الحركة عند فتح الصفحة أو تغير الحالة أو رمز QR.",
    assets: "الصور والشعارات المستخدمة داخل الوجهة الحالية.",
  };
  const contextualLabels = {
    "colors.background": "لون خلفية الصفحة",
    "colors.backgroundSubtle": "لون الخلفية الثانوية",
    "colors.card": "لون البطاقات",
    "colors.panel": "لون اللوحة الداكنة",
    "colors.panelText": "لون النص فوق اللوحة الداكنة",
    "colors.sidebar": "لون خلفية القائمة الجانبية",
    "colors.sidebarText": "لون نص القائمة الجانبية",
    "colors.sidebarActive": "لون خلفية الخيار المحدد",
    "colors.sidebarActiveText": "لون نص الخيار المحدد",
    "assets.background": "صورة خلفية الصفحة",
    "assets.banner": "صورة البانر",
    "assets.cardBackground": "صورة خلفية البطاقات",
    "assets.storeIcon": "أيقونة المتجر",
    "assets.favicon": "أيقونة الموقع في المتصفح",
    "components.qr.background": "لون خلفية رمز QR",
    "components.banner.overlay": "نسبة تعتيم الصورة المرفوعة",
    "components.banner.height": "ارتفاع البانر",
    "components.qr.size": "عرض وارتفاع رمز QR",
    "motion.status": "حركة تبديل حالة الطلب",
    "motion.qr": "حركة تبديل رمز QR",
    "layout.responsive.tabletColumns": "عدد أعمدة المحتوى على الآيباد",
    "layout.responsive.mobileColumns": "عدد أعمدة المحتوى على الجوال",
    "layout.responsive.tabletContentWidth": "أقصى عرض للمحتوى على الآيباد",
    "layout.responsive.mobileContentWidth": "أقصى عرض للمحتوى على الجوال",
  };
  const fieldUnits = {
    bodySize: "px", headingSize: "px", letterSpacing: "px",
    sidebarWidth: "px", contentWidth: "px", headerHeight: "px",
    sectionGap: "px", cardGap: "px", radius: "px", height: "px",
    paddingX: "px", paddingY: "px", padding: "px", borderWidth: "px",
    fontSize: "px", itemRadius: "px", itemHeight: "px", rowHeight: "px",
    width: "px", markSize: "px", rowGap: "px", lineWidth: "px",
    size: "px", customerCardRadius: "px", customerCardPadding: "px",
    tabletContentWidth: "px", mobileContentWidth: "px",
    overlay: "%", durationMs: "مللي ثانية",
    columns: "أعمدة", tabletColumns: "أعمدة", mobileColumns: "أعمدة",
  };
  const fontNames = {
    "thmanyah-sans": "Thmanyah Sans",
    "thmanyah-serif-display": "Thmanyah Serif Display",
    "thmanyah-serif-text": "Thmanyah Serif Text",
    system: "خط النظام",
    sans: "Sans",
    serif: "Serif",
    rounded: "Rounded",
    mono: "Mono",
  };
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const json = (value) => JSON.stringify(value);
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const pathRead = (object, path) =>
    path.reduce((value, key) => value?.[key], object);
  const pathWrite = (object, path, value) => {
    let node = object;
    for (const key of path.slice(0, -1)) node = node[key] ?? (node[key] = {});
    node[path.at(-1)] = value;
  };
  const pathDelete = (object, path) => {
    const parents = [];
    let node = object;
    for (const key of path.slice(0, -1)) {
      if (!node || typeof node !== "object") return;
      parents.push([node, key]);
      node = node[key];
    }
    if (!node || typeof node !== "object") return;
    delete node[path.at(-1)];
    for (const [parent, key] of parents.reverse()) {
      if (Object.keys(parent[key] || {}).length) break;
      delete parent[key];
    }
  };
  const idLabel = (id, rows) => rows.find(([value]) => value === id)?.[1] || id;

  // يفتح المحرر، يحمّل الوجهة المختارة، ويربط أزرار الحفظ والاستيراد والنشر.
  window.openThemeBuilder = async function (user, options = {}) {
    // تسمح روابط الإدارة بفتح بطاقة متجر محدد مباشرة، مع إبقاء صفحة الثيمات العامة كما هي.
    let target = options.target || "default",
      shopId = options.shopId || "",
      surface = options.surface || "all",
      component = "all",
      mode = "light",
      device = "desktop",
      cardPreviewState = "queued",
      selectedCardElement = "brand",
      draft,
      catalog = [],
      selectedSavedThemeId = "",
      shops = [],
      versions = [],
      fonts = [];
    const view = document.getElementById("view");
    // قراءة إعداد الوجهة من API مع فصل مسودات المنصة والمتجر والثيمات.
    const fetchTarget = async () => {
      const query = new URLSearchParams({
        target,
        ...(target === "shop" ? { shopId } : {}),
      });
      const data = await window.api(`/api/admin/theme-builder?${query}`);
      const shopData = await window.api("/api/admin/shops");
      draft = clone(data.config);
      const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)")
        .matches;
      mode =
        draft.appearance === "dark" ||
        (draft.appearance !== "light" && prefersDark)
          ? "dark"
          : "light";
      catalog = data.themes;
      if (!catalog.some((item) => item.id === selectedSavedThemeId))
        selectedSavedThemeId =
          catalog.find((item) => item.isDefault)?.id || catalog[0]?.id || "";
      shops = shopData.shops || data.shops;
      versions = data.versions || [];
      fonts = data.fonts || [];
      render();
    };
    const surfaceRows = [
      ["all", "كل الواجهات"],
      ...window.ThemeSystem.SURFACES,
    ];
    const components = window.ThemeSystem.COMPONENTS;
    const fontChoices = [
      ["system", "خط النظام"],
      ["sans", "Sans"],
      ["serif", "Serif"],
      ["rounded", "Rounded"],
      ["mono", "Mono"],
      ["thmanyah-sans", "Thmanyah Sans"],
      ["thmanyah-serif-display", "Thmanyah Serif Display"],
      ["thmanyah-serif-text", "Thmanyah Serif Text"],
    ];
    const modeConfig = () => draft.modes[mode];
    const activeLayer = () => {
      if (surface === "all") return modeConfig();
      if (component === "all")
        return ((draft.surfaces[surface] ??= {})[mode] ??= {});
      const bySurface = (draft.components[surface] ??= {}),
        byComponent = (bySurface[component] ??= {});
      return (byComponent[mode] ??= {});
    };
    function makeFields(value, path = []) {
      if (value && typeof value === "object" && !Array.isArray(value)) {
        const children = Object.entries(value)
          .map(([key, child]) => makeFields(child, [...path, key]))
          .join("");
        return path.at(-1) === "responsive"
          ? `<fieldset class="theme-inline-field-group"><legend>تخصيص حسب حجم الشاشة</legend><p>هذه القيم تضبط توزيع المحتوى على الآيباد والجوال بشكل مستقل.</p>${children}</fieldset>`
          : `<div class="theme-field-grid">${children}</div>`;
      }
      const key = path.at(-1),
        full = path.join("."),
        label =
          contextualLabels[full] ||
          (component === "qr" && key === "background"
            ? "لون خلفية المساحة حول رمز QR"
            : component === "banner" && key === "height"
              ? "ارتفاع البانر"
              : labels[key] || key),
        unit = fieldUnits[key] || (key.endsWith("Percent") ? "٪" : ""),
        hint =
          key === "bodyFont" || key === "headingFont" || key === "numberFont"
            ? "يتغير هذا الخط في الوجهة المحددة فقط."
            : key === "bodySize" || key === "headingSize"
              ? "القيمة بالبكسل (px)."
              : key === "bodyWeight" || key === "headingWeight"
                ? "سماكة الخط: 100 خفيف جدًا، و900 عريض جدًا."
                : key === "lineHeight"
                  ? "نسبة ارتفاع السطر إلى حجم الخط؛ مثل 1.5 تعني سطرًا ونصفًا."
                  : key === "columns" || key === "tabletColumns" || key === "mobileColumns"
                    ? "عدد الأعمدة التي توزّع عليها البطاقات في هذا المقاس."
              : key === "sidebarPosition"
                ? "حدد جهة ظهور القائمة على الشاشات الكبيرة."
                : key === "overlay"
                  ? "0% صورة واضحة، و100% تعتيم كامل."
                  : key === "durationMs"
                    ? "مدة الحركة بالمللي ثانية؛ القيمة الأقل أسرع."
                    : key === "enabled" && path.includes("motion")
                      ? "إيقافه يعطّل الحركات في هذه الوجهة."
                      : key === "width" && path.includes("modal")
                        ? "أقصى عرض للنافذة على الشاشة الكبيرة."
                        : key === "background" && path.includes("assets")
                          ? "صورة خلفية للوجهة الحالية؛ اتركها فارغة لاستخدام لون الثيم."
                          : "";
      const help = hint ? `<small class="theme-control-hint">${hint}</small>` : "";
      const reset = `<button class="theme-property-reset" type="button" data-reset-path="${esc(full)}" title="إعادة الخاصية للافتراضي" aria-label="إعادة ${esc(label)} للافتراضي">${window.StepIcons.svg("refresh",16)}</button>`;
      if (typeof value === "boolean")
        return `<label class="theme-control theme-check"><span>${esc(label)}${reset}</span><input type="checkbox" data-config-path="${esc(full)}" ${value ? "checked" : ""}>${help}</label>`;
      if (typeof value === "number") {
        const limits =
          key === "height" &&
          (component === "banner" || path.includes("banner"))
            ? [120, 1200]
            : window.ThemeSystem.numericLimits[key] || [0, 100];
        return `<label class="theme-control"><span>${esc(label)} <output data-unit="${esc(unit)}">${esc(value)}${unit ? ` ${unit}` : ""}</output>${reset}</span><input type="range" data-config-path="${esc(full)}" min="${limits[0]}" max="${limits[1]}" step="${["lineHeight"].includes(key) ? ".05" : ["letterSpacing"].includes(key) ? ".25" : "1"}" value="${value}">${help}</label>`;
      }
      if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value))
        return `<label class="theme-control"><span>${esc(label)}${reset}</span><span class="theme-color-value"><input type="color" data-config-path="${esc(full)}" value="${value}"><code>${esc(value)}</code></span>${help}</label>`;
      if (enums[key])
        return `<label class="theme-control"><span>${esc(label)}${reset}</span><select class="input" data-config-path="${esc(full)}">${enums[key].map((item) => `<option value="${esc(item)}" ${item === value ? "selected" : ""}>${esc(enumLabels[key]?.[item] || fontNames[item] || item)}</option>`).join("")}</select>${help}</label>`;
      if (
        /^data:image\//.test(value) ||
        key === "storeIcon" ||
        key === "favicon" ||
        (key === "background" && path.includes("assets")) ||
        key === "banner" ||
        key === "cardBackground" ||
        key === "templateImage"
      )
        return `<label class="theme-control"><span>${esc(label)}${reset}</span><input type="file" accept="image/png,image/jpeg,image/webp" data-image-path="${esc(full)}"><small>${value ? "تم رفع صورة · اختر ملفًا لاستبدالها" : "لم تُرفع صورة · اختر ملفًا للرفع"}</small><small class="theme-control-hint">PNG أو JPEG أو WebP · الحد الأقصى 1.5 ميغابايت.</small>${help}</label>`;
      return `<label class="theme-control"><span>${esc(label)}${reset}</span><input class="input" data-config-path="${esc(full)}" value="${esc(value)}" maxlength="80">${help}</label>`;
    }
    const controlsFor = () => {
      const val = activeLayer();
      const inherited =
        surface === "all"
          ? {}
          : component === "all"
            ? modeConfig()
            : modeConfig().components?.[component] || {};
      const displayValue = window.ThemeSystem.merge(inherited, val);
      if (surface === "customerCard" && component === "all") {
        const allowedCardComponents = ["card", "button", "orderStatus", "progress"];
        displayValue.components = Object.fromEntries(
          allowedCardComponents
            .filter((id) => displayValue.components?.[id])
            .map((id) => [id, displayValue.components[id]]),
        );
        delete displayValue.layout;
        delete displayValue.motion;
        delete displayValue.components?.card?.elements;
        delete displayValue.components?.card?.templateEnabled;
        delete displayValue.components?.card?.templateImage;
      }
      if (component === "all" && surface !== "customerCard") {
        delete displayValue.components?.card?.elements;
        delete displayValue.components?.card?.templateEnabled;
        delete displayValue.components?.card?.templateImage;
      }
      if (component === "card") {
        delete displayValue.elements;
        delete displayValue.templateEnabled;
        delete displayValue.templateImage;
      }
      if (component !== "all") {
        const title = componentTitles[component] || labels[component] || component;
        return `<details class="theme-group theme-component-settings" open><summary>إعدادات ${esc(title)}</summary><p class="theme-group-help">${esc(componentHints[component] || "تتحكم هذه القيم في شكل المكوّن ضمن الوجهة والوضع المحددين.")}</p>${makeFields(displayValue)}</details>`;
      }
      const fields = Object.entries(displayValue)
        .filter(([key]) => key !== "assets")
        .map(
          ([key, value]) => {
            const contents =
              key === "components"
                ? Object.entries(value || {})
                    .map(
                      ([id, componentValue]) =>
                        `<details class="theme-subgroup"><summary>${esc(componentTitles[id] || labels[id] || id)}<small>${esc(componentHints[id] || "إعدادات هذا المكوّن في الوجهة المحددة.")}</small></summary>${makeFields(componentValue, [key, id])}</details>`,
                    )
                    .join("")
                : makeFields(value, [key]);
            const title = key === "components" && surface === "customerCard"
              ? "إعدادات المظهر العامة للمكونات"
              : labels[key] || key;
            const open = surface !== "customerCard" || key === "components";
            return `<details class="theme-group" ${open ? "open" : ""}><summary>${esc(title)}</summary>${groupHints[key] ? `<p class="theme-group-help">${esc(groupHints[key])}</p>` : ""}${contents}</details>`;
          },
        )
        .join("");
      const themeAssets = displayValue.assets
        ? { ...displayValue.assets }
        : null;
      if (themeAssets) {
        delete themeAssets.logoLight;
        delete themeAssets.logoDark;
      }
      const assetFields =
        themeAssets && Object.keys(themeAssets).length
          ? `<details class="theme-group" open><summary>صور الثيم والأيقونات</summary><p class="theme-group-help">${groupHints.assets}</p>${makeFields(themeAssets, ["assets"])}</details>`
          : "";
      return fields + assetFields;
    };
    const cardLayoutPath = [
      "surfaces",
      "customerCard",
      mode,
      "components",
      "card",
      "elements",
    ];
    const cardThemeSettings = () => {
      const layerPath = ["surfaces", "customerCard", mode];
      let layer = pathRead(draft, layerPath);
      if (!layer) pathWrite(draft, layerPath, (layer = {}));
      layer.components ??= {};
      layer.components.card ??= {};
      return layer.components.card;
    };
    const cardLayoutDefaults = () =>
      window.ThemeSystem.DEFAULT_MODE.components.card.elements;
    const cardLayout = () => {
      const layerPath = ["surfaces", "customerCard", mode];
      let layer = pathRead(draft, layerPath);
      if (!layer) pathWrite(draft, layerPath, (layer = {}));
      layer.components ??= {};
      layer.components.card ??= {};
      let value = pathRead(draft, cardLayoutPath);
      if (!value) {
        value = clone(cardLayoutDefaults());
        pathWrite(draft, cardLayoutPath, value);
      }
      for (const [key, defaults] of Object.entries(cardLayoutDefaults()))
        value[key] = { ...clone(defaults), ...(value[key] || {}) };
      return value;
    };
    const cardElementNames = [
      "brand",
      "status",
      "progress",
      "notifications",
      "sound",
      "completion",
      "orderNumber",
      "customerName",
      "logo",
      "divider",
      "item",
      "prepTime",
      "notificationButton",
      "notificationHint",
      "soundButton",
      "soundHint",
      "completionMark",
      "completionTitle",
      "reviewPrompt",
      "reviewButton",
    ];
    const templateGroupElements = ["notifications", "sound", "completion"];
    const cardTemplateOn = () => {
      const settings = cardThemeSettings();
      return Boolean(settings.templateEnabled && settings.templateImage);
    };
    const editableCardElementNames = () => cardTemplateOn()
      ? cardElementNames.filter((id) => !templateGroupElements.includes(id))
      : cardElementNames;
    const cardLayoutControls = () => {
      const settings = cardThemeSettings();
      return `<section class="theme-card-layout"><div class="theme-card-layout-head"><div><h3>محرر بطاقة العميل</h3><p>نموذج 09 هو الافتراضي. فعّل قالب الصورة لرفع التصميم كاملًا، ثم اسحب العناصر والأزرار فوق القالب وعدّل إحداثياتها بدقة.</p></div><div class="theme-card-layout-json"><button class="mini-button" type="button" id="cardLayoutExport">تصدير JSON</button><label class="mini-button" for="cardLayoutImport">استيراد JSON</label><input id="cardLayoutImport" type="file" accept="application/json,.json" hidden></div></div><div class="theme-card-template-controls"><label class="check-option"><input id="cardTemplateEnabled" type="checkbox" ${settings.templateEnabled ? "checked" : ""}> استخدام القالب الكامل لهذه البطاقة</label><label class="mini-button theme-template-upload">${settings.templateImage ? "استبدال صورة القالب" : "رفع صورة البطاقة كاملة"}<input id="cardTemplateUpload" type="file" accept="image/png,image/jpeg,image/webp" hidden></label>${settings.templateImage ? '<button class="mini-button del" id="cardTemplateRemove" type="button">إزالة صورة القالب</button><span class="subtle">تم رفع قالب لهذه الوجهة.</span>' : '<span class="subtle">ارفع صورة القالب ثم فعّلها. النموذج 09 يبقى افتراضيًا قبل التفعيل.</span>'}</div><div class="theme-card-editor-panel" id="cardElementEditor" aria-live="polite"></div><small>الصورة والمواقع محفوظة في مسودة الثيم. عاين البطاقة على الجوال والآيباد والكمبيوتر، ثم احفظ وانشر عند الاعتماد.</small></section>`;
    };

    const cardElementEditor = () => {
      const availableElements = editableCardElementNames();
      const id = availableElements.includes(selectedCardElement)
          ? selectedCardElement
          : availableElements[0],
        item = cardLayout()[id] || {},
        previewNode = view.querySelector(
          `#themePreview [data-card-element="${id}"]`,
        ),
        computed = previewNode ? getComputedStyle(previewNode) : null,
        toHex = (value, fallback) => {
          const match = String(value || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
          if (match?.[4] === "0") return fallback;
          if (!match) return /^#[0-9a-f]{6}$/i.test(value || "") ? value : fallback;
          return `#${match.slice(1, 4).map((part) => Number(part).toString(16).padStart(2, "0")).join("")}`;
        },
        textColor = toHex(item.textColor === "inherit" ? computed?.color : item.textColor, "#252821"),
        backgroundColor = toHex(item.backgroundColor === "transparent" ? computed?.backgroundColor : item.backgroundColor, "#ffffff");
      const templateOn = cardTemplateOn();
      const range = (key, label, min, max, value, hint = "") => {
        const unit = key.endsWith("Percent") ? "٪" : ["fontSize", "marginTop", "padding", "radius"].includes(key) ? "px" : "";
        return `<label class="theme-card-range"><span>${label}<output data-unit="${unit}">${value}${unit ? ` ${unit}` : ""}</output></span><input type="range" min="${min}" max="${max}" step="1" value="${value}" data-card-property="${key}">${hint ? `<small>${hint}</small>` : ""}</label>`;
      };
      const toggle = `<label class="theme-card-visible"><span><strong>إظهار العنصر للعميل</strong><small>أوقفه لإخفائه من البطاقة دون حذف إعداداته.</small></span><input type="checkbox" data-card-property="visible" ${item.visible !== false ? "checked" : ""}></label>`;
      const alignment = `<label class="theme-card-choice"><span>محاذاة النص</span><select class="input" data-card-property="align"><option value="start" ${item.align === "start" ? "selected" : ""}>بداية السطر</option><option value="center" ${item.align === "center" ? "selected" : ""}>الوسط</option><option value="end" ${item.align === "end" ? "selected" : ""}>نهاية السطر</option></select></label>`;
      const colors = `<fieldset class="theme-card-editor-group"><legend>الألوان</legend><div class="theme-card-editor-grid"><label class="theme-card-choice"><span>لون النص</span><input type="color" value="${textColor}" data-card-property="textColor"><small>يُستخدم اللون المحدد لهذا العنصر.</small></label><label class="theme-card-choice"><span>خلفية العنصر</span><input type="color" value="${backgroundColor}" data-card-property="backgroundColor"><small>اتركها شفافة ليظهر لون البطاقة تحته.</small></label></div></fieldset>`;
      const placement = templateOn
        ? `<fieldset class="theme-card-editor-group"><legend>الموقع والحجم فوق صورة القالب</legend><p class="theme-card-help">القيم نسب مئوية من مساحة البطاقة: 0% عند الطرف و100% عند الطرف المقابل. اسحب العنصر على المعاينة أو استخدم الأشرطة.</p><div class="theme-card-editor-grid">${range("xPercent", "الموضع الأفقي", 0, 100, item.xPercent ?? 50)}${range("yPercent", "الموضع العمودي", 0, 100, item.yPercent ?? 50)}${range("widthPercent", "عرض العنصر · 0 تلقائي", 0, 100, item.widthPercent || 0, "الصفر يترك العرض حسب محتوى العنصر.")}${range("fontSize", "حجم الخط · 0 تلقائي", 0, 48, item.fontSize || 0, "الصفر يستخدم حجم الخط من الثيم.")}</div></fieldset>`
        : `<fieldset class="theme-card-editor-group"><legend>المكان والترتيب</legend><div class="theme-card-editor-grid"><label class="theme-card-choice"><span>القسم الذي يظهر فيه</span><select class="input" data-card-property="zone"><option value="status" ${item.zone === "status" ? "selected" : ""}>قسم حالة الطلب</option><option value="details" ${item.zone === "details" ? "selected" : ""}>قسم تفاصيل الطلب</option></select><small>انقل العنصر بين جهتي البطاقة.</small></label>${range("order", "ترتيبه داخل القسم · 1 أولًا", 1, 12, Number(item.order) || 1, "العناصر ذات الرقم الأصغر تظهر قبل غيرها.")}</div></fieldset><fieldset class="theme-card-editor-group"><legend>الحجم والمسافات</legend><div class="theme-card-editor-grid">${range("widthPercent", "العرض ٪ · 0 تلقائي", 0, 100, item.widthPercent || 0, "الصفر يجعل العرض تلقائيًا حسب القسم.")}${range("fontSize", "حجم الخط · 0 تلقائي", 0, 48, item.fontSize || 0, "الصفر يستخدم حجم الخط من الثيم.")}${range("marginTop", "المسافة فوق العنصر", 0, 64, item.marginTop || 0)}${range("padding", "المساحة داخل العنصر", 0, 48, item.padding || 0)}${range("radius", "استدارة زوايا العنصر", 0, 32, item.radius || 0)}</div></fieldset>`;
      return `<div class="theme-card-editor-title"><div><strong>تخصيص: ${esc(labels[id])}</strong><small>${templateOn ? "غيّر موقع العنصر فوق القالب أو اسحبه مباشرة في المعاينة." : "اختر عنصرًا من المعاينة أو القائمة، ثم عدّل خصائصه هنا."}</small></div><label class="theme-card-element-picker"><span>العنصر المحدد</span><select class="input" id="cardEditorElement" aria-label="اختر عنصر البطاقة">${availableElements.map((name) => `<option value="${name}" ${name === id ? "selected" : ""}>${esc(labels[name])}</option>`).join("")}</select></label></div><p class="theme-card-editor-guide"><strong>طريقة التعديل:</strong> اختر العنصر بالنقر عليه في المعاينة أو من القائمة، غيّر خصائصه في الأقسام أدناه، ثم احفظ المسودة. لن تظهر التغييرات للعميل إلا بعد النشر.</p><div class="theme-card-editor-content">${toggle}${placement}<fieldset class="theme-card-editor-group"><legend>تنسيق النص</legend><div class="theme-card-editor-grid">${alignment}</div></fieldset>${colors}<div class="theme-card-editor-actions"><button class="mini-button" type="button" id="resetCardElement">إعادة هذا العنصر لإعداداته الأصلية</button><small>هذا الزر يعيد العنصر المحدد فقط، ولا يمس بقية البطاقة.</small></div></div>`;
    };
    const renderCardElementPanel = () => {
      const editor = view.querySelector("#cardElementEditor");
      if (!editor) return;
      editor.innerHTML = cardElementEditor();
      bindCardElementEditor();
    };
    const bindCardTemplateControls = () => {
      if (view.dataset.cardTemplateEventsBound === "true") return;
      view.dataset.cardTemplateEventsBound = "true";
      view.addEventListener("change", async (event) => {
        const input = event.target;
        if (input.id === "cardTemplateEnabled") {
          cardThemeSettings().templateEnabled = input.checked;
          preview();
          renderCardElementPanel();
          return;
        }
        if (input.id !== "cardTemplateUpload") return;
        const file = input.files?.[0];
        if (!file) return;
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
          alert("اختر صورة PNG أو JPEG أو WebP.");
          input.value = "";
          return;
        }
        if (file.size > 1_000_000) {
          alert("حجم صورة القالب يجب أن يكون أقل من 1 ميغابايت حتى تُحفظ بأمان ضمن إعداد الثيم.");
          input.value = "";
          return;
        }
        try {
          const image = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          if (image.length > 1_500_000) throw new Error("حجم الصورة بعد تجهيزها تجاوز الحد المسموح.");
          cardThemeSettings().templateImage = image;
          preview();
          renderCardElementPanel();
          input.value = "";
        } catch (error) {
          alert(error.message || "تعذر قراءة صورة القالب.");
        }
      });
      view.addEventListener("click", (event) => {
        if (event.target.id !== "cardTemplateRemove") return;
        if (!confirm("إزالة صورة القالب من المسودة؟")) return;
        cardThemeSettings().templateImage = "";
        cardThemeSettings().templateEnabled = false;
        render();
      });
    };
    const bindCardElementEditor = () => {
      const editor = view.querySelector("#cardElementEditor");
      if (!editor) return;
      editor.querySelector("#cardEditorElement").onchange = (event) => {
        selectedCardElement = event.target.value;
        renderCardElementPanel();
        preview();
      };
      editor.querySelectorAll("[data-card-property]").forEach((input) => {
        const updateProperty = () => {
          const key = input.dataset.cardProperty,
            item = cardLayout()[selectedCardElement];
          item[key] = input.type === "checkbox"
            ? input.checked
            : input.type === "range"
              ? key === "order"
                ? String(input.value)
                : Number(input.value)
              : input.value;
          if (key === "zone") {
            const existingOrders = cardElementNames
              .filter((elementId) => elementId !== selectedCardElement && cardLayout()[elementId].zone === item.zone)
              .map((elementId) => Number(cardLayout()[elementId].order) || 0);
            item.order = String(Math.min(12, Math.max(0, ...existingOrders) + 1));
          }
          if (input.type === "range") {
            const output = input.previousElementSibling.querySelector("output");
            output.textContent = `${input.value}${output.dataset.unit ? ` ${output.dataset.unit}` : ""}`;
          }
          preview();
        };
        input.addEventListener(input.type === "range" ? "input" : "change", updateProperty);
      });
      editor.querySelector("#resetCardElement").onclick = () => {
        cardLayout()[selectedCardElement] = clone(cardLayoutDefaults()[selectedCardElement]);
        render();
      };
    };
    const logoFor = (modeName) =>
      draft?.modes?.[modeName]?.assets?.[
        modeName === "dark" ? "logoDark" : "logoLight"
      ] || `/assets/stap/logo-${modeName}.svg`;
    const renderLogoPair = () => {
      const pair = view.querySelector(".theme-logo-pair");
      if (!pair) return;
      for (const modeName of ["light", "dark"]) {
        const image = pair.querySelector(`[data-logo-preview="${modeName}"]`);
        if (image) image.src = logoFor(modeName);
        const info = pair.querySelector(`[data-logo-info="${modeName}"]`),
          custom =
            draft?.modes?.[modeName]?.assets?.[
              modeName === "dark" ? "logoDark" : "logoLight"
            ];
        if (info)
          info.textContent =
            custom && custom !== `/assets/stap/logo-${modeName}.svg`
              ? "شعار مخصص لهذا الوضع"
              : "استخدام شعار Stap الافتراضي";
      }
    };
    // يصنع معاينة مستقلة؛ لا يحفظ هذه العناصر في الواجهة المنشورة.
    function preview() {
      const activeSurface = surface === "all" ? "dashboard" : surface;
      const resolved = window.ThemeSystem.resolve(
        window.ThemeSystem.DEFAULT_THEME,
        draft,
        {},
        activeSurface,
        component === "all" ? "" : component,
        mode,
      );
      for (const [componentId] of window.ThemeSystem.COMPONENTS) {
        const layer = window.ThemeSystem.resolve(
          window.ThemeSystem.DEFAULT_THEME,
          draft,
          {},
          activeSurface,
          componentId,
          mode,
        );
        resolved.components[componentId] = layer.components[componentId];
      }
      const stage = document.getElementById("themePreview");
      if (!stage) return;
      const name = draft.name || "stap Default Theme";
      const assets = resolved.assets || {};
      const shop =
        target === "shop" ? shops.find((item) => item.id === shopId) : null;
      const previewName = shop?.name || "اسم المتجر";
      const logo = shop?.iconImage || logoFor(mode);
      const brand = `<div class="theme-preview-brand"><img class="${shop?.iconImage ? "theme-preview-store-icon" : ""}" src="${esc(logo)}" alt=""><span>${esc(previewName)}</span></div>`;
      const card = (title, body, action = "") =>
        `<article class="theme-preview-card"><strong>${title}</strong><span>${body}</span>${action}</article>`;
      const order = `<div class="theme-preview-order"><b>#128</b><div><strong>لاتيه بارد</strong><small>طاولة 08 · منذ 5 دقائق</small></div><span class="theme-preview-status">جاري التحضير</span></div>`;
      const dashboard = `<div class="theme-preview-app">${brand}<div class="theme-preview-app-layout"><nav class="theme-preview-sidebar"><b>مساحة المتجر</b><span>الرئيسية</span><span>الطلبات</span><span>قائمة الأصناف</span></nav><main class="theme-preview-main"><h2>إدارة الطلبات</h2><p>متابعة الطلبات الحالية</p><div class="theme-preview-stats"><div><small>طلبات اليوم</small><b>24</b></div><div><small>قيد التحضير</small><b>06</b></div></div>${card("الطلبات الحالية", order + order)}</main></div></div>`;
      const customerName = shop?.name || "اسم المتجر";
      const customerLogo =
        shop?.[mode === "dark" ? "logoDark" : "logoLight"] ||
        shop?.[mode === "dark" ? "logoLight" : "logoDark"] ||
        shop?.iconImage ||
        "";
      const customer = `<div class="theme-preview-customer-live customer-page"><main class="customer-shell"><article class="customer-ticket customer-card customer-card--09" data-card-layout-root><section class="customer-ticket-status" data-card-zone="status"><header class="customer-ticket-brand" data-card-element="brand"><span class="ticket-brand-copy"><strong>${esc(customerName)}</strong></span><span class="language-toggle">English</span></header><div class="ticket-status-body" data-card-element="status"><span class="ticket-status-label">حالة الطلب</span><h1 id="orderStatus">جاري التحضير</h1></div><ol class="ticket-progress" data-card-element="progress"><li class="ticket-progress-step done"><span class="ticket-progress-mark"></span><span>تم استلام الطلب</span></li><li class="ticket-progress-step current"><span class="ticket-progress-mark"></span><span>جاري التحضير</span></li><li class="ticket-progress-step"><span class="ticket-progress-mark"></span><span>جاهز للاستلام</span></li><li class="ticket-progress-step"><span class="ticket-progress-mark"></span><span>شكراً لزيارتك</span></li></ol><div class="customer-notification-group" data-card-element="notifications"><button class="button notification-setup" data-card-element="notificationButton" type="button" disabled>فعّل إشعار الجاهزية</button><p class="notification-hint" data-card-element="notificationHint">فعّل التنبيه لاستلام إشعار عند جاهزية الطلب.</p></div><div class="customer-sound-group" data-card-element="sound"><button class="button notification-sound-setup" data-card-element="soundButton" type="button" disabled>فعّل صوت الجاهزية</button><p class="notification-hint sound-hint" data-card-element="soundHint">تعمل النغمة عند بقاء البطاقة مفتوحة.</p></div><div class="ticket-complete ${cardPreviewState === "completed" ? "" : "hidden"}" data-card-element="completion"><span class="ticket-complete-mark" data-card-element="completionMark">${window.StepIcons.svg("check",22)}</span><h1 data-card-element="completionTitle">شكراً لزيارتك</h1><p data-card-element="reviewPrompt">يرجى تقييم تجربتك على Google Maps</p><button class="button review-btn" data-card-element="reviewButton" type="button" disabled>قيّم تجربتك على Google Maps ${window.StepIcons.svg("arrow-up-right",16)}</button></div></section><section class="customer-ticket-info" data-card-zone="details"><div class="customer-order-number" data-card-element="orderNumber"><span>طلب</span><strong>#128</strong></div><p id="orderCustomer" data-card-element="customerName">باسم: أحمد</p><div class="ticket-store-logo" data-card-element="logo">${customerLogo ? `<img src="${esc(customerLogo)}" alt="شعار ${esc(customerName)}">` : `<span>${esc(customerName.slice(0, 1))}</span>`}</div><div class="ticket-info-rule" data-card-element="divider"></div><div class="customer-item-copy" data-card-element="item"><span>تفاصيل الطلب</span><p id="orderItem">لاتيه بارد × 1</p></div><p class="prep-estimate" data-card-element="prepTime">المدة التقديرية: 5 دقائق</p></section></article></main></div>`;      const signage = `<div class="theme-preview-signage">${brand}<div class="theme-preview-signage-banner"><div><small>أهلًا بكم</small><h2>استمتعوا بوقتكم</h2><p>امسح الرمز لتقديم طلبك</p></div></div><div class="theme-preview-signage-order"><strong>طلب جديد · #128</strong><span class="theme-preview-fake-qr" aria-label="رمز QR تجريبي"></span></div></div>`;
      const surfaceViews = {
        dashboard,
        orders: `<div class="theme-preview-app">${brand}<main class="theme-preview-main"><h2>الطلبات الحالية</h2><div class="theme-preview-toolbar-row"><input class="input" placeholder="ابحث برقم الطلب أو الصنف"><button class="button soft">كل الحالات</button></div>${order}${order}${order}</main></div>`,
        menu: `<div class="theme-preview-app">${brand}<main class="theme-preview-main"><h2>قائمة الأصناف</h2><div class="theme-preview-toolbar-row"><input class="input" placeholder="ابحث عن صنف"><button class="button primary">إضافة صنف</button></div>${card("المشروبات الساخنة", "قهوة اليوم · 12 ر.س　 لاتيه · 18 ر.س", '<button class="button soft">تعديل القائمة</button>')}</main></div>`,
        design: `<div class="theme-preview-app">${brand}<main class="theme-preview-main"><h2>تصميم المتجر</h2><div class="theme-preview-banner"><small>بانر المتجر</small><h2>قهوة تحضّر بحب</h2><p>قائمة اليوم متاحة الآن</p></div>${card("معاينة بطاقة العميل", "طلبك قيد التحضير · #128", '<button class="button primary">تخصيص الثيم</button>')}</main></div>`,
        chats: `<div class="theme-preview-app">${brand}<main class="theme-preview-main"><h2>محادثات الدعم</h2>${card("مقهى ستيب", "هل يمكن إضافة صنف جديد؟　 ·　 10:42 ص", '<button class="button soft">كتابة رد</button>')}</main></div>`,
        settings: `<div class="theme-preview-app">${brand}<main class="theme-preview-main"><h2>إعدادات المتجر</h2>${card("بيانات المتجر", "اسم المتجر · ساعات العمل · رابط التقييم", '<button class="button primary">حفظ التغييرات</button>')}</main></div>`,
        login: `<div class="theme-preview-login">${brand}<form><h2>مرحبًا بعودتك</h2><p>سجّل الدخول إلى لوحة المتجر</p><label>اسم المستخدم<input class="input" value="step.cafe" readonly></label><label>كلمة المرور<input class="input" value="••••••••••" readonly></label><button class="button primary">تسجيل الدخول</button></form></div>`,
        customerCard: customer,
        signage,
      };
      const componentViews = {
        button: `<div class="theme-preview-component"><h2>الأزرار</h2><button class="button primary">الإجراء الأساسي</button><button class="button soft">إجراء ثانوي</button><button class="mini-button">إجراء صغير</button></div>`,
        card: `<div class="theme-preview-component"><h2>بطاقات المتجر</h2>${card("طلب #128", "لاتيه بارد · طاولة 08 · جاري التحضير", '<button class="button primary">تحديث الطلب</button>')}</div>`,
        input: `<div class="theme-preview-component"><h2>حقول الإدخال</h2><label>اسم الصنف<input class="input" value="لاتيه بارد" readonly></label><label>ابحث في الطلبات<input class="input" placeholder="رقم الطلب أو اسم العميل"></label></div>`,
        sidebar: `<div class="theme-preview-component theme-preview-component-sidebar"><h2>القائمة الجانبية</h2><nav class="theme-preview-sidebar"><b>مقهى ستيب</b><span>الرئيسية</span><span>الطلبات الحالية</span><span>قائمة الأصناف</span><span>الإعدادات</span></nav></div>`,
        table: `<div class="theme-preview-component"><h2>جدول الطلبات</h2><div class="theme-preview-table"><b>رقم الطلب</b><b>الصنف</b><b>الحالة</b><span>#128</span><span>لاتيه بارد</span><span>جاري التحضير</span><span>#127</span><span>قهوة اليوم</span><span>جاهز للاستلام</span></div></div>`,
        modal: `<div class="theme-preview-component"><div class="theme-preview-modal"><h2>تأكيد التحديث</h2><p>هل تريد تغيير حالة الطلب إلى جاهز للاستلام؟</p><button class="button soft">إلغاء</button><button class="button primary">تأكيد</button></div></div>`,
        notification: `<div class="theme-preview-component"><div class="theme-preview-notification"><b>الطلب جاهز للاستلام</b><span>تم تحديث حالة الطلب #128</span></div></div>`,
        orderStatus: `<div class="theme-preview-component">${card("حالة الطلب", "رقم #128 · لاتيه بارد", '<span class="theme-preview-status">جاري التحضير</span>')}</div>`,
        progress: `<div class="theme-preview-component"><h2>مراحل الطلب</h2><ol class="theme-preview-progress"><li class="done">تم استلام الطلب</li><li class="current">جاري التحضير</li><li>جاهز للاستلام</li><li>شكرًا لزيارتك</li></ol></div>`,
        banner: `<div class="theme-preview-component"><h2>بانر المتجر</h2><div class="theme-preview-banner"><small>مقهى ستيب</small><h2>قهوة تحضّر بحب</h2><p>امسح الرمز لتقديم طلبك</p></div></div>`,
        qr: `<div class="theme-preview-component"><h2>رمز QR للطلب</h2><div class="theme-preview-qr-wrap"><span class="theme-preview-fake-qr" aria-label="رمز QR تجريبي"></span><small>امسح الرمز لفتح بطاقة الطلب</small></div></div>`,
      };
      const isComponent = component !== "all";
      const targetKey = target === "shop" ? `shop:${shopId}` : target;
      const targetName =
        targetKey === "default"
          ? "الثيم الافتراضي"
          : targetKey === "platform"
            ? "هوية المنصة"
            : targetKey.startsWith("shop:")
              ? `متجر ${shops.find((item) => item.id === shopId)?.name || ""}`
              : catalog.find((item) => `theme:${item.id}` === targetKey)
                  ?.name || "الثيم المحدد";
      const surfaceName = idLabel(activeSurface, window.ThemeSystem.SURFACES);
      const componentName = isComponent
        ? idLabel(component, window.ThemeSystem.COMPONENTS)
        : "";
      stage.className = `theme-preview-stage device-${device} preview-${activeSurface}${isComponent ? " preview-component-mode" : ""}`;
      stage.dataset.themeMode = mode;
      stage.dataset.previewSurface = activeSurface;
      stage.innerHTML = `<div class="theme-preview-context"><span>${esc(targetName)}</span><span>${esc(surfaceName)}${isComponent ? ` · ${esc(componentName)}` : ""}</span><span>${mode === "dark" ? "داكن" : "فاتح"} · ${device === "mobile" ? "جوال" : device === "tablet" ? "آيباد" : "كمبيوتر"}</span></div>${activeSurface === "customerCard" ? customer : isComponent ? componentViews[component] || surfaceViews[activeSurface] : surfaceViews[activeSurface] || dashboard}`;
      if (activeSurface === "customerCard") {
        const progress = [
            ["queued", "تم استلام الطلب"],
            ["preparing", "جاري التحضير"],
            ["ready", "جاهز للاستلام"],
            ["completed", "شكراً لزيارتك"],
          ],
          currentStep = progress.findIndex(([status]) => status === cardPreviewState);
        stage.querySelector("#orderStatus").textContent =
          cardPreviewState === "completed"
            ? "تم التسليم"
            : progress[currentStep]?.[1] || progress[0][1];
        stage.querySelectorAll(".ticket-progress-step").forEach((step, index) => {
          step.classList.toggle(
            "done",
            index < currentStep ||
              (index === currentStep &&
                ["ready", "completed"].includes(cardPreviewState)),
          );
          step.classList.toggle(
            "current",
            index === currentStep && cardPreviewState !== "completed",
          );
        });
        if (!customerLogo) {
          const logoFrame = stage.querySelector('[data-card-element="logo"]');
          logoFrame?.classList.add("hidden");
          if (logoFrame) logoFrame.replaceChildren();
        }
      }
      if (activeSurface === "customerCard" && target === "shop")
        stage.querySelector(".theme-preview-customer-live")?.classList.add(
          `customer-card-layout-${shop?.customerCardStyle || "split"}`,
        );
      const previewCard = stage.querySelector("[data-card-layout-root]");
      if (previewCard) {
        const completed = cardPreviewState === "completed";
        previewCard.classList.toggle("is-completed", completed);
        for (const [selector, show] of [
          ['[data-card-element="status"]', !completed],
          ['[data-card-element="notifications"]', !completed],
          ['[data-card-element="sound"]', !completed],
          ['[data-card-element="completion"]', completed],
          ['[data-card-element="orderNumber"]', !completed],
          ['[data-card-element="customerName"]', !completed],
          ['[data-card-element="divider"]', !completed],
          ['[data-card-element="item"]', !completed],
          ['[data-card-element="prepTime"]', !completed],
        ])
          previewCard
            .querySelector(selector)
            ?.classList.toggle("hidden", !show);
      }
      window.ThemeSystem.setCssVariables(stage, resolved, mode);
      if (activeSurface === "customerCard") {
        const card = stage.querySelector(".customer-ticket");
        card?.querySelectorAll("[data-card-element]").forEach((element) => {
          element.classList.add("theme-card-editable");
          element.classList.toggle(
            "theme-card-editable-selected",
            element.dataset.cardElement === selectedCardElement,
          );
          element.draggable = !(previewCard.classList.contains("customer-ticket--template"));
          element.tabIndex = 0;
          element.title = `${labels[element.dataset.cardElement]} · انقر للتعديل أو اسحب لتغيير الموضع`;
        });
        if (card) {
          card.onclick = (event) => {
            const element = event.target.closest("[data-card-element]");
            if (!element || !card.contains(element)) return;
            selectedCardElement = element.dataset.cardElement;
            card.querySelectorAll("[data-card-element]").forEach((node) =>
              node.classList.toggle(
                "theme-card-editable-selected",
                node.dataset.cardElement === selectedCardElement,
              ),
            );
            renderCardElementPanel();
          };
          if (card.classList.contains("customer-ticket--template")) {
            let moving = null;
            card.onpointerdown = (event) => {
              const element = event.target.closest("[data-card-element]");
              if (!element || !card.contains(element) || event.button !== 0) return;
              moving = element;
              selectedCardElement = element.dataset.cardElement;
              element.setPointerCapture?.(event.pointerId);
              event.preventDefault();
            };
            card.onpointermove = (event) => {
              if (!moving) return;
              const bounds = card.getBoundingClientRect();
              const x = Math.max(0, Math.min(100, Math.round(((event.clientX - bounds.left) / bounds.width) * 100)));
              const y = Math.max(0, Math.min(100, Math.round(((event.clientY - bounds.top) / bounds.height) * 100)));
              const settings = cardLayout()[moving.dataset.cardElement];
              settings.xPercent = x;
              settings.yPercent = y;
              moving.style.left = `${x}%`;
              moving.style.top = `${y}%`;
            };
            card.onpointerup = card.onpointercancel = () => {
              if (!moving) return;
              moving = null;
              preview();
              renderCardElementPanel();
            };
          }
          let draggedElement = "";
          card.ondragstart = (event) => {
            const element = event.target.closest("[data-card-element]");
            if (!element) return;
            draggedElement = element.dataset.cardElement;
            event.dataTransfer?.setData("text/plain", draggedElement);
            if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
            element.classList.add("theme-card-editable-dragging");
          };
          card.ondragend = () =>
            card
              .querySelectorAll(".theme-card-editable-dragging")
              .forEach((node) => node.classList.remove("theme-card-editable-dragging"));
          card.ondragover = (event) => {
            if (event.target.closest("[data-card-zone], [data-card-element]"))
              event.preventDefault();
          };
          card.ondrop = (event) => {
            const draggedId = draggedElement || event.dataTransfer?.getData("text/plain"),
              source = cardElementNames.includes(draggedId)
                ? [...card.querySelectorAll("[data-card-element]")].find((node) => node.dataset.cardElement === draggedId)
                : null,
              destinationElement = event.target.closest("[data-card-element]"),
              destinationZone = event.target.closest("[data-card-zone]");
            if (!source || source === destinationElement) return;
            event.preventDefault();
            const zone = destinationZone || destinationElement?.closest("[data-card-zone]");
            if (!zone) return;
            const destination = destinationElement?.parentElement === zone ? destinationElement : null,
              after = destination && event.clientY > destination.getBoundingClientRect().top + destination.offsetHeight / 2;
            zone.insertBefore(source, destination ? after ? destination.nextSibling : destination : null);
            const items = [...zone.children].filter((node) => node.matches("[data-card-element]"));
            items.forEach((node, index) => {
              const settings = cardLayout()[node.dataset.cardElement];
              settings.zone = zone.dataset.cardZone;
              settings.order = String(index + 1);
            });
            selectedCardElement = draggedId;
            preview();
            renderCardElementPanel();
          };
        }
      }
    }
    // يعيد رسم عناصر المحرر بعد تغيير الوضع أو الوجهة أو الإعدادات.
    function render() {
      const targetOptions = [
        ["default", "الثيم الافتراضي"],
        ["platform", "هوية المنصة"],
        ...catalog
          .filter((t) => !t.protected)
          .map((t) => [`theme:${t.id}`, `ثيم: ${t.name}`]),
        ...shops.map((s) => [`shop:${s.id}`, `متجر: ${s.name}`]),
      ];
      const activeTargetKey = target === "shop" ? `shop:${shopId}` : target;
      const versionRows = versions.length
        ? versions
            .map(
              (entry, index) =>
                `<button class="mini-button" data-restore="${index}">إصدار ${versions.length - index} · ${new Date(entry.createdAt).toLocaleString("ar-SA")}</button>`,
            )
            .join("")
        : '<span class="subtle">لا توجد إصدارات سابقة بعد.</span>';
      view.innerHTML = `<div class="theme-builder"><header class="theme-builder-head"><div><span class="eyebrow">STAP · DESIGN SYSTEM</span><h2>محرر الثيمات</h2><p>عدّل الثيم، عاينه، احفظه كمسودة ثم انشره.</p></div><div class="theme-builder-actions"><button class="button soft" id="themeExport">تصدير JSON</button><label class="button soft theme-import">استيراد JSON<input id="themeImport" type="file" accept="application/json"></label><button class="button soft" id="themeReset">استعادة الافتراضي</button><button class="button soft" id="themeSave">حفظ مسودة</button><button class="button primary" id="themePublish">نشر التعديلات</button></div></header><div class="theme-builder-targets"><label>المساحة المستهدفة<select id="themeTarget" class="input">${targetOptions.map(([v, l]) => `<option value="${esc(v)}" ${activeTargetKey === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label><label>الواجهة<select id="themeSurface" class="input">${surfaceRows.map(([v, l]) => `<option value="${esc(v)}" ${surface === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label><label>المكون<select id="themeComponent" class="input"><option value="all">كل المكونات</option>${components.map(([v, l]) => `<option value="${esc(v)}" ${component === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label><label>الوضع<select id="themeMode" class="input"><option value="light" ${mode === "light" ? "selected" : ""}>فاتح</option><option value="dark" ${mode === "dark" ? "selected" : ""}>داكن</option></select></label></div><div class="theme-builder-body"><section class="theme-editor panel card"><div class="theme-editor-title"><div><h3>${esc(draft.name || "stap Default Theme")}</h3><small>${target === "shop" ? "تخصيص مستقل لهذا المتجر" : target === "platform" ? "هوية المنصة الأم" : "تعديلات الثيم المحدد"}</small></div></div>${target === "platform" || target.startsWith("theme:") ? `<label class="theme-control"><span>اسم الثيم</span><input class="input" id="themeName" value="${esc(draft.name)}" maxlength="60"></label>` : ""}${surface === "customerCard" ? cardLayoutControls() : ""}<div class="theme-control-grid">${controlsFor()}</div><div class="theme-version-list"><strong>الإصدارات السابقة</strong><div>${versionRows}</div></div><details class="theme-group"><summary>الخطوط المخصصة</summary><p class="subtle">خطوط Stap الأصلية جاهزة للاستخدام. أضف خط WOFF2 خاصًا بك عند الحاجة.</p><form id="themeFontForm" class="theme-font-form"><input class="input" name="name" placeholder="اسم الخط" minlength="2" maxlength="50" required><input class="input" name="file" type="file" accept=".woff2,font/woff2" required><button class="button soft">رفع الخط</button></form><div class="theme-font-list">${fonts.length ? fonts.map((font) => `<div><span>${esc(font.name)} · ${Math.ceil(font.bytes / 1024)} KB</span><button class="mini-button del" type="button" data-font-remove="${esc(font.id)}">حذف</button></div>`).join("") : '<small class="subtle">لا توجد خطوط مخصصة مرفوعة.</small>'}</div></details></section><section class="theme-preview-column"><div class="theme-preview-toolbar"><strong>معاينة مباشرة</strong><div><button class="mini-button" data-device="mobile">جوال</button><button class="mini-button" data-device="tablet">آيباد</button><button class="mini-button" data-device="desktop">كمبيوتر</button></div></div><div id="themePreview" class="theme-preview-stage"></div><p class="subtle">تستخدم المعاينة المتجر والوضع وحالة الطلب المحددة أعلاه. التغييرات لا تظهر للعميل حتى النشر.</p></section></div></div>`;
      // لوحة واحدة لحفظ النسخ وتسميتها واختيارها للوجهة المحددة في الأعلى.
      const library = document.createElement("section");
      library.className = "theme-library panel";
      const selectedSavedTheme =
          catalog.find((item) => item.id === selectedSavedThemeId) || catalog[0],
        libraryDestination =
          target === "shop"
            ? `متجر ${shops.find((item) => item.id === shopId)?.name || ""}`
            : target === "platform"
              ? "لوحة الإدارة"
              : target === "default"
                ? "الثيم الافتراضي"
                : "الثيم الجاري تحريره";
      library.innerHTML = `<div class="theme-library-heading"><div><strong>الثيمات المحفوظة</strong><small>احفظ التصميم الحالي باسم، ثم اختر نسخة محفوظة للوجهة المحددة.</small></div><span>${catalog.length} ثيم</span></div><div class="theme-save-controls"><label>اسم الثيم<input class="input" id="newThemeName" value="${esc(draft.name || "")}" placeholder="اكتب اسمًا للثيم" maxlength="60" minlength="2"></label><button class="button soft" id="saveAsTheme" type="button">حفظ التصميم باسم</button></div><div class="theme-library-select"><label>اختيار ثيم محفوظ<select class="input" id="savedThemeSelect">${catalog.map((item) => `<option value="${esc(item.id)}" ${item.id === selectedSavedThemeId ? "selected" : ""}>${esc(item.name)}${item.isDefault ? " · الافتراضي" : ""}</option>`).join("")}</select></label><div class="theme-library-buttons"><button class="button primary" id="applySavedTheme" type="button" ${selectedSavedTheme ? "" : "disabled"}>استخدام الثيم في ${esc(libraryDestination)}</button><button class="button soft del" id="deleteSavedTheme" type="button" ${!selectedSavedTheme || selectedSavedTheme.protected ? "disabled" : ""}>حذف الثيم المختار</button></div></div><small class="theme-library-help" id="themeLibraryHelp">${target === "default" ? "تطبيقه يعيّنه افتراضيًا للمتاجر التي تستخدم الافتراضي." : target === "shop" || target === "platform" ? "يُحمّل كمسودة للوجهة؛ اضغط «نشر التعديلات» لاعتماده." : "يُنسخ إلى مسودة الثيم الجاري تحريره."}</small>`;
      view.querySelector(".theme-version-list").before(library);
      library.querySelector("#savedThemeSelect").onchange = (event) => {
        selectedSavedThemeId = event.target.value;
        const item = catalog.find((entry) => entry.id === selectedSavedThemeId);
        library.querySelector("#deleteSavedTheme").disabled =
          !item || item.protected;
      };
      library.querySelector("#applySavedTheme").onclick = async () => {
        const item = catalog.find((entry) => entry.id === selectedSavedThemeId);
        if (!item) return;
        try {
          if (target === "default") {
            if (!confirm(`تعيين «${item.name}» كثيم افتراضي للمتاجر؟`)) return;
            await window.api("/api/admin/theme-builder/default", {
              method: "POST",
              body: json({ themeId: item.id }),
            });
            alert("تم تعيين الثيم الافتراضي.");
          } else if (target === "shop" || target === "platform") {
            await window.api("/api/admin/theme-builder/assign", {
              method: "POST",
              body: json({
                target,
                ...(target === "shop" ? { shopId } : {}),
                themeId: item.id,
              }),
            });
            alert("تم تحميل الثيم كمسودة للوجهة المحددة. اضغط «نشر التعديلات» لاعتماده.");
          } else {
            const savedTheme = await window.api(
              `/api/admin/theme-builder?target=${encodeURIComponent(`theme:${item.id}`)}`,
            );
            const config = clone(savedTheme.config || draft);
            config.name = draft.name || item.name;
            await window.api("/api/admin/theme-builder/draft", {
              method: "PATCH",
              body: json({ target, config }),
            });
            alert("تم تحميل الثيم كمسودة. اضغط «نشر التعديلات» لاعتماده.");
          }
          await fetchTarget();
        } catch (error) {
          alert(error.message);
        }
      };
      library.querySelector("#deleteSavedTheme").onclick = async () => {
        const item = catalog.find((entry) => entry.id === selectedSavedThemeId);
        if (!item || item.protected) return;
        const warning = `${item.assignedShops ? ` سيتم تحويل ${item.assignedShops} متجر إلى الثيم البديل.` : ""}${item.isDefault ? " سيصبح الثيم التالي افتراضيًا، أو يعود النظام للأساسي." : ""}`;
        if (!confirm(`حذف «${item.name}»؟${warning}`)) return;
        try {
          const result = await window.api(
            `/api/admin/theme-builder/themes/${encodeURIComponent(item.id)}`,
            { method: "DELETE" },
          );
          if (target === `theme:${item.id}`) target = "default";
          selectedSavedThemeId = "";
          await fetchTarget();
          if (result.reassignedShops)
            alert(`نُقلت إعدادات ${result.reassignedShops} متجر إلى الثيم البديل كمسودة.`);
        } catch (error) {
          alert(error.message);
        }
      };
      if (surface === "customerCard") {
        const toolbar = view.querySelector(".theme-preview-toolbar"),
          stateControls = document.createElement("div");
        stateControls.className = "theme-card-preview-states";
        stateControls.innerHTML = `<span>حالة المعاينة</span><select class="input" id="cardPreviewState"><option value="queued" ${cardPreviewState === "queued" ? "selected" : ""}>تم استلام الطلب</option><option value="preparing" ${cardPreviewState === "preparing" ? "selected" : ""}>جاري التحضير</option><option value="ready" ${cardPreviewState === "ready" ? "selected" : ""}>جاهز للاستلام</option><option value="completed" ${cardPreviewState === "completed" ? "selected" : ""}>تم التسليم</option></select>`;
        toolbar.append(stateControls);
        stateControls.querySelector("select").onchange = (event) => {
          cardPreviewState = event.target.value;
          preview();
        };
      }
      const appearance = document.createElement("label");
      appearance.className = "theme-control theme-appearance";
      appearance.innerHTML = `<span>التبديل بين الفاتح والداكن</span><select class="input" id="themeAppearance"><option value="light" ${draft.appearance === "light" ? "selected" : ""}>فاتح دائمًا</option><option value="dark" ${draft.appearance === "dark" ? "selected" : ""}>داكن دائمًا</option><option value="system" ${draft.appearance === "system" ? "selected" : ""}>حسب إعداد الجهاز</option></select>`;
      view.querySelector(".theme-editor-title").after(appearance);
      const selectorHelp = {
        themeTarget: "اختر المتجر نفسه لمعاينة بطاقته وشعاره؛ الثيم الافتراضي للمتاجر التي تتبعه.",
        themeSurface: "اختر الصفحة التي تريد تخصيصها؛ إعدادها مستقل عن بقية الصفحات.",
        themeComponent: "اختر مكوّنًا محددًا، أو اترك «كل المكونات» لعرض إعدادات الصفحة كاملة.",
        themeMode: "حدد الوضع الذي تعدّل ألوانه وتعاينه الآن.",
      };
      for (const [id, message] of Object.entries(selectorHelp)) {
        const label = view.querySelector(`#${id}`)?.closest("label");
        if (!label) continue;
        const help = document.createElement("small");
        help.className = "theme-target-help";
        help.textContent = message;
        label.append(help);
      }
      const appearanceHelp = document.createElement("small");
      appearanceHelp.className = "theme-control-hint";
      appearanceHelp.textContent = "هذا يحدد الوضع الذي يراه المستخدم؛ اختر الفاتح أو الداكن أو اتبع إعداد جهازه.";
      appearance.append(appearanceHelp);
      const logoPair = document.createElement("section");
      logoPair.className = "theme-logo-pair";
      logoPair.innerHTML = `<div class="theme-logo-pair-head"><div><strong>شعار الواجهة حسب الوضع</strong><small>ارفع نسخة لكل وضع؛ يبدّل التطبيق بينها تلقائيًا مع الوضع المختار أو إعداد الجهاز.</small></div><button class="mini-button" type="button" data-copy-logo="${mode}">استخدم نسخة ${mode === "dark" ? "الداكن" : "الفاتح"} في الوضعين</button></div><div class="theme-logo-pair-grid"><label class="theme-logo-choice"><span>الوضع الفاتح</span><div class="theme-logo-swatch light"><img data-logo-preview="light" alt="معاينة شعار الوضع الفاتح"></div><small data-logo-info="light"></small><input type="file" accept="image/png,image/jpeg,image/webp" data-logo-mode="light"></label><label class="theme-logo-choice"><span>الوضع الداكن</span><div class="theme-logo-swatch dark"><img data-logo-preview="dark" alt="معاينة شعار الوضع الداكن"></div><small data-logo-info="dark"></small><input type="file" accept="image/png,image/jpeg,image/webp" data-logo-mode="dark"></label></div>`;
      view.querySelector(".theme-control-grid").before(logoPair);
      renderLogoPair();
      view.querySelector("#themeTarget").onchange = async (e) => {
        const val = e.target.value;
        target = val.startsWith("shop:") ? "shop" : val;
        shopId = val.startsWith("shop:") ? val.slice(5) : "";
        await fetchTarget();
      };
      view.querySelector("#themeSurface").onchange = (e) => {
        surface = e.target.value;
        component = "all";
        render();
      };
      view.querySelector("#themeComponent").onchange = (e) => {
        component = e.target.value;
        if (component !== "all" && surface === "all") surface = "dashboard";
        render();
      };
      view.querySelector("#themeMode").onchange = (e) => {
        mode = e.target.value;
        render();
      };
      view.querySelector("#themeAppearance").onchange = (e) => {
        draft.appearance = e.target.value;
        preview();
      };
      view.querySelectorAll("[data-logo-mode]").forEach(
        (input) =>
          (input.onchange = async () => {
            const file = input.files[0];
            if (!file) return;
            if (
              !["image/png", "image/jpeg", "image/webp"].includes(file.type)
            ) {
              alert("اختر صورة PNG أو JPEG أو WebP لضمان رفعها بأمان.");
              input.value = "";
              return;
            }
            if (file.size > 1_500_000) {
              alert("حجم الشعار يجب أن يقل عن 1.5MB");
              input.value = "";
              return;
            }
            const value = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = reject;
              reader.readAsDataURL(file);
            });
            const logoMode = input.dataset.logoMode;
            pathWrite(
              draft,
              [
                "modes",
                logoMode,
                "assets",
                logoMode === "dark" ? "logoDark" : "logoLight",
              ],
              value,
            );
            renderLogoPair();
            preview();
          }),
      );
      view.querySelector("[data-copy-logo]").onclick = () => {
        const source = mode === "dark" ? "dark" : "light",
          value = logoFor(source);
        for (const logoMode of ["light", "dark"])
          pathWrite(
            draft,
            [
              "modes",
              logoMode,
              "assets",
              logoMode === "dark" ? "logoDark" : "logoLight",
            ],
            value,
          );
        renderLogoPair();
        preview();
      };
      view.querySelectorAll("[data-config-path]").forEach(
        (input) =>
          (input.oninput = () => {
            const path = input.dataset.configPath.split(".");
            const host = activeLayer();
            const value =
              input.type === "checkbox"
                ? input.checked
                : input.type === "range"
                  ? Number(input.value)
                  : input.type === "color"
                    ? input.value
                    : input.value;
            pathWrite(host, path, value);
            if (input.type === "range") {
              const output = input.previousElementSibling.querySelector("output");
              output.textContent = `${value}${output.dataset.unit ? ` ${output.dataset.unit}` : ""}`;
            }
            if (input.type === "color")
              input.nextElementSibling.textContent = value;
            preview();
          }),
      );
      view.querySelector("#cardLayoutExport")?.addEventListener("click", () => {
        const resolved = window.ThemeSystem.resolve(
          window.ThemeSystem.DEFAULT_THEME,
          draft,
          {},
          "customerCard",
          "",
          mode,
        );
        const cardComponents = Object.fromEntries(
          components.map(([id]) => [
            id,
            window.ThemeSystem.resolve(
              window.ThemeSystem.DEFAULT_THEME,
              draft,
              {},
              "customerCard",
              id,
              mode,
            ).components[id],
          ]),
        );
        const payload = {
          schemaVersion: 1,
          type: "stap-customer-card",
          mode,
          card: { surface: resolved, components: cardComponents },
        };
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([JSON.stringify(payload, null, 2)], {
            type: "application/json",
          }),
        );
        link.download = `customer-card-${mode}.json`;
        link.click();
        URL.revokeObjectURL(link.href);
      });
      view
        .querySelector("#cardLayoutImport")
        ?.addEventListener("change", async (event) => {
          const input = event.target,
            file = input.files?.[0];
          if (!file) return;
          try {
            if (file.size > 4_000_000)
              throw new Error("حجم ملف إعداد البطاقة يجب أن يقل عن 4 ميغابايت");
            const payload = JSON.parse(await file.text());
            if (
              payload?.schemaVersion !== 1 ||
              payload?.type !== "stap-customer-card" ||
              !["light", "dark"].includes(payload.mode) ||
              !payload.card ||
              typeof payload.card !== "object" ||
              Array.isArray(payload.card)
            )
              throw new Error(
                "ملف JSON غير متوافق. استخدم ملف بطاقة عميل صادر من محرر الثيمات.",
              );
            const cardData = payload.card,
              validComponents = components.map(([id]) => id);
            if (
              !cardData.surface ||
              typeof cardData.surface !== "object" ||
              Array.isArray(cardData.surface) ||
              !cardData.components ||
              typeof cardData.components !== "object" ||
              Array.isArray(cardData.components) ||
              Object.keys(cardData.components).some(
                (id) => !validComponents.includes(id),
              )
            )
              throw new Error("إعدادات سطح البطاقة أو مكوناتها غير صالحة");
            const next = clone(draft);
            pathWrite(
              next,
              ["surfaces", "customerCard", payload.mode],
              cardData.surface,
            );
            for (const [id, value] of Object.entries(cardData.components)) {
              if (!value || typeof value !== "object" || Array.isArray(value))
                throw new Error(`إعداد المكون ${id} غير صالح`);
              pathWrite(
                next,
                ["components", "customerCard", id, payload.mode],
                value,
              );
            }
            const saved = await window.api("/api/admin/theme-builder/draft", {
              method: "PATCH",
              body: json({ target, shopId, config: next }),
            });
            draft = saved.config;
            mode = payload.mode;
            render();
            alert(
              "تم استيراد إعداد بطاقة العميل إلى المسودة. احفظ المسودة ثم انشر التغييرات عند الجاهزية.",
            );
          } catch (error) {
            alert(`تعذر استيراد إعداد البطاقة: ${error.message}`);
          } finally {
            input.value = "";
          }
        });
      view.querySelectorAll("[data-reset-path]").forEach(
        (button) =>
          (button.onclick = () => {
            const path = button.dataset.resetPath.split(".");
            if (surface !== "all") {
              pathDelete(activeLayer(), path);
              render();
              return;
            }
            let reference = window.ThemeSystem.DEFAULT_MODE;
            if (component !== "all")
              reference = reference.components[component] || reference;
            const value = pathRead(reference, path);
            if (value !== undefined) {
              pathWrite(activeLayer(), path, clone(value));
              render();
            }
          }),
      );
      view.querySelectorAll("[data-image-path]").forEach(
        (input) =>
          (input.onchange = async () => {
            const file = input.files[0];
            if (!file) return;
            if (
              !["image/png", "image/jpeg", "image/webp"].includes(file.type)
            ) {
              alert("اختر صورة PNG أو JPEG أو WebP لضمان رفعها بأمان.");
              input.value = "";
              return;
            }
            if (file.size > 1_500_000) {
              alert("حجم الصورة يجب أن يقل عن 1.5MB");
              return;
            }
            const value = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = reject;
              reader.readAsDataURL(file);
            });
            if (input.dataset.imagePath.endsWith("templateImage") && value.length > 1_500_000) {
              alert("حجم القالب بعد الترميز يتجاوز الحد الآمن. استخدم صورة WebP أو JPEG أصغر.");
              input.value = "";
              return;
            }
            pathWrite(activeLayer(), input.dataset.imagePath.split("."), value);
            preview();
          }),
      );
      view.querySelector("#themeName")?.addEventListener("input", (e) => {
        draft.name = e.target.value;
        preview();
      });
      view.querySelectorAll("[data-device]").forEach(
        (button) =>
          (button.onclick = () => {
            device = button.dataset.device;
            preview();
          }),
      );
      view.querySelector("#themeExport").onclick = () => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([json(draft)], { type: "application/json" }),
        );
        link.download = `${draft.name || "stap-theme"}.json`;
        link.click();
        URL.revokeObjectURL(link.href);
      };
      view.querySelector("#themeImport").onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          const imported = JSON.parse(await file.text());
          const saved = await window.api("/api/admin/theme-builder/draft", {
            method: "PATCH",
            body: json({ target, shopId, config: imported }),
          });
          draft = saved.config;
          render();
        } catch (err) {
          alert(`تعذر الاستيراد: ${err.message}`);
        }
      };
      view.querySelector("#themeSave").onclick = saveDraft;
      view.querySelector("#themePublish").onclick = async () => {
        try {
          await saveDraft();
          await window.api("/api/admin/theme-builder/publish", {
            method: "POST",
            body: json({ target, shopId }),
          });
          alert("تم نشر الثيم");
          await fetchTarget();
        } catch (err) {
          alert(err.message);
        }
      };
      view.querySelector("#themeReset").onclick = async () => {
        if (target === "shop") {
          draft = clone(window.ThemeSystem.DEFAULT_THEME);
          render();
          return;
        }
        if (!confirm("إعادة إعدادات هذه الوجهة للثيم الافتراضي؟")) return;
        draft = clone(window.ThemeSystem.DEFAULT_THEME);
        draft.name =
          target === "platform" ? "Stap Platform Theme" : "stap Default Theme";
        render();
      };
      view.querySelector("#saveAsTheme").onclick = async () => {
        const name = view.querySelector("#newThemeName").value.trim();
        if (name.length < 2 || name.length > 60) {
          alert("اكتب اسمًا للثيم من حرفين إلى 60 حرفًا.");
          return;
        }
        try {
          const saved = await window.api("/api/admin/theme-builder/themes", {
            method: "POST",
            body: json({ name, config: { ...draft, name } }),
          });
          selectedSavedThemeId = saved.theme.id;
          alert("حُفظ الثيم وأصبح محددًا في قائمة الثيمات المحفوظة.");
          await fetchTarget();
        } catch (err) {
          alert(err.message);
        }
      };
      const fontForm = view.querySelector("#themeFontForm");
      fontForm.onsubmit = async (event) => {
        event.preventDefault();
        const file = fontForm.elements.namedItem("file").files[0];
        if (
          !file ||
          !file.name.toLowerCase().endsWith(".woff2") ||
          file.size > 256 * 1024
        ) {
          alert("اختر ملف WOFF2 لا يتجاوز 256 كيلوبايت");
          return;
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        let binary = "";
        for (let i = 0; i < bytes.length; i += 8192)
          binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
        try {
          await window.api("/api/admin/fonts", {
            method: "POST",
            body: json({
              name: fontForm.elements.namedItem("name").value.trim(),
              dataUrl: `data:font/woff2;base64,${btoa(binary)}`,
            }),
          });
          await fetchTarget();
        } catch (error) {
          alert(error.message);
        }
      };
      view.querySelectorAll("[data-font-remove]").forEach(
        (button) =>
          (button.onclick = async () => {
            if (!confirm("حذف الخط؟ ستعود الخصائص المرتبطة به إلى خط النظام."))
              return;
            try {
              await window.api(
                `/api/admin/fonts/${encodeURIComponent(button.dataset.fontRemove)}`,
                { method: "DELETE" },
              );
              await fetchTarget();
            } catch (error) {
              alert(error.message);
            }
          }),
      );
      view.querySelectorAll("[data-restore]").forEach(
        (button) =>
          (button.onclick = async () => {
            try {
              await window.api("/api/admin/theme-builder/restore", {
                method: "POST",
                body: json({
                  target,
                  shopId,
                  index: Number(button.dataset.restore),
                }),
              });
              await fetchTarget();
            } catch (err) {
              alert(err.message);
            }
          }),
      );
      preview();
      if (surface === "customerCard") {
        renderCardElementPanel();
        bindCardTemplateControls();
      }
    }
    // يحفظ المسودة في الخادم من دون نشرها للمستخدمين.
    async function saveDraft() {
      const result = await window.api("/api/admin/theme-builder/draft", {
        method: "PATCH",
        body: json({ target, shopId, config: draft }),
      });
      draft = result.config;
      alert("تم حفظ المسودة");
    }
    await fetchTarget();
  };
})();

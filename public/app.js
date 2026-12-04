/**
 * واجهة STEP في المتصفح.
 * تدير التنقل بين لوحة الأدمن والمتجر والعميل، وتطلب البيانات من واجهات API.
 * محرر الثيمات منفصل في theme-builder.js ويستخدم الخدمات المشتركة المعرّفة هنا.
 */
const app = document.getElementById("app");
const names = { "stap-default": "stap Default Theme" };
const labels = {
  queued: "استلمنا طلبك",
  preparing: "جاري التحضير",
  ready: "جاهز للاستلام",
  completed: "تم التسليم",
};
const orderStates = ["queued", "preparing", "ready", "completed"];
const catalogPhotos = ["/assets/stap/product-placeholder.svg"];
let siteName = "STEP";
let siteIcon = "";
let customerReadySoundEnabled = false;
let brandCopy = {
  adminBrandTag: "SUPER ADMIN / FULL ACCESS",
  shopBrandTag: "ORDER CONTROL / STORE",
  customerBrandTag: "ORDER / LIVE",
  screenBrandTag: "ORDER SCREEN",
  workspaceLabel: "WORKSPACE",
  adminFooter: "سوبر أدمن · كامل الصلاحيات",
  shopFooter: "إدارة الطلبات اليومية",
  workLabel: "لوحة العمل",
  loginBrandTag: "STEP · ORDER MANAGEMENT",
  loginHeadline: "طلباتك، بإيقاع أفضل. من أول مسح.",
  loginIntro: "مساحة هادئة لإدارة متجرك ومتابعة كل طلب حتى لحظة الاستلام.",
  customerBannerTitle: "تجربة هادئة، حتى أول رشفة.",
  customerBannerCopy: "تابع حالة طلبك مباشرة من هنا.",
  screenInstructions: "امسح رمز طلبك لمتابعة حالته",
  brandMark: "S",
  bannerImage: "",
};
const defaultBrandCopy = { ...brandCopy };
// ينقل تفضيل اللغة المحفوظ قديمًا إلى المفتاح الجديد دون تغييره للمستخدم.
const LANGUAGE_STORAGE_KEY = "step-language";
const LEGACY_LANGUAGE_STORAGE_KEY = "nawa-language";
function getLanguagePreference() {
  const current = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (current) return current;
  const previous = localStorage.getItem(LEGACY_LANGUAGE_STORAGE_KEY);
  if (!previous) return "ar";
  localStorage.setItem(LANGUAGE_STORAGE_KEY, previous);
  localStorage.removeItem(LEGACY_LANGUAGE_STORAGE_KEY);
  return previous;
}
function setLanguagePreference(language) {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  localStorage.removeItem(LEGACY_LANGUAGE_STORAGE_KEY);
}
function platformLogoFor(mode, assets = {}) {
  const key = mode === "dark" ? "logoDark" : "logoLight",
    fallback = `/assets/stap/logo-${mode === "dark" ? "dark" : "light"}.svg`,
    configured = assets?.[key] || fallback;
  return siteIcon && configured === fallback ? siteIcon : configured;
}
// -----------------------------------------------------------------------------
// الهوية والثيم: تحويل إعدادات الخادم إلى أسماء CSS وربط كل متجر بثيمه
// -----------------------------------------------------------------------------
let textOverrides = {};
function rewriteValue(value) {
  const trimmed = String(value ?? "").trim();
  return Object.hasOwn(textOverrides, trimmed)
    ? String(value).replace(trimmed, textOverrides[trimmed])
    : value;
}
function applyTextOverrides(root = document.body) {
  if (!root || !Object.keys(textOverrides).length) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return node.parentElement?.closest("script,style,textarea")
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT;
    },
  });
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  for (const node of textNodes) {
    const next = rewriteValue(node.nodeValue);
    if (next !== node.nodeValue) node.nodeValue = next;
  }
  root
    .querySelectorAll?.("[aria-label],[title],[placeholder],[alt]")
    .forEach((el) => {
      for (const attr of ["aria-label", "title", "placeholder", "alt"])
        if (el.hasAttribute(attr)) {
          const next = rewriteValue(el.getAttribute(attr));
          if (next !== el.getAttribute(attr)) el.setAttribute(attr, next);
        }
    });
}
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
/** عميل API موحد: يرسل الجلسة، يقرأ JSON، ويحوّل رد الخطأ إلى رسالة مفهومة. */
const api = async (url, options = {}) => {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({
    error: `استجابة غير متوقعة من الخادم (${response.status})`,
  }));
  if (!response.ok) {
    const error = new Error(data.error || "تعذر تنفيذ الطلب");
    if (
      url !== "/api/auth/login" &&
      error.message.includes("انتهت صلاحية اشتراك")
    )
      login(error.message);
    throw error;
  }
  return data;
};
window.api = api;
const json = (body) => JSON.stringify(body);
const themeClass = () => "theme-stap-default";
function setThemeCatalog(catalog = [], fonts = []) {
  window.themeCatalog = Array.isArray(catalog)
    ? catalog.filter((theme) => /^theme-[a-f0-9]{12}$/.test(theme?.id || ""))
    : [];
  window.fontCatalog = Array.isArray(fonts)
    ? fonts.filter((font) => /^font-[a-f0-9]{12}$/.test(font?.id || ""))
    : [];
}
function themeLabel(id) {
  return id === "stap-default"
    ? "stap Default Theme"
    : window.themeCatalog?.find((theme) => theme.id === id)?.name ||
        "stap Default Theme";
}
function isKnownTheme(id) {
  return (
    id === "stap-default" ||
    window.themeCatalog?.some((theme) => theme.id === id) ||
    false
  );
}
function applyCentralTheme(data, surface = "dashboard") {
  if (!data || !window.ThemeSystem) return;
  window.activeCentralTheme = { data, surface };
  if (!window.centralThemeModeListener) {
    window.centralThemeModeListener = () => {
      const current = window.activeCentralTheme;
      if (current) applyCentralTheme(current.data, current.surface);
    };
    matchMedia("(prefers-color-scheme: dark)").addEventListener?.(
      "change",
      window.centralThemeModeListener,
    );
  }
  const assigned = data.assignedTheme || data;
  const appearance =
    data.overrides?.appearance ||
    assigned.appearance ||
    data.defaultTheme?.appearance ||
    "system";
  const dark =
    appearance === "dark" ||
    (appearance === "system" &&
      matchMedia("(prefers-color-scheme: dark)").matches);
  const mode = dark ? "dark" : "light";
  const baseTheme = data.defaultTheme || window.ThemeSystem.DEFAULT_THEME,
    overrides = data.overrides || {};
  const resolved = window.ThemeSystem.resolve(
    baseTheme,
    assigned,
    overrides,
    surface,
    "",
    mode,
  );
  for (const [component] of window.ThemeSystem.COMPONENTS) {
    const layer = window.ThemeSystem.resolve(
      baseTheme,
      assigned,
      overrides,
      surface,
      component,
      mode,
    );
    resolved.components[component] = layer.components[component];
  }
  window.themeResolvedAssets = resolved.assets || {};
  window.ThemeSystem.setCssVariables(document.documentElement, resolved, mode);
  const uploadedFonts = data.fonts || window.fontCatalog || [];
  let fontStyles = document.getElementById("uploadedThemeFonts");
  if (!fontStyles) {
    fontStyles = document.createElement("style");
    fontStyles.id = "uploadedThemeFonts";
    document.head.append(fontStyles);
  }
  fontStyles.textContent = uploadedFonts
    .filter((font) => /^font-[a-f0-9]{12}$/.test(font.id))
    .map(
      (font) =>
        `@font-face{font-family:"${font.id}";src:url("/api/public/fonts/${font.id}") format("woff2");font-display:swap}`,
    )
    .join("");
  if (document.body) {
    document.body.dataset.themeMode = mode;
    document.body.dataset.sidebarPosition = resolved.layout.sidebarPosition;
    document.body.dataset.showLogo = String(resolved.layout.showLogo);
    document.body.dataset.showStoreName = String(resolved.layout.showStoreName);
    document.body.dataset.showPoweredBy = String(resolved.layout.showPoweredBy);
    document.body.dataset.themeMotion = String(
      Boolean(resolved.motion.enabled),
    );
  }
  const assets = resolved.assets || {};
  document.querySelectorAll(".stap-platform-logo").forEach((img) => {
    img.src = platformLogoFor(mode, assets);
  });
  const modeIcon = `/assets/stap/app-icon-${mode}.svg`,
    configuredIcon = assets.favicon;
  const themeIcon =
    !configuredIcon ||
    (mode === "dark" && configuredIcon === "/assets/stap/app-icon-light.svg")
      ? modeIcon
      : configuredIcon;
  const iconHref =
    window.currentUser?.role === "admin"
      ? siteIcon || themeIcon
      : themeIcon || window.storeInfo?.iconImage || modeIcon;
  for (const selector of ['link[rel="icon"]', 'link[rel="apple-touch-icon"]']) {
    let link = document.querySelector(selector);
    if (!link) {
      link = document.createElement("link");
      link.rel = selector.includes("apple") ? "apple-touch-icon" : "icon";
      document.head.append(link);
    }
    link.href = iconHref;
  }
  document.documentElement.dataset.themeMode = mode;
}
function applyStoreTheme(theme, definition, surface = "dashboard") {
  if (window.themeData) applyCentralTheme(window.themeData, surface);
  else if (definition?.themeData)
    applyCentralTheme(definition.themeData, surface);
}
function applyAdminTheme() {
  if (window.platformTheme)
    applyCentralTheme(
      {
        defaultTheme: window.ThemeSystem.DEFAULT_THEME,
        assignedTheme: window.platformTheme,
        overrides: {},
      },
      "dashboard",
    );
}
function toast(message) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  document.body.append(el);
  setTimeout(() => el.remove(), 2800);
}
function swapStatusText(element, next) {
  if (!element || element.textContent === next) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    element.textContent = next;
    return;
  }
  clearTimeout(element.__stepTextTimer);
  element.classList.add("t-text-swap", "is-exit");
  const duration =
    parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--text-swap-dur",
      ),
    ) || 200;
  element.__stepTextTimer = setTimeout(() => {
    element.textContent = next;
    element.classList.remove("is-exit");
    element.classList.add("is-enter-start");
    void element.offsetHeight;
    element.classList.remove("is-enter-start");
  }, duration);
}
let chatPollTimer,
  chatInboxTimer,
  chatLastSeen = {};
// -----------------------------------------------------------------------------
// قاموس ترجمة نصوص الواجهة بين العربية والإنجليزية
// -----------------------------------------------------------------------------
const translations = {
  المتاجر: "Stores",
  "إعدادات النظام": "System settings",
  الطلبات: "Orders",
  "قائمة الأصناف": "Menu",
  "تصميم المتجر": "Store design",
  "إدارة الطلبات": "Order management",
  "مساحة المتجر": "Store workspace",
  "صاحب المتجر": "Store owner",
  "سوبر أدمن": "Super admin",
  خروج: "Sign out",
  تحديث: "Refresh",
  "إجمالي المتاجر": "Total stores",
  "مساحات العمل المنشأة": "Stores created",
  "متاجر نشطة": "Active stores",
  "تعمل الآن": "Running",
  "متاجر متوقفة": "Paused stores",
  "يمكن تفعيلها": "Can be activated",
  "أضيفت اليوم": "Added today",
  "هذا اليوم": "Today",
  "إدارة المتاجر والحسابات والأصناف والطلبات والتصميم من صفحة واحدة.":
    "Manage stores, accounts, menu items, orders, and design from one page.",
  "إضافة متجر": "Add store",
  المتجر: "Store",
  "اسم المستخدم": "Username",
  "شاشة الطلب": "Order screen",
  المظهر: "Theme",
  الحالة: "Status",
  إدارة: "Actions",
  نشط: "Active",
  متوقف: "Paused",
  إيقاف: "Pause",
  تفعيل: "Activate",
  "الطلبات الحالية": "Current orders",
  "قائمة الأصناف": "Menu items",
  "تصميم المتجر": "Store design",
  "طلبات اليوم": "Today’s orders",
  "منذ بداية اليوم": "Since the start of the day",
  "طلبات جديدة": "New orders",
  "بانتظار بدء التحضير": "Waiting to be prepared",
  "قيد التحضير": "Preparing",
  "اضغط عند الجاهزية": "Update when ready",
  "جاهزة للاستلام": "Ready for pickup",
  "بانتظار التسليم": "Waiting for pickup",
  "غيّر الحالة من بطاقة الطلب. حالة الطلب يديرها المتجر.":
    "Update the status on each order card. The store manages order status.",
  "طلب جديد": "New order",
  "لا توجد طلبات قيد التنفيذ": "No active orders",
  "طلبات متجرك الجديدة ستظهر هنا.": "New store orders will appear here.",
  "إنشاء طلب جديد": "Create an order",
  "الطلبات المكتملة": "Completed orders",
  "تصفير المكتمل": "Clear completed",
  "عرض الطلبات المكتملة": "Show completed orders",
  "لا توجد طلبات مكتملة حاليًا.": "No completed orders yet.",
  "بدء التحضير": "Start preparing",
  "جاهز للاستلام": "Ready for pickup",
  "تأكيد التسليم": "Confirm pickup",
  "تم تحديث حالة الطلب": "Order status updated",
  "تم إشعار العميل أن طلبه جاهز":
    "The customer was notified that the order is ready",
  "إدارة الطلبات اليومية": "Daily order management",
  "روابط سريعة": "Quick links",
  "تخصيص الهوية": "Customize design",
  "إدارة الأصناف": "Manage menu",
  "شاشة البانر وQR ↗": "Banner and QR screen ↗",
  "صوت متجرك": "Your store design",
  "عدّل ما يظهر على شاشة المتجر وبطاقة الحالة بعد المسح.":
    "Customize the store screen and order status card.",
  "اختر المظهر": "Choose a theme",
  "الثيم ينعكس على شاشة المتجر وبطاقة حالة الطلب بعد المسح.":
    "The theme appears on the store screen and scanned order card.",
  "عبارة البانر": "Banner message",
  "حفظ التصميم": "Save design",
  "روابط المتجر": "Store links",
  "شاركها بسهولة": "Share your links",
  "هذه الروابط دائمة لمتجرك.": "These links remain available for your store.",
  "إضافة وتعديل رابط Google Maps بيد الأدمن فقط.":
    "Only the admin can add or edit the Google Maps link.",
  "طلبك، خطوة بخطوة": "Your order, step by step",
  "تحديث مباشر": "Live updates",
  "بطاقة طلبك": "Your order card",
  "رقم الطلب": "Order number",
  "جاري جلب طلبك...": "Loading your order…",
  "تفاصيل الطلب": "Order details",
  "تم الاستلام": "Received",
  التحضير: "Preparing",
  جاهز: "Ready",
  "تم التسليم": "Picked up",
  "◉ فعّل تنبيه الجاهزية": "◉ Enable ready notifications",
  "فعّل التنبيه لاستلام إشعار عند جاهزية الطلب.":
    "Enable notifications to know when your order is ready.",
  "قيّم تجربتك على Google Maps ↗": "Rate your experience on Google Maps ↗",
  تواصل: "Chat",
  "تواصل مع الأدمن": "Contact admin",
  "نحن هنا لمساعدتك": "We’re here to help",
  "اكتب رسالتك…": "Write a message…",
  إرسال: "Send",
  "جاري تحميل المحادثة…": "Loading conversation…",
  "لا توجد رسائل. ابدأ المحادثة هنا.":
    "No messages yet. Start the conversation here.",
  "امسح رمز طلبك لمتابعة حالته": "Scan your order QR code to follow its status",
  "طلب يدوي": "Manual order",
  "قائمة أصناف": "Menu ordering",
  بحث: "Search",
  "اختر صنفًا واحدًا على الأقل": "Choose at least one item",
  "اسم العميل": "Customer name",
  إلغاء: "Cancel",
  "إضافة الصنف": "Add item",
  حذف: "Delete",
  تعديل: "Edit",
  "حفظ التعديلات": "Save changes",
  صورة: "Image",
  التصنيف: "Category",
  "مدة التحضير (دقائق)": "Preparation time (minutes)",
  النص: "Text",
  "استلام الطلب": "Order received",
};
Object.assign(translations, {
  "إنشاء طلب جديد": "Create a new order",
  "كل طلب واضح. كل خطوة في وقتها.":
    "Every order is clear. Every step, on time.",
  "أدرج ما يبيعه متجرك وحدد تقدير وقت التحضير.":
    "Add your products and set preparation times.",
  "أصناف متجرك": "Your menu items",
  "تظهر الأصناف المتاحة للعميل مع البحث والتصنيف والمدة التقديرية.":
    "Available items appear with search, categories, and prep times.",
  "يمكن للأدمن أو صاحب المتجر إدارة الأصناف. إخفاء صنف يوقف ظهوره في الطلبات الجديدة، وتبقى الطلبات السابقة كما هي.":
    "The admin or store owner can manage items. Hidden items are removed from new orders; existing orders remain unchanged.",
  "ابحث عن صنف…": "Search menu items…",
  "مثال: أحمد": "Example: Alex",
  "اكتب تفاصيل الطلب…": "Enter order details…",
  "لم يتم اختيار أصناف": "No items selected",
  "الأصناف المختارة": "Selected items",
  "لا توجد أصناف مطابقة.": "No matching items.",
  قهوة: "Coffee",
  مخبوزات: "Bakery",
  حلويات: "Desserts",
  "مشروبات باردة": "Cold drinks",
  الكل: "All",
  "باسم:": "For:",
  "المدة التقديرية:": "Estimated time:",
  دقائق: "minutes",
  "سيصلك إشعار عندما يغيّر المتجر حالة الطلب إلى جاهز.":
    "You’ll be notified when the store marks your order ready.",
  "تعذر تفعيل الإشعار على هذا الجهاز.":
    "Could not enable notifications on this device.",
  "هذا القسم غير متاح لهذا المتجر":
    "This section is unavailable for this store",
  "الأقسام غير متاحة لهذا المتجر. تواصل مع الأدمن.":
    "Sections are unavailable. Contact the admin.",
  "لا توجد طلبات قيد التنفيذ": "No active orders",
  "طلب جديد": "New order",
  "إنشاء طلب جديد": "Create order",
  "كل طلب واضح. كل خطوة في وقتها.": "Every order, clear and on time.",
  "إدارة تفاصيل طلبك": "Manage your order details",
  "تم الاستلام": "Received",
  التحضير: "Preparing",
  جاهز: "Ready",
  "تم التسليم": "Picked up",
  "طلبك، خطوة بخطوة": "Your order, step by step",
  "تجربة هادئة، حتى أول رشفة.": "A calm experience, from the first sip.",
  "تابع حالة طلبك مباشرة من هنا.": "Follow your order status here.",
  "معاينة البنر": "Banner preview",
  "صورة بانر المتجر": "Store banner image",
  "أيقونة المتجر": "Store icon",
  "لون الحالة والتقدم": "Status and progress color",
  "خلفية البطاقة": "Card background",
  "أقسام المتجر الظاهرة لصاحب المتجر": "Store sections visible to the owner",
  "يمكن إخفاء أو إظهار كل قسم لكل متجر بشكل مستقل.":
    "Show or hide each section independently for this store.",
  الصنف: "Item",
  الكمية: "Quantity",
  التصنيف: "Category",
  "مدة التحضير (دقائق)": "Preparation time (minutes)",
  بحث: "Search",
  "إضافة صنف": "Add item",
  "تعديل صنف": "Edit item",
  "اسم الصنف": "Item name",
  "إضافة صنف جديد": "Add a new item",
  "لا توجد أصناف": "No items yet",
  "أضف أول صنف": "Add your first item",
  "إيقاف المتجر": "Pause store",
  "تفعيل المتجر": "Activate store",
  "رابط Google Maps": "Google Maps link",
  "الصور المتاحة": "Available photos",
  الشاشة: "Screen",
  "الصفحة غير متاحة": "Page not available",
  مغلق: "Closed",
});
Object.assign(translations, {
  "أضف المنتجات وحدد مدة تحضير كل صنف.":
    "Add products and set the preparation time for each item.",
  "الأصناف المتاحة": "Available items",
  "جاري تحميل القائمة…": "Loading the menu…",
  "صورة الصنف": "Item image",
  "معاينة صورة الصنف": "Item image preview",
  متاح: "Available",
  مخفي: "Hidden",
  إخفاء: "Hide",
  إظهار: "Show",
  "القائمة فارغة. أضف أول صنف.": "Your menu is empty. Add your first item.",
  "إضافة الصنف": "Add item",
  "مثال: لاتيه بارد": "Example: iced latte",
  لديك: "You have",
  "اختر صنفًا واحدًا على الأقل": "Choose at least one item",
  "إنشاء طلب": "Create order",
  "إنشاء الطلب": "Create order",
  "ابحث عن الأصناف وحدد الكمية قبل إرسال الطلب.":
    "Search the menu and select quantities before submitting.",
  "أدخل اسم العميل وتفاصيل الطلب.":
    "Enter the customer name and order details.",
  إلغاء: "Cancel",
  إغلاق: "Close",
  "أصناف مختارة": "Selected items",
  "عدد الأصناف": "Items selected",
  "إدارة القائمة": "Manage the menu",
  "أصناف متاحة": "Available items",
  "قائمة المتجر": "Store menu",
  "تعديل وقت التحضير": "Edit preparation time",
  "عرض الطلبات": "View orders",
  "اختر المظهر": "Choose a theme",
  "هادئ ونظيف": "Calm and clean",
  "رياضي وجريء": "Sporty and bold",
  "طبيعي ومنعش": "Natural and fresh",
  "عبارة شاشة البانر": "Screen banner message",
  "لون الحالة": "Status color",
  "تقويس الزوايا": "Corner radius",
  "حجم النص": "Text size",
  "قوة الظل": "Shadow strength",
  "شكل البطاقة وحجمها": "Card shape and size",
  "معاينة بطاقة الطلب": "Order card preview",
  "طلبك يظهر بهذا الشكل للعميل.": "This is how customers will see the card.",
  "هوية واضحة وتجربة سلسة لكل عميل.":
    "A clear identity and a smooth customer experience.",
  "اختر المظهر": "Choose a theme",
  "الثيم ينعكس على شاشة المتجر وبطاقة حالة الطلب بعد المسح.":
    "The theme appears on the store screen and the scanned order card.",
  "عدّل ما يظهر على شاشة المتجر وبطاقة الحالة بعد المسح.":
    "Customize the store screen and scanned order card.",
  "شاركها بسهولة": "Share your store links",
  "هذه الروابط دائمة لمتجرك.": "These links are permanent for your store.",
  "إضافة وتعديل رابط Google Maps بيد الأدمن فقط.":
    "Only the admin can add or update the Google Maps link.",
  "حفظ التصميم": "Save design",
  "صوت متجرك": "Your store identity",
  "إعداد الحساب والمظهر والصلاحيات والصور.":
    "Configure the account, theme, permissions, and images.",
  "طريقة استقبال الطلبات": "Order type",
  "قائمة أصناف": "Product menu",
  "طلب يدوي": "Custom order",
  "إدخال تفاصيل الطلب كتابةً": "Enter order details manually",
  "اختيار أصناف قابلة للبحث": "Search and choose products",
  "عبارة شاشة البانر": "Banner message",
  "رابط تقييم Google Maps": "Google Maps review link",
  "يظهر للعميل بعد تسليم الطلب.": "Shown to the customer after pickup.",
  "اختر صورتك؛ سيتم ضغطها تلقائيًا لتناسب الجوال والشاشة.":
    "Choose an image. It will be compressed for phones and screens.",
  "تظهر في بطاقة المتجر وشاشة الطلب.":
    "Shown on the store card and order screen.",
  "الأدمن فقط": "Admin only",
  "حفظ التعديلات": "Save changes",
  "إنشاء المتجر": "Create store",
  "تعديل بيانات المتجر": "Edit store details",
  "المتجر غير متاح": "Store unavailable",
  "تواصل مع الأدمن": "Contact the admin",
  "روابط المتجر": "Store links",
  "منطقة العميل": "Customer area",
  "تحديث مباشر": "Live updates",
  "تقييم تجربتك على Google Maps": "Rate your experience on Google Maps",
  "اجعل حجم الصورة أقل من 15 ميغابايت": "Choose an image under 15 MB",
  "اختر صورة حجمها أقل من 15 ميغابايت": "Choose an image under 15 MB",
  "رابط المتجر": "Store link",
  "اسم المتجر": "Store name",
  "حساب المتجر": "Store account",
  "حالة الطلب": "Order status",
  "جاري التحضير": "Preparing",
  "جاهز للاستلام": "Ready for pickup",
  "تم استلام الطلب": "Order received",
  "تم تسليم الطلب": "Picked up",
  العملاء: "Customers",
});
Object.assign(translations, {
  "مقاس وشكل بطاقة العميل": "Customer card size and shape",
  "مقاس وحشو بطاقة العميل": "Customer card size and spacing",
  "عرض البطاقة": "Card width",
  "ارتفاع البطاقة": "Card height",
  "حشو محتوى البطاقة": "Card content padding",
  "الهامش حول البطاقة": "Outer card margin",
  "تقويس الزوايا": "Corner radius",
  "حجم النص": "Text size",
  "قوة الظل": "Shadow strength",
  "شعار المتجر": "Store logo",
  "لون القسم الداكن": "Dark panel color",
  "شكراً لزيارتك": "Thank you for visiting",
  "يرجى تقييم تجربتك على Google Maps":
    "Please rate your experience on Google Maps",
  "قيّم تجربتك على Google Maps ↗": "Rate your experience on Google Maps ↗",
});
Object.assign(translations, {
  "انتهاء الاشتراك": "Subscription expiry",
  "انتهت صلاحية اشتراك المتجر. يرجى التواصل مع الإدارة لتجديده.":
    "The store subscription has expired. Contact the administrator to renew it.",
  "تاريخ انتهاء الاشتراك": "Subscription end date",
  "اشتراك المتجر": "Store subscription",
  "الاشتراك قريب الانتهاء": "Subscription ending soon",
  "تنبيه: الاشتراك قريب الانتهاء": "Subscription ending soon",
  "لم يحدد الأدمن تاريخ انتهاء الاشتراك بعد.":
    "The admin has not set an expiry date yet.",
  "باقي يوم واحد": "1 day left",
  باقي: "left",
  أيام: "days",
  يوم: "day",
  "غير محدد": "Not set",
  منتهي: "Expired",
  "انتهاء الاشتراك (بتوقيت الرياض)": "Subscription expiry (Riyadh time)",
  "يظل المتجر فعالًا حتى نهاية اليوم المحدد. يظهر تنبيه لصاحب المتجر خلال آخر 5 أيام.":
    "The store stays active through the selected day. The owner is warned during the final 5 days.",
  "مدد الاشتراك من التعديل أولًا": "Extend the subscription in Edit first.",
});
const reverseTranslations = Object.fromEntries(
  Object.entries(translations).map(([ar, en]) => [en, ar]),
);
Object.assign(translations, {
  "أيقونة الموقع والتطبيق": "Site and app icon",
  "تظهر بدل حرف الشعار في صفحة الدخول ولوحة الأدمن.":
    "Replaces the letter mark on the login page and admin dashboard.",
  "معاينة أيقونة الموقع": "Site icon preview",
  "إزالة الأيقونة المرفوعة": "Remove uploaded icon",
  "مكتبة الثيمات الجاهزة": "Ready-made theme library",
  "اختر مظهرًا لمساحة الأدمن أو طبّقه على متجر. يمكنك أيضًا إنشاء ثيم وحفظه للمكتبة.":
    "Choose a look for the admin dashboard or a store. You can also create and save a theme.",
  "ثيماتك الخاصة": "Your themes",
  "احفظ ألوانك مرة، وستظهر لك في اختيار ثيم المتجر وبطاقة العميل.":
    "Save your colors once and they will be available for stores and customer cards.",
  "إضافة ثيم": "Add theme",
  "لم تضف ثيمات خاصة بعد.": "No custom themes yet.",
  "ثيم جديد": "New theme",
  "اسم الثيم": "Theme name",
  "وصف قصير": "Short description",
  "مثال: هواء البحر": "Example: Sea breeze",
  "أزرق هادئ ولمسات فاتحة": "Calm blue with light accents",
  "خلفية الصفحات": "Page background",
  "اللون البارز": "Accent color",
  "النص فوق اللون البارز": "Text on accent",
  "قسم بطاقة العميل الداكن": "Customer card dark panel",
  "النص فوق القسم الداكن": "Text on dark panel",
  "الشريط الجانبي": "Sidebar",
  "نص الشريط الجانبي": "Sidebar text",
  الحدود: "Borders",
  "النص الثانوي": "Secondary text",
  "اختر اللون من المربع أو أدخل قيمته الدقيقة بصيغة HEX مثل #203040.":
    "Choose a color or enter its exact HEX value, such as #203040.",
  "حفظ الثيم": "Save theme",
  "الثيمات تُحفظ في بيانات الموقع وتُطبّق على لوحة الأدمن أو أي متجر تختاره، بما في ذلك بطاقة العميل وشاشة المتجر.":
    "Themes are saved in site data and can be applied to the admin dashboard or any store, including its customer card and display screen.",
  "تعديل الثيم": "Edit theme",
  "تم حفظ تعديلات الثيم": "Theme changes saved",
  "تم حفظ الثيم وإضافته للمكتبة": "Theme saved to the library",
  "تم حذف الثيم": "Theme deleted",
  "تم تطبيق الثيم على لوحة الأدمن": "Theme applied to the admin dashboard",
});
for (const [ar, en] of Object.entries(translations))
  reverseTranslations[en] = ar;
Object.assign(translations, {
  "فعّل صوت الجاهزية": "Enable ready sound",
  "صوت الجاهزية مفعّل": "Ready sound enabled",
  "نغمة قصيرة عند بقاء بطاقة الطلب مفتوحة.":
    "A short chime while the order card stays open.",
  "تعذر تشغيل الصوت في هذا المتصفح.":
    "Sound could not be enabled in this browser.",
  "تم استلام الطلب": "Order received",
  "شكراً لزيارتك": "Thank you for visiting",
});
for (const [ar, en] of Object.entries({
  "فعّل صوت الجاهزية": "Enable ready sound",
  "صوت الجاهزية مفعّل": "Ready sound enabled",
  "نغمة قصيرة عند بقاء بطاقة الطلب مفتوحة.":
    "A short chime while the order card stays open.",
  "تعذر تشغيل الصوت في هذا المتصفح.":
    "Sound could not be enabled in this browser.",
  "تم استلام الطلب": "Order received",
  "شكراً لزيارتك": "Thank you for visiting",
}))
  reverseTranslations[en] = ar;
Object.assign(translations, {
  "عناصر بطاقة العميل": "Customer card elements",
  "أظهر أو أخفِ أي عنصر، وانقله بين قسم الحالة وقسم التفاصيل، ثم اختر ترتيبه.":
    "Show or hide elements, move them between the status and details areas, and set their order.",
  "تصدير البطاقة يحفظ مواضع العناصر فقط. أزرار JSON أعلى المحرر تحفظ الثيم الكامل بألوانه وخطوطه.":
    "Card export saves element visibility and placement only. The JSON buttons above export the full theme, including colors and fonts.",
  "إظهار العنصر": "Show element",
  "الموضع داخل البطاقة": "Card area",
  "ترتيب العنصر": "Element order",
  "اسم المتجر وشريط اللغة": "Store name and language bar",
  "حالة الطلب الحالية": "Current order status",
  "مراحل الطلب": "Order progress",
  "زر إشعارات الجاهزية": "Ready notifications",
  "زر صوت الجاهزية": "Ready sound",
  "رسالة الشكر والتقييم": "Thank-you and review message",
  "رقم الطلب": "Order number",
  "اسم العميل": "Customer name",
  "شعار المتجر": "Store logo",
  الفاصل: "Divider",
  "تفاصيل الأصناف": "Order items",
  "مدة التحضير": "Preparation time",
  "قسم الحالة": "Status area",
  "قسم التفاصيل": "Details area",
  "الموضع 1": "Position 1",
  "الموضع 2": "Position 2",
  "الموضع 3": "Position 3",
  "الموضع 4": "Position 4",
  "الموضع 5": "Position 5",
  "الموضع 6": "Position 6",
  "الموضع 7": "Position 7",
  "الموضع 8": "Position 8",
  "الموضع 9": "Position 9",
  "تقويس بطاقة العميل": "Customer card corner radius",
  "الحشو الداخلي للبطاقة": "Customer card padding",
});
for (const [ar, en] of Object.entries({
  "عناصر بطاقة العميل": "Customer card elements",
  "أظهر أو أخفِ أي عنصر، وانقله بين قسم الحالة وقسم التفاصيل، ثم اختر ترتيبه.":
    "Show or hide elements, move them between the status and details areas, and set their order.",
  "تصدير البطاقة يحفظ مواضع العناصر فقط. أزرار JSON أعلى المحرر تحفظ الثيم الكامل بألوانه وخطوطه.":
    "Card export saves element visibility and placement only. The JSON buttons above export the full theme, including colors and fonts.",
  "إظهار العنصر": "Show element",
  "الموضع داخل البطاقة": "Card area",
  "ترتيب العنصر": "Element order",
  "اسم المتجر وشريط اللغة": "Store name and language bar",
  "حالة الطلب الحالية": "Current order status",
  "مراحل الطلب": "Order progress",
  "زر إشعارات الجاهزية": "Ready notifications",
  "زر صوت الجاهزية": "Ready sound",
  "رسالة الشكر والتقييم": "Thank-you and review message",
  "رقم الطلب": "Order number",
  "اسم العميل": "Customer name",
  "شعار المتجر": "Store logo",
  الفاصل: "Divider",
  "تفاصيل الأصناف": "Order items",
  "مدة التحضير": "Preparation time",
  "قسم الحالة": "Status area",
  "قسم التفاصيل": "Details area",
  "الموضع 1": "Position 1",
  "الموضع 2": "Position 2",
  "الموضع 3": "Position 3",
  "الموضع 4": "Position 4",
  "الموضع 5": "Position 5",
  "الموضع 6": "Position 6",
  "الموضع 7": "Position 7",
  "الموضع 8": "Position 8",
  "الموضع 9": "Position 9",
  "تقويس بطاقة العميل": "Customer card corner radius",
  "الحشو الداخلي للبطاقة": "Customer card padding",
}))
  reverseTranslations[en] = ar;
function uiLocale() {
  return getLanguagePreference() === "en" ? "en-US" : "ar-SA";
}
/** يترجم النصوص والعناصر الجديدة ويحافظ على اتجاه الصفحة وفق اللغة المختارة. */
function applyLanguage(root = document) {
  const language = getLanguagePreference();
  document.documentElement.lang = language;
  document.documentElement.dir = language === "en" ? "ltr" : "rtl";
  // قد تصل مراقبة التغييرات إلى عقدة أزيلت من الصفحة؛ تجاهلها بأمان.
  if (!root || ![Node.DOCUMENT_NODE, Node.ELEMENT_NODE].includes(root.nodeType))
    root = document.body || document;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const original = node.nodeValue,
      trimmed = original.trim();
    if (!trimmed) continue;
    const translated =
      language === "en" ? translations[trimmed] : reverseTranslations[trimmed];
    if (translated) node.nodeValue = original.replace(trimmed, translated);
  }
  root
    .querySelectorAll?.(
      "input[placeholder],textarea[placeholder],button[aria-label]",
    )
    .forEach((el) => {
      for (const attr of ["placeholder", "aria-label"]) {
        const value = el.getAttribute(attr);
        if (value) {
          const translated =
            language === "en"
              ? translations[value]
              : reverseTranslations[value];
          if (translated) el.setAttribute(attr, translated);
        }
      }
    });
  if (root === document.body && !window.__stepLanguageObserver) {
    window.__stepLanguageObserver = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "characterData")
          applyLanguage(record.target.parentElement || document.body);
        else
          for (const added of record.addedNodes)
            if (added.nodeType === Node.ELEMENT_NODE) applyLanguage(added);
      }
    });
    window.__stepLanguageObserver.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }
}
function languageToggle() {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "button soft language-toggle";
  const update = () => {
    button.textContent =
      getLanguagePreference() === "ar" ? "English" : "العربية";
  };
  update();
  button.onclick = () => {
    setLanguagePreference(getLanguagePreference() === "ar" ? "en" : "ar");
    applyLanguage(document.body);
    update();
  };
  return button;
}
// -----------------------------------------------------------------------------
// نافذة المحادثة والتنبيهات بين الأدمن والمتجر
// -----------------------------------------------------------------------------
function openDirectChat(shopId, shopName, isAdmin = false) {
  if (!isAdmin) window.shopChatLastOpened = new Date().toISOString();
  document.getElementById("directChat")?.remove();
  clearInterval(chatPollTimer);
  document.getElementById("shopChatLaunch")?.classList.add("active");
  const endpoint = isAdmin
      ? `/api/admin/shops/${encodeURIComponent(shopId)}/chat`
      : "/api/shop/chat",
    readEndpoint = `${endpoint}?read=1`;
  const box = document.createElement("section");
  box.id = "directChat";
  box.className = "direct-chat t-panel-slide";
  box.dataset.open = "false";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute(
    "aria-label",
    isAdmin ? `محادثة ${shopName}` : "التواصل مع الأدمن",
  );
  box.innerHTML = `<header><div><strong>${isAdmin ? `محادثة ${esc(shopName)}` : "تواصل مع الأدمن"}</strong><small>${isAdmin ? "رسائل هذا المتجر" : "نحن هنا لمساعدتك"}</small></div><button type="button" class="close" aria-label="إغلاق">${window.StepIcons.svg("close",18)}</button></header><div class="direct-chat-messages" aria-live="polite"><div class="loading-row">جاري تحميل المحادثة…</div></div><form class="direct-chat-compose"><textarea class="input" name="text" rows="2" maxlength="1000" placeholder="اكتب رسالتك…" required></textarea><button class="button primary" type="submit">إرسال</button></form>`;
  document.body.append(box);
  requestAnimationFrame(() => {
    if (box.isConnected) box.dataset.open = "true";
  });
  box.querySelector(".close").onclick = () => {
    box.dataset.open = "false";
    document.getElementById("shopChatLaunch")?.classList.remove("active");
    setTimeout(
      () => {
        box.remove();
        clearInterval(chatPollTimer);
      },
      parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
          "--panel-close-dur",
        ),
      ) || 350,
    );
  };
  const messages = box.querySelector(".direct-chat-messages");
  let lastId = null;
  const refresh = async () => {
    try {
      const data = await api(readEndpoint);
      const next = data.messages || [],
        latest = next.at(-1)?.id || "";
      if (latest !== lastId) {
        messages.innerHTML = next.length
          ? next
              .map(
                (m) =>
                  `<article class="chat-message ${m.sender === "admin" ? "mine" : ""}"><strong>${esc(m.senderName)}</strong><p>${esc(m.text)}</p><small>${new Date(m.createdAt).toLocaleString(uiLocale())}</small></article>`,
              )
              .join("")
          : '<div class="empty">لا توجد رسائل. ابدأ المحادثة هنا.</div>';
        messages.scrollTop = messages.scrollHeight;
        lastId = latest;
      }
    } catch (e) {
      messages.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  };
  box.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      field = form.elements.text,
      text = field.value.trim();
    if (!text) return;
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      await api(endpoint, { method: "POST", body: json({ text }) });
      field.value = "";
      await refresh();
    } catch (err) {
      toast(err.message);
    } finally {
      button.disabled = false;
    }
  };
  refresh();
  chatPollTimer = setInterval(refresh, 2500);
  if ("Notification" in window && Notification.permission === "default")
    Notification.requestPermission().catch(() => {});
}
function setupAdminChatAlerts() {
  clearInterval(chatInboxTimer);
  const poll = async () => {
    try {
      const { chats } = await api("/api/admin/chat/inbox");
      for (const chat of chats) {
        const latest = chat.latest;
        if (
          latest?.sender === "shop" &&
          chatLastSeen[chat.id] &&
          latest.createdAt > chatLastSeen[chat.id]
        ) {
          const message = `${chat.name}: ${latest.text}`;
          toast(message);
          if ("Notification" in window && Notification.permission === "granted")
            new Notification(`رسالة من ${chat.name}`, {
              body: latest.text,
              icon: "/icon.svg",
            });
        }
        if (latest) chatLastSeen[chat.id] = latest.createdAt;
        document
          .querySelectorAll(`[data-chat="${CSS.escape(chat.id)}"]`)
          .forEach((button) => {
            button.textContent = chat.unread
              ? `المحادثة · ${chat.unread}`
              : "المحادثة";
          });
      }
    } catch {}
  };
  poll();
  chatInboxTimer = setInterval(poll, 5000);
}
function setupShopChatAlerts() {
  clearInterval(window.shopChatAlertTimer);
  const poll = async () => {
    try {
      const { messages = [] } = await api("/api/shop/chat"),
        latest = messages.at(-1);
      const isNew =
        latest?.sender === "admin" &&
        chatLastSeen.__shop &&
        latest.createdAt > chatLastSeen.__shop;
      if (isNew) {
        toast("رسالة جديدة من الأدمن");
        if ("Notification" in window && Notification.permission === "granted")
          new Notification("رسالة جديدة من الأدمن", {
            body: latest.text,
            icon: "/icon.svg",
          });
      }
      if (latest) chatLastSeen.__shop = latest.createdAt;
      const button = document.getElementById("shopChatLaunch"),
        hasNew =
          latest?.sender === "admin" &&
          latest.createdAt > (window.shopChatLastOpened || "");
      if (button) {
        button.classList.toggle("has-new-message", hasNew);
        const badge = button.querySelector(".t-badge");
        if (badge) badge.dataset.open = String(!!hasNew);
      }
    } catch {}
  };
  poll();
  window.shopChatAlertTimer = setInterval(poll, 6000);
}
// -----------------------------------------------------------------------------
// بناء الهوية المشتركة، القائمة، وشاشة تسجيل الدخول
// -----------------------------------------------------------------------------
function brandLogo() {
  const mode =
      document.documentElement.dataset.themeMode === "dark" ? "dark" : "light",
    assets =
      (window.currentUser?.role === "admin"
        ? window.platformTheme
        : window.themeData?.assignedTheme
      )?.modes?.[mode]?.assets || {};
  return `<img class="brand-mark app-brand-image stap-platform-logo" src="${esc(platformLogoFor(mode, assets))}" alt="Stap">`;
}
function syncSiteIdentity() {
  document.title = `${siteName} | إدارة الطلبات`;
  const description = document.querySelector('meta[name="description"]');
  if (description)
    description.content = `${siteName} لإدارة الطلبات ومتابعتها.`;
  const iconHref = siteIcon || "/assets/stap/app-icon-light.svg";
  for (const selector of ['link[rel="icon"]', 'link[rel="apple-touch-icon"]']) {
    let link = document.querySelector(selector);
    if (!link) {
      link = document.createElement("link");
      link.rel = selector.includes("apple") ? "apple-touch-icon" : "icon";
      document.head.append(link);
    }
    link.href = iconHref;
  }
  const boot = document.querySelector(".boot");
  if (boot) {
    boot.innerHTML = `${brandLogo()}<span>${esc(siteName)}</span>`;
  }
}
function syncPlatformIcon() {
  syncSiteIdentity();
  const mode =
      document.documentElement.dataset.themeMode === "dark" ? "dark" : "light",
    assets = window.platformTheme?.modes?.[mode]?.assets || {};
  document.querySelectorAll(".brand").forEach((container) => {
    const logo = container.querySelector(".stap-platform-logo");
    if (logo) logo.src = platformLogoFor(mode, assets);
    if (container.querySelector(".brand-shop-icon")) return;
    const title = container.querySelector(":scope > span:not(.brand-mark)");
    if (title?.firstChild?.nodeType === Node.TEXT_NODE)
      title.firstChild.textContent = siteName;
  });
  const avatar = document.querySelector(".avatar");
  if (avatar)
    avatar.innerHTML = `<img class="app-avatar-image" src="${esc(siteIcon || "/assets/stap/app-icon-light.svg")}" alt="Stap">`;
}
function platformBrand(tag = brandCopy.adminBrandTag) {
  return `<div class="brand">${brandLogo()}<span>${esc(siteName)}${tag ? `<small>${esc(tag)}</small>` : ""}</span></div>`;
}
function brand(admin = false) {
  if (!admin) {
    const shop = window.storeInfo || {},
      logo =
        shop.iconImage || window.themeResolvedAssets?.storeIcon
          ? `<img class="brand-shop-icon" src="${esc(shop.iconImage || window.themeResolvedAssets.storeIcon)}" alt="">`
          : "";
    return `<div class="brand">${logo}<span>${esc(shop.name || "المتجر")}</span></div>`;
  }
  return platformBrand();
}
function shell(user, active = "home", body = "") {
  const admin = user.role === "admin";
  const storeNav = [
    ["home", "list", "الطلبات"],
    ["menu", "coffee", "قائمة الأصناف"],
    ["design", "brush", "تصميم المتجر"],
  ];
  const nav = admin
    ? [
        ["home", "store", "المتاجر"],
        ["themes", "palette", "محرر الثيمات"],
        ["settings", "settings", "إعدادات النظام"],
      ]
    : storeNav.filter(([id]) =>
        (
          window.storeInfo?.visibleSections || ["home", "menu", "design"]
        ).includes(id),
      );
  const extraTranslations = {
    "التواصل مع الأدمن": "Contact admin",
    "تواصل مع الأدمن": "Contact admin",
    "محادثة الأدمن": "Admin chat",
    "إظهار التواصل لصاحب المتجر": "Show chat for the store owner",
    "يمكن تفعيل المحادثة أو إيقافها لهذا المتجر بشكل مستقل.":
      "Chat can be enabled or disabled for this store.",
    "تخصيص بطاقة العميل": "Customize the customer card",
    "تتكيف البطاقة تلقائياً مع شاشة العميل وتظهر بحجم كبير.":
      "The card automatically adapts to the customer’s screen.",
    "حشو محتوى البطاقة": "Card content padding",
    "تقويس الزوايا": "Corner radius",
    "حجم النص": "Text size",
    "قوة الظل": "Shadow strength",
    "يتغير حجم البطاقة تلقائياً ليلائم شاشة العميل.":
      "The card automatically adapts to the customer’s screen.",
    "تخصيص CSS لكل واجهة": "Custom CSS per page",
    "كل محرر يخص واجهة واحدة. ابدأ المحددات بـ":
      "Each editor applies to one page. Start selectors with",
    "قواعد @media للعرض أو الارتفاع مدعومة؛ الروابط و @import ممنوعة.":
      "Width/height @media rules are supported; URLs and @import are blocked.",
    "واجهة المتجر": "Store dashboard",
    "بطاقة العميل": "Customer card",
    "شاشة البانر وQR": "Banner and QR screen",
    "نحن هنا لمساعدتك": "We’re here to help",
    "جاري تحميل المحادثة…": "Loading conversation…",
    "لا توجد رسائل. ابدأ المحادثة هنا.":
      "No messages yet. Start the conversation here.",
    "اكتب رسالة…": "Write a message…",
    إرسال: "Send",
  };
  Object.assign(translations, extraTranslations);
  for (const [arabic, english] of Object.entries(extraTranslations))
    reverseTranslations[english] = arabic;
  if (!admin && window.storeInfo?.chatEnabled !== false)
    nav.push(["chat", "message", "التواصل مع الأدمن"]);
  const displayName = admin
    ? user.displayName || user.name || user.username
    : user.name || user.username;
  app.innerHTML = `<div class="shell"><aside class="rail">${brand(admin)}<div class="rail-label">${esc(brandCopy.workspaceLabel)}</div><nav class="rail-nav">${nav.map(([id, ico, label]) => `<button class="nav-item ${id === active ? "active" : ""}" ${id === "chat" ? 'id="shopChatLaunch" type="button" aria-label="التواصل مع الأدمن" title="التواصل مع الأدمن"' : 'data-page="' + id + '"'}><span class="nav-ico">${window.StepIcons.svg(ico, 20)}${id === "chat" ? '<span class="t-badge" data-open="false"><span class="t-badge-dot"></span></span>' : ""}</span><span class="nav-text">${label}</span></button>`).join("")}</nav><div class="rail-bottom"><strong>${esc(displayName)}</strong>${esc(admin ? brandCopy.adminFooter : brandCopy.shopFooter)}<br>${esc(siteName)} · ${esc(brandCopy.workLabel)}</div></aside><main class="work"><header class="topline"><div><div class="eyebrow">${admin ? "مساحة الأدمن" : "مساحة المتجر"}</div><h1 class="page-title" id="pageTitle">${admin ? "المتاجر" : "إدارة الطلبات"}</h1></div><div class="top-actions"><button class="icon-button" id="refreshBtn" aria-label="تحديث">${window.StepIcons.svg("refresh", 20)}</button>${admin ? `<div class="profile"><div class="avatar">${siteIcon ? `<img class="app-avatar-image" src="${esc(siteIcon)}" alt="">` : esc(brandCopy.brandMark)}</div><div><strong>${esc(displayName)}</strong><small>سوبر أدمن</small></div></div>` : ""}<button class="button soft" id="logoutBtn"><span>${window.StepIcons.svg("logout", 16)}</span> خروج</button></div></header><section id="view">${body}</section></main></div>`;
  document.getElementById("logoutBtn").onclick = async () => {
    await api("/api/auth/logout", { method: "POST" });
    location.href = "/";
  };
  document.getElementById("refreshBtn").onclick = () => location.reload();
  app
    .querySelectorAll("[data-page]")
    .forEach(
      (btn) =>
        (btn.onclick = () =>
          admin
            ? adminView(btn.dataset.page, user)
            : storeView(btn.dataset.page, user)),
    );
  if (!admin && window.storeInfo?.chatEnabled !== false) {
    document.getElementById("shopChatLaunch").onclick = () =>
      openDirectChat("", window.storeInfo?.name || "المتجر", false);
    setupShopChatAlerts();
  } else if (admin) setupAdminChatAlerts();
  document.getElementById("logoutBtn").before(languageToggle());
  applyLanguage(document.body);
}
function login(initialMessage = "") {
  window.currentUser = null;
  delete document.documentElement.dataset.adminTheme;
  app.innerHTML = `<main class="login-wrap"><section class="login-art">${platformBrand(brandCopy.loginBrandTag)}<h2 id="loginHeadline"></h2><p id="loginIntro"></p><div class="art-mark" aria-hidden="true"><i></i><i></i><i></i></div><div class="art-foot" id="loginBrandTag"></div></section><section class="login-side"><div class="login-box">${platformBrand("")}<h1>مرحبًا بك</h1><p class="login-intro">سجّل الدخول إلى مساحة إدارة الطلبات</p><form id="loginForm" class="form-stack"><div class="field"><label for="username">اسم المستخدم</label><input class="input" id="username" name="username" autocomplete="username" placeholder="مثال: admin" required></div><div class="field"><label for="password">كلمة المرور</label><input class="input" id="password" name="password" type="password" autocomplete="current-password" placeholder="أدخل كلمة المرور" required></div><div class="error" id="loginError"></div><button class="button primary" type="submit">دخول إلى لوحة العمل ${window.StepIcons.svg("arrow-left",18)}</button></form><div class="secure-note">${window.StepIcons.svg("shield",18)}<span>اتصال خاص وجلسة آمنة. أنشئ حسابات المتاجر من لوحة الأدمن.</span></div></div></section></main>`;
  document.getElementById("loginHeadline").textContent =
    brandCopy.loginHeadline;
  document.getElementById("loginIntro").textContent = brandCopy.loginIntro;
  document.getElementById("loginBrandTag").textContent =
    brandCopy.loginBrandTag;
  const form = document.getElementById("loginForm");
  if (initialMessage)
    document.getElementById("loginError").textContent = initialMessage;
  applyLanguage(document.body);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const error = document.getElementById("loginError");
    error.textContent = "";
    const username = form.username.value,
      password = form.password.value;
    try {
      const data = await api("/api/auth/login", {
        method: "POST",
        body: json({ username, password }),
      });
      if (data.requiresTwoFactor) {
        form.innerHTML =
          '<div class="field"><label for="totpCode">رمز التحقق من تطبيق المصادقة</label><input class="input" id="totpCode" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required></div><div class="error" id="loginError"></div><button class="button primary" type="submit">تأكيد الدخول</button><button class="button soft" id="backToLogin" type="button">رجوع</button>';
        document.getElementById("backToLogin").onclick = () => loginView();
        form.onsubmit = async (ev) => {
          ev.preventDefault();
          const error = document.getElementById("loginError");
          error.textContent = "";
          try {
            const verified = await api("/api/auth/verify-2fa", {
              method: "POST",
              body: json({ code: form.code.value }),
            });
            adminView("home", verified.user);
          } catch (err) {
            error.textContent = err.message;
          }
        };
        return;
      }
      data.user.role === "admin"
        ? adminView("home", data.user)
        : storeView("home", data.user);
    } catch (err) {
      error.textContent = err.message;
    }
  };
}
function stats(items) {
  return `<div class="grid stats">${items.map(([label, value, note]) => `<article class="stat"><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-note">${note || ""}</div></article>`).join("")}</div>`;
}
function sectionHead(title, sub, action = "") {
  return `<div class="section-head"><div><h2 class="section-title">${title}</h2><p class="section-sub">${sub}</p></div>${action}</div>`;
}
// -----------------------------------------------------------------------------
// صفحات الأدمن: إعدادات المنصة والمتاجر وإدارة حسابات المحلات
// -----------------------------------------------------------------------------
async function adminSettingsView(user) {
  const { settings } = await api("/api/admin/settings");
  const body = `${sectionHead("إعدادات النظام", "إعدادات المنصة وحساب السوبر أدمن.")}<div class="admin-settings form-stack"><form id="platformIdentityForm" class="panel card form-stack"><h2 class="section-title">هوية الموقع</h2><label class="field"><span>اسم الموقع</span><input class="input" name="appName" maxlength="40" minlength="2" value="${esc(settings.appName || "STEP")}" required></label><label class="field"><span>أيقونة مخصصة للمنصة (اختياري)</span><input class="input" name="icon" type="file" accept="image/jpeg,image/png,image/webp"></label><img class="app-icon-preview" src="${esc(siteIcon || "/assets/stap/app-icon-light.svg")}" alt="أيقونة Stap"><label class="field"><span>اسم السوبر أدمن الظاهر</span><input class="input" name="adminDisplayName" maxlength="60" value="${esc(settings.adminDisplayName || "")}"></label><button class="button primary">حفظ الهوية</button></form><section class="panel card form-stack"><h2 class="section-title">الثيمات والخطوط</h2><p class="section-sub">الثيم الافتراضي وهوية المنصة وثيم كل متجر تُدار من محرر الثيمات. التعديلات تحفظ كمسودات قبل النشر.</p><button class="button soft" id="openThemeEditor">فتح محرر الثيمات</button></section><section class="panel card form-stack"><h2 class="section-title">تعديل النصوص</h2><form id="textOverrideForm" class="brand-copy-grid"><label class="field"><span>النص الحالي</span><input class="input" name="source" maxlength="120" required></label><label class="field"><span>النص البديل</span><input class="input" name="replacement" maxlength="120" required></label><button class="button primary">حفظ النص</button></form><div class="style-preset-list">${
    Object.entries(settings.textOverrides || {})
      .map(
        ([source, replacement], index) =>
          `<article class="style-preset-row"><div><strong>${esc(source)}</strong><small>← ${esc(replacement)}</small></div><button class="mini-button del" type="button" data-text-override="${index}">حذف</button></article>`,
      )
      .join("") || '<p class="completed-empty">لا توجد تعديلات نصية.</p>'
  }</div></section><form id="adminPasswordForm" class="panel card form-stack"><h2 class="section-title">تغيير كلمة مرور السوبر أدمن</h2><label class="field"><span>كلمة المرور الحالية</span><input class="input" name="currentPassword" type="password" autocomplete="current-password" required></label><label class="field"><span>كلمة المرور الجديدة</span><input class="input" name="newPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>${settings.twoFactorEnabled ? '<label class="field"><span>رمز المصادقة</span><input class="input" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label>' : ""}<button class="button primary">تحديث كلمة المرور</button></form><section class="panel card form-stack"><h2 class="section-title">التحقق بخطوتين</h2><p class="section-sub">طبقة حماية إضافية لحساب السوبر أدمن.</p>${settings.twoFactorEnabled ? '<p class="inline-alert">التحقق بخطوتين مفعّل.</p><button class="button soft" id="disableAdmin2fa" type="button">إيقاف التحقق بخطوتين</button>' : '<button class="button soft" id="enableAdmin2fa" type="button">إعداد التحقق بخطوتين</button>'}<div id="twoFactorSetup" class="form-stack"></div></section></div>`;
  shell(user, "settings", body);
  document.getElementById("pageTitle").textContent = "إعدادات النظام";
  applyAdminTheme();
  document.getElementById("openThemeEditor").onclick = () =>
    adminView("themes", user);
  document.getElementById("platformIdentityForm").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      const icon = form.elements.icon.files[0]
        ? await compressShopImage(form.elements.icon.files[0], 512)
        : "";
      const result = await api("/api/admin/settings", {
        method: "PATCH",
        body: json({
          appName: form.elements.appName.value.trim(),
          adminDisplayName: form.elements.adminDisplayName.value.trim(),
          ...(icon
            ? { branding: { ...settings.branding, appIcon: icon } }
            : {}),
        }),
      });
      siteName = result.settings.appName;
      siteIcon = result.settings.branding.appIcon || "";
      user.displayName = result.settings.adminDisplayName;
      syncPlatformIcon();
      toast("تم حفظ الهوية");
      adminSettingsView(user);
    } catch (error) {
      toast(error.message);
    }
  };
  document.getElementById("textOverrideForm").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      next = {
        ...(settings.textOverrides || {}),
        [form.elements.source.value.trim()]:
          form.elements.replacement.value.trim(),
      };
    try {
      await api("/api/admin/settings", {
        method: "PATCH",
        body: json({ textOverrides: next }),
      });
      textOverrides = next;
      toast("تم حفظ النص");
      adminSettingsView(user);
    } catch (error) {
      toast(error.message);
    }
  };
  app.querySelectorAll("[data-text-override]").forEach(
    (button) =>
      (button.onclick = async () => {
        const source = Object.keys(settings.textOverrides || {})[
          Number(button.dataset.textOverride)
        ];
        if (source === undefined) return;
        const next = { ...settings.textOverrides };
        delete next[source];
        try {
          await api("/api/admin/settings", {
            method: "PATCH",
            body: json({ textOverrides: next }),
          });
          textOverrides = next;
          adminSettingsView(user);
        } catch (error) {
          toast(error.message);
        }
      }),
  );
  document.getElementById("adminPasswordForm").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      await api("/api/admin/password", {
        method: "POST",
        body: json({
          currentPassword: form.elements.currentPassword.value,
          newPassword: form.elements.newPassword.value,
          code: form.elements.code?.value,
        }),
      });
      form.reset();
      toast("تم تغيير كلمة المرور");
    } catch (error) {
      toast(error.message);
    }
  };
  document
    .getElementById("enableAdmin2fa")
    ?.addEventListener("click", async () => {
      const currentPassword = prompt("أدخل كلمة المرور الحالية للتأكيد");
      if (!currentPassword) return;
      try {
        const data = await api("/api/admin/2fa/setup", {
          method: "POST",
          body: json({ currentPassword }),
        });
        const host = document.getElementById("twoFactorSetup");
        host.innerHTML = `<p>امسح الرمز بتطبيق المصادقة ثم أدخل الرمز الظاهر فيه.</p><img class="totp-qr" src="${data.qr}" alt="رمز إعداد المصادقة"><code class="totp-secret">${esc(data.secret)}</code><form id="enableTotpForm" class="form-stack"><input class="input" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required><button class="button primary">تأكيد التفعيل</button></form>`;
        document.getElementById("enableTotpForm").onsubmit = async (ev) => {
          ev.preventDefault();
          try {
            await api("/api/admin/2fa/enable", {
              method: "POST",
              body: json({ code: ev.currentTarget.elements.code.value }),
            });
            adminSettingsView(user);
          } catch (error) {
            toast(error.message);
          }
        };
      } catch (error) {
        toast(error.message);
      }
    });
  document
    .getElementById("disableAdmin2fa")
    ?.addEventListener("click", async () => {
      const currentPassword = prompt("كلمة المرور الحالية"),
        code = prompt("رمز تطبيق المصادقة");
      if (!currentPassword || !code) return;
      try {
        await api("/api/admin/2fa/disable", {
          method: "POST",
          body: json({ currentPassword, code }),
        });
        adminSettingsView(user);
      } catch (error) {
        toast(error.message);
      }
    });
}
/** يبني لوحة الأدمن مع أقسام الإدارة في صفحة عمل واحدة. */
async function adminView(
  page = "home",
  user = { username: "admin", role: "admin" },
) {
  window.currentUser = user;
  if (!window.adminThemeLoaded) {
    const [settings, platform] = await Promise.all([
      api("/api/admin/settings").catch(() => ({
        settings: { customFonts: [] },
      })),
      api("/api/admin/theme-builder?target=platform").catch(() => null),
    ]);
    setThemeCatalog([], settings.settings.customFonts);
    window.platformTheme =
      platform?.published || window.ThemeSystem.DEFAULT_THEME;
    window.adminThemeLoaded = true;
  }
  applyAdminTheme();
  if (page === "themes") {
    shell(user, "themes", "");
    document.getElementById("pageTitle").textContent = "محرر الثيمات";
    return window.openThemeBuilder(user);
  }
  if (page === "settings") return adminSettingsView(user);
  if (page === "orders") return adminShopOrdersView(window.adminShop, user);
  const all = (await api("/api/admin/shops")).shops,
    english = getLanguagePreference() === "en";
  const active = all.filter((s) => s.active).length;
  const today = all.filter(
    (s) => new Date(s.createdAt).toDateString() === new Date().toDateString(),
  ).length;
  const body = `${stats([
    ["إجمالي المتاجر", all.length, "مساحات العمل المنشأة"],
    ["متاجر نشطة", active, "تعمل الآن"],
    ["متاجر متوقفة", all.length - active, "يمكن تفعيلها"],
    ["أضيفت اليوم", today, "هذا اليوم"],
  ])}${sectionHead("المتاجر", "إدارة المتاجر والحسابات والأصناف والطلبات والتصميم من صفحة واحدة.", `<button class="button primary" id="addShopBtn">${window.StepIcons.svg("plus",18)} إضافة متجر</button>`)}<div class="panel table-wrap shop-admin-table-wrap"><table class="table shop-admin-table"><thead><tr><th>المتجر</th><th>اسم المستخدم</th><th>شاشة الطلب</th><th>المظهر</th><th>الاشتراك</th><th>الحالة</th><th>إدارة</th></tr></thead><tbody>${all.length ? all.map((s) => `<tr><td><div class="shopcell">${s.iconImage ? `<img class="shop-avatar shop-avatar-image" src="${esc(s.iconImage)}" alt="">` : '<span class="shop-avatar">${window.StepIcons.svg("store",20)}</span>'}<span>${esc(s.name)}<small class="subtle" style="display:block">أُضيف ${new Date(s.createdAt).toLocaleDateString(uiLocale())}</small></span></div></td><td>${esc(s.username)}</td><td><a class="table-link" target="_blank" href="/screen/${encodeURIComponent(s.slug)}">شاشة الطلبات ${window.StepIcons.svg("arrow-up-right",14)}</a></td><td>${s.orderMode === "custom" ? "طلب يدوي" : "قائمة أصناف"} · ${themeLabel(s.theme)}</td><td>${!s.subscriptionEndDate ? (english ? "Not set" : "غير محدد") : s.subscriptionExpired ? (english ? "Expired" : "منتهي") : english ? `${s.subscriptionDaysRemaining} days left · Until ${new Date(`${s.subscriptionEndDate}T00:00:00`).toLocaleDateString(uiLocale())}` : `باقي ${s.subscriptionDaysRemaining} يوم · ${new Date(`${s.subscriptionEndDate}T00:00:00`).toLocaleDateString(uiLocale())}`}</td><td><span class="pill ${s.subscriptionExpired || !s.active ? "off" : ""}">${s.subscriptionExpired ? "منتهي" : s.active ? "نشط" : "متوقف"}</span></td><td><div class="row-actions"><button class="mini-button" data-orders="${esc(s.id)}">الطلبات</button><button class="mini-button" data-chat="${esc(s.id)}">المحادثة</button><button class="mini-button" data-card-target="${esc(s.id)}">بطاقة العميل</button><button class="mini-button" data-edit="${esc(s.id)}">تعديل</button><button class="mini-button" data-menu="${esc(s.id)}">الأصناف</button><button class="mini-button" data-toggle="${esc(s.id)}" data-active="${s.active}" ${s.subscriptionExpired ? 'disabled title="مدد الاشتراك من التعديل أولًا"' : ""}>${s.active ? "إيقاف" : "تفعيل"}</button><button class="mini-button del" data-delete="${esc(s.id)}">حذف</button></div></td></tr>`).join("") : `<tr><td colspan="7" class="empty">لا توجد متاجر بعد. ابدأ بإضافة أول متجر.</td></tr>`}</tbody></table></div><div class="inline-alert" style="margin-top:14px">الأدمن سوبر أدمن: صلاحية كاملة لإدارة حسابات المتاجر وأصنافها وطلباتها وتصميمها. رابط تقييم Google Maps يحدده الأدمن فقط.</div>`;
  shell(user, "home", body);
  document.getElementById("pageTitle").textContent = "المتاجر";
  document.getElementById("addShopBtn").onclick = () => shopModal();
  app.querySelectorAll("[data-orders]").forEach(
    (b) =>
      (b.onclick = () => {
        window.adminShop = all.find((s) => s.id === b.dataset.orders);
        adminShopOrdersView(window.adminShop, user);
      }),
  );
  app.querySelectorAll("[data-chat]").forEach(
    (b) =>
      (b.onclick = () => {
        const shop = all.find((s) => s.id === b.dataset.chat);
        if (shop) openDirectChat(shop.id, shop.name, true);
      }),
  );
  app.querySelectorAll("[data-card-target]").forEach(
    (button) =>
      (button.onclick = () => {
        const shop = all.find((item) => item.id === button.dataset.cardTarget);
        if (!shop) return;
        shell(user, "themes", "");
        document.getElementById("pageTitle").textContent = "محرر الثيمات";
        window.openThemeBuilder(user, {
          target: "shop",
          shopId: shop.id,
          surface: "customerCard",
        });
      }),
  );
  app
    .querySelectorAll("[data-edit]")
    .forEach(
      (b) =>
        (b.onclick = () => shopModal(all.find((s) => s.id === b.dataset.edit))),
    );
  app.querySelectorAll("[data-menu]").forEach(
    (b) =>
      (b.onclick = () =>
        catalogDialog(
          all.find((s) => s.id === b.dataset.menu),
          true,
        )),
  );
  app.querySelectorAll("[data-toggle]").forEach(
    (b) =>
      (b.onclick = async () => {
        try {
          await api(`/api/admin/shops/${b.dataset.toggle}`, {
            method: "PATCH",
            body: json({ active: b.dataset.active !== "true" }),
          });
          toast("تم تحديث حالة المتجر");
          adminView(page, user);
        } catch (e) {
          toast(e.message);
        }
      }),
  );
  app.querySelectorAll("[data-delete]").forEach(
    (b) =>
      (b.onclick = async () => {
        if (!confirm("سيتم حذف المتجر وطلباته. هل تريد المتابعة؟")) return;
        await api(`/api/admin/shops/${b.dataset.delete}`, { method: "DELETE" });
        toast("تم حذف المتجر");
        adminView(page, user);
      }),
  );
}
// -----------------------------------------------------------------------------
// تشغيل المتجر: متابعة الطلبات وإدارة الأصناف وإنشاء طلب جديد
// -----------------------------------------------------------------------------
async function adminShopOrdersView(shop, user) {
  if (!shop) {
    toast("اختر متجرًا أولاً");
    return adminView("shops", user);
  }
  const { orders } = await api(
    `/api/admin/shops/${encodeURIComponent(shop.id)}/orders`,
  );
  const active = orders.filter((order) => order.status !== "completed"),
    completed = orders.filter((order) => order.status === "completed");
  const renderOrder = (o) =>
    `<article class="order-card"><div class="order-no">#${esc(o.number)}</div><div><div class="order-title">${o.customerName ? `<span class="subtle">${esc(o.customerName)} · </span>` : ""}${esc(o.item)}</div><div class="order-meta">${new Date(o.createdAt).toLocaleString(uiLocale())} · ${o.prepMinutes ? `تحضير نحو ${o.prepMinutes} د` : "طلب يدوي"}</div></div><div class="order-status ${o.status === "ready" ? "ready" : o.status === "preparing" ? "preparing" : ""}">${labels[o.status]}</div><div class="status-actions">${o.status === "queued" ? `<button class="button soft admin-order-status" data-id="${esc(o.id)}" data-next="preparing">بدء التحضير</button>` : o.status === "preparing" ? `<button class="button lime admin-order-status" data-id="${esc(o.id)}" data-next="ready">جاهز للاستلام</button>` : o.status === "ready" ? `<button class="button primary admin-order-status" data-id="${esc(o.id)}" data-next="completed">تأكيد التسليم</button>` : ""}</div></article>`;
  const body = `${sectionHead(`طلبات ${esc(shop.name)}`, "سوبر أدمن: عرض وتحديث كل طلبات المتجر.", `<button class="button soft" id="backToShops">${window.StepIcons.svg("arrow-right",18)} المتاجر</button><button class="button primary" id="adminCreateOrder" ${shop.active ? "" : "disabled"}>${window.StepIcons.svg("plus",18)} طلب جديد</button>`)}<div class="order-list">${active.length ? active.map(renderOrder).join("") : `<div class="panel empty active-empty"><strong>لا توجد طلبات حالية</strong><span>أنشئ طلبًا لهذا المتجر أو راجع المكتمل.</span></div>`}</div><section class="completed-orders"><div class="completed-head"><strong>الطلبات المكتملة <span>${completed.length}</span></strong><button class="mini-button del" id="adminClearCompleted" ${completed.length ? "" : "disabled"}>تصفير المكتمل</button></div>${completed.length ? `<details><summary>عرض الطلبات المكتملة</summary><div class="order-list">${completed.map(renderOrder).join("")}</div></details>` : `<p class="completed-empty">لا توجد طلبات مكتملة حاليًا.</p>`}</section><div class="grid content-grid"><article class="panel card"><div class="eyebrow">إدارة المتجر بالكامل</div><p class="section-sub">تعديل بيانات الحساب ورابط Google Maps والتصميم وطريقة استقبال الطلبات، وإدارة قائمة الأصناف.</p><div class="row-actions"><button class="mini-button" id="adminEditShop">بيانات المتجر</button><button class="mini-button" id="adminEditItems">قائمة الأصناف</button><a class="mini-button" target="_blank" href="/screen/${encodeURIComponent(shop.slug)}">شاشة QR ↗</a></div></article></div>`;
  shell(user, "shops", body);
  document.getElementById("pageTitle").textContent = `طلبات ${shop.name}`;
  document.getElementById("backToShops").onclick = () =>
    adminView("shops", user);
  document.getElementById("adminCreateOrder").onclick = () =>
    storeOrderModal(user, shop);
  document.getElementById("adminClearCompleted").onclick = async () => {
    if (
      !completed.length ||
      !confirm(
        `سيتم حذف ${completed.length} طلبًا مكتملًا من ${shop.name}. هل تريد المتابعة؟`,
      )
    )
      return;
    try {
      const result = await api(
        `/api/admin/shops/${encodeURIComponent(shop.id)}/orders/completed`,
        { method: "DELETE" },
      );
      toast(`تم تصفير ${result.cleared} طلب مكتمل`);
      adminShopOrdersView(shop, user);
    } catch (e) {
      toast(e.message);
    }
  };
  document.getElementById("adminEditShop").onclick = () => shopModal(shop);
  document.getElementById("adminEditItems").onclick = () =>
    catalogDialog(shop, true);
  app.querySelectorAll(".admin-order-status").forEach(
    (button) =>
      (button.onclick = async () => {
        button.disabled = true;
        try {
          await api(
            `/api/admin/shops/${encodeURIComponent(shop.id)}/orders/${encodeURIComponent(button.dataset.id)}`,
            { method: "PATCH", body: json({ status: button.dataset.next }) },
          );
          toast("تم تحديث حالة الطلب");
          adminShopOrdersView(shop, user);
        } catch (e) {
          button.disabled = false;
          toast(e.message);
        }
      }),
  );
}
async function compressShopImage(file, maxSide) {
  if (!file) return "";
  if (file.size > 15 * 1024 * 1024)
    throw new Error("اختر صورة حجمها أقل من 15 ميغابايت");
  if (!file.type.startsWith("image/")) throw new Error("اختر ملف صورة صالحًا");
  const image = await createImageBitmap(file),
    scale = Math.min(1, maxSide / Math.max(image.width, image.height)),
    canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const data = canvas.toDataURL("image/webp", 0.82);
  if (data.length > 1_400_000)
    throw new Error("حجم الصورة بعد الضغط كبير؛ اختر صورة أصغر");
  return data;
}
/** نموذج إنشاء متجر أو تحرير إعداداته عبر واجهات الأدمن المحمية. */
function shopModal(shop = null) {
  const editing = !!shop,
    orderMode = shop?.orderMode || "catalog",
    sections = shop?.visibleSections || ["home", "menu", "design"],
    defaultExpiry = new Date(Date.now() + 30 * 86400000)
      .toISOString()
      .slice(0, 10),
    subscriptionEndDate =
      shop?.subscriptionEndDate || (!editing ? defaultExpiry : "");
  const host = document.createElement("div");
  host.className = "modal-backdrop";
  host.innerHTML = `<form class="modal form-stack shop-admin-modal" id="shopForm" method="post" action="/"><div class="modal-head"><div><h2>${editing ? "إدارة كاملة للمتجر" : "إنشاء مساحة متجر"}</h2><p>${editing ? "إعداد الحساب والمظهر والصلاحيات والصور." : "بيانات الدخول ورابط المتجر تنشأ فور الحفظ."}</p></div><button class="close" type="button" data-close aria-label="إغلاق">${window.StepIcons.svg("close",18)}</button></div><div class="field"><label>اسم المتجر</label><input class="input" name="name" value="${esc(shop?.name || "")}" placeholder="مثال: مقهى ندى" required minlength="2"></div><div class="form-grid"><div class="field"><label>اسم المستخدم</label><input class="input" name="username" value="${esc(shop?.username || "")}" placeholder="nada.cafe" required pattern="[A-Za-z0-9_.-]{3,40}"></div><div class="field"><label>${editing ? "كلمة مرور جديدة (اتركها فارغة للإبقاء عليها)" : "كلمة المرور"}</label><input class="input" name="password" type="password" minlength="8" maxlength="128" placeholder="8 خانات على الأقل" ${editing ? "" : "required"}></div></div><div class="field"><label for="subscriptionEndDate">انتهاء الاشتراك (بتوقيت الرياض)</label><input class="input" id="subscriptionEndDate" name="subscriptionEndDate" type="date" value="${esc(subscriptionEndDate)}" required><small>يظل المتجر فعالًا حتى نهاية اليوم المحدد. يظهر تنبيه لصاحب المتجر خلال آخر 5 أيام.</small></div><div class="field"><label>طريقة استقبال الطلبات</label><input type="hidden" name="orderMode" value="${orderMode}"><div class="mode-options"><button type="button" class="mode-card ${orderMode === "catalog" ? "selected" : ""}" data-order-mode="catalog"><strong>قائمة أصناف</strong><small>اختيار أصناف قابلة للبحث</small></button><button type="button" class="mode-card ${orderMode === "custom" ? "selected" : ""}" data-order-mode="custom"><strong>طلب يدوي</strong><small>إدخال تفاصيل الطلب كتابةً</small></button></div></div><div class="field"><label>عبارة شاشة البانر</label><input class="input" name="bannerText" maxlength="90" value="${esc(shop?.bannerText || "أهلاً بك — اطلب واستمتع")}"></div><div class="field"><label>صورة بانر المتجر</label><input class="input" type="file" name="bannerFile" accept="image/jpeg,image/png,image/webp"><small>اختر صورتك؛ سيتم ضغطها تلقائيًا لتناسب الجوال والشاشة.</small><img class="shop-image-preview" data-preview="banner" src="${esc(shop?.bannerImage || "")}" alt="معاينة البنر" ${shop?.bannerImage ? "" : "hidden"}><label class="check-option"><input type="checkbox" name="clearBanner"> إزالة صورة البنر</label></div><div class="field"><label>أيقونة المتجر</label><input class="input" type="file" name="iconFile" accept="image/jpeg,image/png,image/webp"><small>تظهر في بطاقة المتجر وشاشة الطلب.</small><img class="shop-icon-preview" data-preview="icon" src="${esc(shop?.iconImage || "")}" alt="معاينة الأيقونة" ${shop?.iconImage ? "" : "hidden"}><label class="check-option"><input type="checkbox" name="clearIcon"> إزالة الأيقونة</label></div><div class="field"><label>أقسام المتجر الظاهرة لصاحب المتجر</label><div class="section-visibility">${[
    ["home", "الطلبات الحالية"],
    ["menu", "قائمة الأصناف"],
    ["design", "تصميم المتجر"],
  ]
    .map(
      ([key, label]) =>
        `<label class="check-option"><input type="checkbox" name="visibleSections" value="${key}" ${sections.includes(key) ? "checked" : ""}> ${label}</label>`,
    )
    .join(
      "",
    )}</div><small>يمكن إخفاء أو إظهار كل قسم لكل متجر بشكل مستقل.</small></div><div class="shop-theme-panel" id="shopThemePanel" aria-live="polite"><strong>ثيم المتجر</strong><p>اختَر ثيمًا محفوظًا لهذا المتجر فقط، ثم خصص ألوان نسخته دون تعديل الأصل.</p><div class="shop-theme-picker subtle">${editing ? "جارٍ تحميل الثيمات المحفوظة…" : "احفظ المتجر أولًا، ثم افتح إعداداته لاختيار ثيم."}</div></div><div class="field"><label>رابط تقييم Google Maps <span class="subtle">— الأدمن فقط</span></label><input class="input" name="reviewUrl" type="url" value="${esc(shop?.reviewUrl || "")}" placeholder="https://maps.app.goo.gl/…"><small>يظهر للعميل بعد تسليم الطلب.</small></div><div class="modal-actions"><button class="button primary" type="submit" id="shopSaveButton">${editing ? "حفظ التعديلات" : "إنشاء المتجر"}</button><button class="button soft" type="button" data-close>إلغاء</button></div></form>`;
  document.body.append(host);
  const sectionField = host
      .querySelector('[name="visibleSections"]')
      .closest(".field"),
    chatField = document.createElement("div");
  chatField.className = "field";
  chatField.innerHTML = `<label>محادثة الأدمن</label><label class="check-option"><input type="checkbox" name="chatEnabled" ${shop?.chatEnabled === false ? "" : "checked"}> إظهار التواصل لصاحب المتجر</label><small>يمكن تفعيل المحادثة أو إيقافها لهذا المتجر بشكل مستقل.</small>`;
  sectionField.after(chatField);
  const designField = document.createElement("section");
  designField.className = "shop-identity-settings";
  designField.innerHTML = shopDesignFields(shop || {});
  sectionField.before(designField);
  bindShopDesignFields(host, shop);
  if (editing) bindShopThemePanel(host, shop, window.currentUser);
  host.querySelectorAll("[data-order-mode]").forEach(
    (b) =>
      (b.onclick = () => {
        host.querySelector('input[name="orderMode"]').value =
          b.dataset.orderMode;
        host
          .querySelectorAll("[data-order-mode]")
          .forEach((x) => x.classList.toggle("selected", x === b));
      }),
  );
  for (const [field, key, side] of [
    ["bannerFile", "bannerImage", 1440],
    ["iconFile", "iconImage", 512],
  ]) {
    const input = host.querySelector(`[name="${field}"]`),
      preview = host.querySelector(
        `[data-preview="${key === "bannerImage" ? "banner" : "icon"}"]`,
      );
    input.onchange = async () => {
      try {
        const data = await compressShopImage(input.files[0], side);
        if (data) {
          preview.src = data;
          preview.hidden = false;
        }
      } catch (err) {
        input.value = "";
        toast(err.message);
      }
    };
  }
  host
    .querySelectorAll("[data-close]")
    .forEach((b) => (b.onclick = () => host.remove()));
  host.onclick = (e) => {
    if (e.target === host) host.remove();
  };
  const form = host.querySelector("#shopForm"),
    submitButton = form.querySelector("#shopSaveButton");
  const cardStyleInput = form.elements.namedItem("customerCardStyle"),
    cardStylePreview = form.querySelector("#cardStylePreview");
  cardStyleInput.addEventListener("change", () => {
    cardStylePreview.dataset.style = cardStyleInput.value;
  });
  let saving = false;
  const saveShopForm = async (event) => {
    event?.preventDefault();
    if (saving) return;
    if (!form.reportValidity()) {
      const invalid = form.querySelector(":invalid");
      toast(
        invalid?.validationMessage ||
          "تحقق من الحقول المطلوبة ثم أعد المحاولة.",
      );
      invalid?.focus();
      return;
    }
    saving = true;
    submitButton.disabled = true;
    try {
      const field = (name) => form.elements.namedItem(name);
      const body = {
        name: field("name").value.trim(),
        username: field("username").value.trim(),
        subscriptionEndDate: field("subscriptionEndDate").value,
        reviewUrl: field("reviewUrl").value.trim(),
        orderMode: field("orderMode").value,
        bannerText: field("bannerText").value.trim(),
        chatEnabled: field("chatEnabled").checked,
        visibleSections: [
          ...form.querySelectorAll('[name="visibleSections"]:checked'),
        ].map((x) => x.value),
        customerCardStyle: field("customerCardStyle").value,
      };
      if (field("password").value) body.password = field("password").value;
      for (const [fileName, key, clearName, side] of [
        ["bannerFile", "bannerImage", "clearBanner", 1440],
        ["iconFile", "iconImage", "clearIcon", 512],
        ["logoLightFile", "logoLight", "clearLogoLight", 700],
        ["logoDarkFile", "logoDark", "clearLogoDark", 700],
        [
          "cardBackgroundFile",
          "cardBackgroundImage",
          "clearCardBackground",
          1440,
        ],
      ]) {
        const input = field(fileName);
        if (input?.files[0])
          body[key] = await compressShopImage(input.files[0], side);
        else if (field(clearName)?.checked) body[key] = "";
      }
      if (editing)
        await api(`/api/admin/shops/${encodeURIComponent(shop.id)}`, {
          method: "PATCH",
          body: json(body),
        });
      else await api("/api/admin/shops", { method: "POST", body: json(body) });
      host.remove();
      toast(editing ? "حُفظت التعديلات" : "أُنشئ المتجر");
      adminView("home");
    } catch (err) {
      saving = false;
      submitButton.disabled = false;
      toast(err?.message || "تعذر حفظ المتجر؛ أعد المحاولة.");
    }
  };
  form.addEventListener("submit", saveShopForm);
  submitButton.addEventListener("click", saveShopForm);
}
async function bindShopThemePanel(host, shop, user = window.currentUser) {
  const panel = host.querySelector("#shopThemePanel"),
    picker = panel?.querySelector(".shop-theme-picker");
  if (!panel || !picker || !shop?.id) return;
  let catalog;
  try {
    const data = await api(
      `/api/admin/theme-builder?target=shop&shopId=${encodeURIComponent(shop.id)}`,
    );
    catalog = data.themes || [];
  } catch (error) {
    picker.textContent = error.message || "تعذر تحميل الثيمات.";
    return;
  }
  if (!catalog.length) {
    picker.textContent = "لا توجد ثيمات محفوظة للاختيار.";
    return;
  }
  let selectedId = catalog.some((theme) => theme.id === shop.theme)
    ? shop.theme
    : catalog[0].id;
  const renderOptions = () => {
    picker.innerHTML = `<div class="shop-theme-options">${catalog
      .map(
        (theme) =>
          `<button type="button" class="shop-theme-option ${theme.id === selectedId ? "selected" : ""}" data-shop-theme="${esc(theme.id)}" aria-pressed="${theme.id === selectedId}"><span class="shop-theme-swatches">${(theme.previewColors || [])
            .map(
              (color) =>
                `<i aria-hidden="true" style="--theme-swatch:${esc(color)}"></i>`,
            )
            .join("")}</span><span><strong>${esc(theme.name)}</strong><small>${theme.id === shop.theme ? "الثيم المستخدم حاليًا" : theme.isDefault ? "الثيم الافتراضي" : "ثيم محفوظ"}</small></span>${theme.id === selectedId ? '<b aria-hidden="true">✓</b>' : ""}</button>`,
      )
      .join("")}</div><div class="shop-theme-actions"><button type="button" class="button primary" id="applyShopTheme">تطبيق على هذا المتجر</button><button type="button" class="button soft" id="customizeShopTheme">تخصيص ألوان المتجر</button></div><small class="shop-theme-note">التطبيق يخص «${esc(shop.name)}» فقط. تخصيص الألوان يُحفظ لهذا المتجر ولا يغيّر الثيم الأصلي.</small>`;
    picker.querySelectorAll("[data-shop-theme]").forEach((button) => {
      button.onclick = () => {
        selectedId = button.dataset.shopTheme;
        renderOptions();
      };
    });
    picker.querySelector("#applyShopTheme").onclick = async () => {
      if (
        !confirm(
          `تطبيق «${catalog.find((theme) => theme.id === selectedId)?.name || "الثيم"}» على متجر «${shop.name}»؟ سيستبدل ذلك تخصيص الثيم الحالي لهذا المتجر فقط.`,
        )
      )
        return;
      try {
        await api("/api/admin/theme-builder/assign", {
          method: "POST",
          body: json({ target: "shop", shopId: shop.id, themeId: selectedId }),
        });
        await api("/api/admin/theme-builder/publish", {
          method: "POST",
          body: json({ target: "shop", shopId: shop.id }),
        });
        host.remove();
        toast(`طُبق الثيم على متجر ${shop.name} فقط`);
        adminView("home", user);
      } catch (error) {
        toast(error.message || "تعذر تطبيق الثيم.");
      }
    };
    picker.querySelector("#customizeShopTheme").onclick = async () => {
      try {
        if (selectedId !== shop.theme) {
          const selectedTheme = catalog.find((theme) => theme.id === selectedId);
          if (
            !confirm(
              `سيتم استخدام «${selectedTheme?.name || "الثيم المختار"}» كأساس لنسخة ألوان خاصة بمتجر «${shop.name}». هل تريد المتابعة؟`,
            )
          )
            return;
          await api("/api/admin/theme-builder/assign", {
            method: "POST",
            body: json({ target: "shop", shopId: shop.id, themeId: selectedId }),
          });
          await api("/api/admin/theme-builder/publish", {
            method: "POST",
            body: json({ target: "shop", shopId: shop.id }),
          });
        }
        host.remove();
        shell(user, "themes", "");
        document.getElementById("pageTitle").textContent = `تخصيص ثيم ${shop.name}`;
        window.openThemeBuilder(user, {
          target: "shop",
          shopId: shop.id,
          surface: "all",
        });
      } catch (error) {
        toast(error.message || "تعذر فتح تخصيص الثيم.");
      }
    };
  };
  renderOptions();
}

function shopDesignFields(shop = {}) {
  const cardStyle = shop.customerCardStyle || "split";
  return `<div class="field"><strong>هوية المتجر وبطاقة العميل</strong><small>ارفع نسخة للشعار على الخلفية الفاتحة وأخرى للداكنة، واختر تخطيط البطاقة أو أضف صورة خلفية خاصة.</small></div><div class="form-grid"><div class="field"><label>شعار الوضع النهاري</label><input class="input" type="file" name="logoLightFile" accept="image/png,image/jpeg,image/webp"><img class="shop-image-preview" data-preview="logoLight" src="${esc(shop.logoLight || "")}" alt="شعار الوضع النهاري" ${shop.logoLight ? "" : "hidden"}><label class="check-option"><input type="checkbox" name="clearLogoLight"> إزالة شعار النهار</label></div><div class="field"><label>شعار الوضع الليلي</label><input class="input" type="file" name="logoDarkFile" accept="image/png,image/jpeg,image/webp"><img class="shop-image-preview dark-logo-preview" data-preview="logoDark" src="${esc(shop.logoDark || "")}" alt="شعار الوضع الليلي" ${shop.logoDark ? "" : "hidden"}><label class="check-option"><input type="checkbox" name="clearLogoDark"> إزالة شعار الليل</label></div></div><div class="field"><label>شكل بطاقة العميل</label><select class="input" name="customerCardStyle"><option value="split" ${cardStyle === "split" ? "selected" : ""}>نموذج 09 — مقسمة جانبيًا (الافتراضي)</option><option value="editorial" ${cardStyle === "editorial" ? "selected" : ""}>نموذج 11 — الحالة بالأعلى والتفاصيل بالأسفل</option><option value="vertical" ${cardStyle === "vertical" ? "selected" : ""}>عمودية</option><option value="compact" ${cardStyle === "compact" ? "selected" : ""}>مضغوطة</option></select><div class="card-layout-preview" id="cardStylePreview" data-style="${esc(cardStyle)}" role="img" aria-label="معاينة شكل بطاقة العميل"><div class="card-layout-preview-status"><strong>STEP</strong><b>جاري التحضير</b><ol><li>تم استلام الطلب</li><li>جاري التحضير</li><li>جاهز للاستلام</li></ol><span>تفعيل تنبيه الجاهزية</span></div><div class="card-layout-preview-details"><b>طلب #128</b><span>لاتيه بارد</span><span>زر التقييم يظهر عند التسليم</span></div></div><small>المعاينة تتغير عند اختيار النموذج. الأزرار في بطاقة العميل الفعلية تبقى تفاعلية.</small></div><div class="field"><label>صورة أو تصميم خلفية البطاقة</label><input class="input" type="file" name="cardBackgroundFile" accept="image/png,image/jpeg,image/webp"><small>تظهر كخلفية هادئة مع طبقة تحافظ على وضوح حالة الطلب ومعلوماته.</small><img class="shop-image-preview" data-preview="cardBackground" src="${esc(shop.cardBackgroundImage || "")}" alt="معاينة خلفية البطاقة" ${shop.cardBackgroundImage ? "" : "hidden"}><label class="check-option"><input type="checkbox" name="clearCardBackground"> إزالة خلفية البطاقة</label></div>`;
}
function bindShopDesignFields(host, shop = {}) {
  const form = host.matches("form") ? host : host.querySelector("form");
  for (const [field, key, side] of [
    ["logoLightFile", "logoLight", 700],
    ["logoDarkFile", "logoDark", 700],
    ["cardBackgroundFile", "cardBackground", 1440],
  ]) {
    const input = form.elements.namedItem(field),
      preview = form.querySelector(`[data-preview="${key}"]`);
    input.onchange = async () => {
      try {
        const value = await compressShopImage(input.files[0], side);
        if (value) {
          preview.src = value;
          preview.hidden = false;
        }
      } catch (error) {
        input.value = "";
        toast(error.message);
      }
    };
  }
}
/** يتيح تعديل قائمة أصناف المتجر حسب الصلاحيات التي يفرضها الخادم. */
async function catalogDialog(shop, admin) {
  if (!shop) return;
  const base = admin
    ? `/api/admin/shops/${encodeURIComponent(shop.id)}/items`
    : "/api/shop/items";
  const host = document.createElement("div");
  host.className = "modal-backdrop";
  host.innerHTML = `<section class="modal form-stack catalog-modal"><div class="modal-head"><div><h2>أصناف ${esc(shop.name)}</h2><p>أضف المنتجات وحدد مدة تحضير كل صنف.</p></div><button class="close" type="button" data-close aria-label="إغلاق">${window.StepIcons.svg("close",18)}</button></div><form id="itemForm" class="item-form"><input type="hidden" name="id"><div class="form-grid"><div class="field"><label>اسم الصنف</label><input class="input" name="name" placeholder="مثال: لاتيه بارد" required minlength="2"></div><div class="field"><label>التصنيف</label><input class="input" name="category" placeholder="قهوة" maxlength="35"></div></div><div class="form-grid"><div class="field"><label>مدة التحضير (دقائق)</label><input class="input" name="prepMinutes" type="number" min="1" max="180" value="4" required></div><button class="button primary" type="submit" id="itemSave">${window.StepIcons.svg("plus",18)} إضافة الصنف</button></div></form><div class="eyebrow">الأصناف المتاحة</div><div class="catalog-list" id="catalogList"><div class="loading-row">جاري تحميل القائمة…</div></div></section>`;
  document.body.append(host);
  host.querySelector("[data-close]").onclick = () => host.remove();
  host.onclick = (e) => {
    if (e.target === host) host.remove();
  };
  const form = host.querySelector("#itemForm"),
    list = host.querySelector("#catalogList");
  const photoLabels = ["صورة محايدة"],
    field = (name) => form.elements.namedItem(name),
    imagePicker = document.createElement("div");
  imagePicker.className = "field catalog-image-field";
  imagePicker.innerHTML = `<label for="itemImage">صورة الصنف</label><select class="input" name="image" id="itemImage">${catalogPhotos.map((src, index) => `<option value="${src}">${photoLabels[index]}</option>`).join("")}</select><img class="catalog-image-preview" src="${catalogPhotos[0]}" alt="معاينة صورة الصنف">`;
  form
    .querySelector(".form-grid")
    .insertAdjacentElement("afterend", imagePicker);
  field("image").onchange = () =>
    (imagePicker.querySelector("img").src = field("image").value);
  const refresh = async () => {
    const { items } = await api(base);
    list.innerHTML = items.length
      ? items
          .map(
            (i) =>
              `<div class="catalog-row"><div><strong>${esc(i.name)}</strong><small>${esc(i.category)} · ${i.prepMinutes} د</small></div><span class="pill ${i.active ? "" : "off"}">${i.active ? "متاح" : "مخفي"}</span><div class="row-actions"><button class="mini-button" data-item-edit="${esc(i.id)}">تعديل</button><button class="mini-button" data-item-toggle="${esc(i.id)}" data-active="${i.active}">${i.active ? "إخفاء" : "إظهار"}</button><button class="mini-button del" data-item-delete="${esc(i.id)}">حذف</button></div></div>`,
          )
          .join("")
      : `<div class="empty">القائمة فارغة. أضف أول صنف.</div>`;
    list.querySelectorAll(".catalog-row").forEach((row, index) => {
      const img = document.createElement("img");
      img.className = "catalog-row-thumb";
      img.src = items[index].image;
      img.alt = items[index].name;
      img.loading = "lazy";
      row.prepend(img);
    });
    list.querySelectorAll("[data-item-edit]").forEach(
      (b) =>
        (b.onclick = () => {
          const item = items.find((i) => i.id === b.dataset.itemEdit);
          field("id").value = item.id;
          field("name").value = item.name;
          field("category").value = item.category;
          field("prepMinutes").value = item.prepMinutes;
          field("image").value = item.image;
          imagePicker.querySelector("img").src = item.image;
          host.querySelector("#itemSave").textContent = "حفظ التعديل";
          field("name").focus();
        }),
    );
    list.querySelectorAll("[data-item-toggle]").forEach(
      (b) =>
        (b.onclick = async () => {
          await api(`${base}/${b.dataset.itemToggle}`, {
            method: "PATCH",
            body: json({ active: b.dataset.active !== "true" }),
          });
          refresh();
        }),
    );
    list.querySelectorAll("[data-item-delete]").forEach(
      (b) =>
        (b.onclick = async () => {
          if (!confirm("حذف هذا الصنف من قائمة الطلب؟")) return;
          await api(`${base}/${b.dataset.itemDelete}`, { method: "DELETE" });
          refresh();
        }),
    );
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const body = {
      name: field("name").value.trim(),
      category: field("category").value.trim(),
      prepMinutes: Number(field("prepMinutes").value),
      image: field("image").value,
    };
    const id = field("id").value;
    try {
      await api(id ? `${base}/${id}` : base, {
        method: id ? "PATCH" : "POST",
        body: json(body),
      });
      form.reset();
      field("id").value = "";
      field("prepMinutes").value = 4;
      field("image").value = catalogPhotos[0];
      imagePicker.querySelector("img").src = field("image").value;
      host.querySelector("#itemSave").innerHTML = `${window.StepIcons.svg("plus",18)} إضافة الصنف`;
      refresh();
      toast(id ? "حُفظ الصنف" : "أُضيف الصنف");
    } catch (err) {
      toast(err.message);
    }
  };
  refresh();
}
// يجمع اختيار المنتجات أو الإدخال اليدوي ثم يرسل الطلب إلى الخادم.
async function storeOrderModal(user, adminShop = null) {
  const info = window.storeInfo || {};
  const slug = adminShop?.slug || info.slug || user.slug;
  if (!adminShop && !slug) {
    toast("تعذر تحديد رابط المتجر");
    return;
  }
  let shop;
  try {
    if (adminShop) {
      const catalog = await api(
        `/api/admin/shops/${encodeURIComponent(adminShop.id)}/items`,
      );
      shop = {
        ...adminShop,
        items: (catalog.items || []).filter((item) => item.active !== false),
      };
    } else {
      const [config, catalog] = await Promise.all([
        api("/api/shop/config"),
        api("/api/shop/items"),
      ]);
      shop = {
        ...config.shop,
        items: (catalog.items || []).filter((item) => item.active !== false),
      };
    }
  } catch (e) {
    toast(e.message);
    return;
  }
  const host = document.createElement("div");
  host.className = "modal-backdrop";
  const custom = shop.orderMode === "custom";
  host.innerHTML = `<section class="modal form-stack store-order-modal"><div class="modal-head"><div><h2>إنشاء طلب جديد</h2><p>${custom ? "أدخل اسم العميل وتفاصيل الطلب." : "ابحث عن الأصناف وحدد الكمية قبل إرسال الطلب."}</p></div><button class="close" type="button" data-close aria-label="إغلاق">${window.StepIcons.svg("close",18)}</button></div><form id="storeOrderForm" class="form-stack"><div class="field"><label for="storeCustomerName">اسم العميل</label><input class="input" id="storeCustomerName" name="customerName" maxlength="60" placeholder="مثال: أحمد" required minlength="2"></div>${custom ? `<div class="field"><label for="storeCustomItem">تفاصيل الطلب</label><textarea class="input" id="storeCustomItem" name="item" rows="3" maxlength="180" placeholder="اكتب تفاصيل الطلب…" required minlength="2"></textarea></div>` : `<label class="search-box"><span>${window.StepIcons.svg("search",18)}</span><input class="input" id="storeItemSearch" type="search" placeholder="ابحث عن صنف…" autocomplete="off"></label><div class="category-chips" id="storeCategoryChips"></div><div class="store-product-grid" id="storeProductGrid"></div><div class="store-basket" id="storeBasket"><span>لم يتم اختيار أصناف</span></div>`}<div class="modal-actions"><button class="button primary" id="storeSubmit" type="submit" ${custom ? "" : "disabled"}>إنشاء الطلب</button><button class="button soft" type="button" data-close>إلغاء</button></div></form></section>`;
  document.body.append(host);
  host
    .querySelectorAll("[data-close]")
    .forEach((b) => (b.onclick = () => host.remove()));
  host.onclick = (e) => {
    if (e.target === host) host.remove();
  };
  const cart = new Map();
  if (!custom) {
    const items = shop.items || [];
    let category = "الكل";
    const categories = ["الكل", ...new Set(items.map((i) => i.category))];
    const chips = host.querySelector("#storeCategoryChips");
    chips.innerHTML = categories
      .map(
        (c) =>
          `<button type="button" class="category-chip ${c === category ? "selected" : ""}" data-category="${esc(c)}">${esc(c)}</button>`,
      )
      .join("");
    const render = () => {
      const q = host
        .querySelector("#storeItemSearch")
        .value.trim()
        .toLocaleLowerCase("ar");
      const matches = items.filter(
        (i) =>
          (category === "الكل" || i.category === category) &&
          `${i.name} ${i.category}`.toLocaleLowerCase("ar").includes(q),
      );
      host.querySelector("#storeProductGrid").innerHTML = matches.length
        ? matches
            .map(
              (i) =>
                `<article class="store-product"><div><strong>${esc(i.name)}</strong><small>${esc(i.category)} · ${i.prepMinutes} د</small></div><div class="quantity-control"><button type="button" data-minus="${esc(i.id)}" aria-label="تقليل">${window.StepIcons.svg("minus",16)}</button><span>${cart.get(i.id) || 0}</span><button type="button" data-plus="${esc(i.id)}" aria-label="زيادة">${window.StepIcons.svg("plus",16)}</button></div></article>`,
            )
            .join("")
        : `<div class="empty">لا توجد أصناف مطابقة.</div>`;
      host.querySelectorAll(".store-product").forEach((card, index) => {
        const img = document.createElement("img");
        img.className = "store-product-thumb";
        img.src = matches[index].image;
        img.alt = "";
        img.loading = "lazy";
        card.prepend(img);
      });
      const chosen = [...cart]
        .filter(([, n]) => n > 0)
        .map(
          ([id, n]) => `${esc(items.find((i) => i.id === id)?.name)} × ${n}`,
        );
      host.querySelector("#storeBasket").innerHTML = chosen.length
        ? `<strong>الأصناف المختارة</strong><span>${chosen.join("، ")}</span>`
        : "<span>لم يتم اختيار أصناف</span>";
      const submit = host.querySelector("#storeSubmit");
      submit.disabled = !chosen.length;
      submit.textContent = chosen.length
        ? `إنشاء الطلب · ${[...cart.values()].reduce((a, b) => a + b, 0)} أصناف`
        : "اختر صنفًا واحدًا على الأقل";
      host.querySelectorAll("[data-plus]").forEach(
        (b) =>
          (b.onclick = () => {
            const id = b.dataset.plus;
            cart.set(id, (cart.get(id) || 0) + 1);
            render();
          }),
      );
      host.querySelectorAll("[data-minus]").forEach(
        (b) =>
          (b.onclick = () => {
            const id = b.dataset.minus,
              n = (cart.get(id) || 0) - 1;
            if (n <= 0) cart.delete(id);
            else cart.set(id, n);
            render();
          }),
      );
    };
    chips.querySelectorAll("[data-category]").forEach(
      (b) =>
        (b.onclick = () => {
          category = b.dataset.category;
          chips
            .querySelectorAll(".category-chip")
            .forEach((c) => c.classList.toggle("selected", c === b));
          render();
        }),
    );
    host.querySelector("#storeItemSearch").oninput = render;
    render();
  }
  host.querySelector("#storeOrderForm").onsubmit = async (e) => {
    e.preventDefault();
    const button = host.querySelector("#storeSubmit");
    button.disabled = true;
    try {
      const payload = {
        slug,
        customerName: host.querySelector('[name="customerName"]').value.trim(),
      };
      if (custom)
        payload.item = host.querySelector('[name="item"]').value.trim();
      else
        payload.items = [...cart].map(([id, quantity]) => ({ id, quantity }));
      const endpoint = adminShop
        ? `/api/admin/shops/${encodeURIComponent(adminShop.id)}/orders`
        : "/api/shop/orders";
      await api(endpoint, { method: "POST", body: json(payload) });
      host.remove();
      toast("تم إنشاء الطلب");
      if (adminShop) await adminShopOrdersView(adminShop, user);
      else await storeView("home", user);
    } catch (err) {
      toast(err.message);
      button.disabled = false;
    }
  };
}
function subscriptionNotice(info = {}) {
  const date = info.subscriptionEndDate,
    english = getLanguagePreference() === "en";
  if (!date)
    return `<aside class="subscription-notice compact unset"><div class="subscription-copy"><strong>${english ? "Subscription" : "الاشتراك"}</strong><small>${english ? "Expiry date not set" : "لم يحدد تاريخ الانتهاء"}</small></div></aside>`;
  const days = Number(info.subscriptionDaysRemaining),
    urgent = days <= 5,
    remaining = english
      ? `${days} ${days === 1 ? "day" : "days"} left`
      : days === 1
        ? "باقي يوم واحد"
        : `باقي ${days} أيام`,
    formatted = new Date(`${date}T00:00:00`).toLocaleDateString(uiLocale()),
    heading = english
      ? urgent
        ? "Ending soon"
        : "Subscription"
      : urgent
        ? "ينتهي قريباً"
        : "الاشتراك",
    endLabel = english ? "Ends" : "ينتهي";
  const key = info.slug || info.name || "store";
  window.__stepSubscriptionDays ||= Object.create(null);
  const previous = window.__stepSubscriptionDays[key],
    changed = Number.isInteger(previous) && previous !== days;
  window.__stepSubscriptionDays[key] = days;
  const numeral = days.toLocaleString(english ? "en-US" : "ar-SA"),
    digits = [...numeral]
      .map(
        (digit, index, array) =>
          `<span class="t-digit"${index === array.length - 2 ? ' data-stagger="1"' : index === array.length - 1 ? ' data-stagger="2"' : ""} aria-hidden="true">${digit}</span>`,
      )
      .join(""),
    unit = english
      ? days === 1
        ? "day left"
        : "days left"
      : days === 1
        ? "يوم متبقي"
        : "أيام متبقية";
  return `<aside class="subscription-notice compact ${urgent ? "urgent" : ""}"><div class="subscription-copy"><strong>${heading}</strong><small>${endLabel} ${formatted}</small></div><span class="subscription-count" role="group" aria-label="${esc(remaining)}"><span class="t-digit-group${changed ? " is-animating" : ""}" aria-hidden="true">${digits}</span><span class="subscription-unit" aria-hidden="true">${unit}</span></span></aside>`;
}
/** يعرض لوحة المتجر حسب القسم المسموح ويحدّث الطلبات الحالية دوريًا. */
async function storeView(page = "home", user) {
  window.currentUser = user;
  delete document.documentElement.dataset.adminTheme;
  clearTimeout(window.storeTimer);
  const shop = (await api("/api/auth/me")).user;
  if (!shop || shop.role !== "shop") {
    location.href = "/";
    return;
  }
  const { shop: storeConfig } = await api("/api/shop/config");
  window.storeInfo = storeConfig;
  window.themeData = storeConfig.themeData;
  setThemeCatalog(storeConfig.customThemes, storeConfig.customFonts);
  const enabledSections = storeConfig.visibleSections || [
    "home",
    "menu",
    "design",
  ];
  document.body.dataset.disabledSections = ["home", "menu", "design"]
    .filter((section) => !enabledSections.includes(section))
    .join(" ");
  if (!enabledSections.includes(page)) {
    if (enabledSections.length) {
      toast("هذا القسم غير متاح لهذا المتجر");
      page = enabledSections[0];
    } else {
      shell(
        user,
        "home",
        '<div class="panel card empty">الأقسام غير متاحة لهذا المتجر. تواصل مع الأدمن.</div>',
      );
      document.getElementById("pageTitle").textContent = "المتجر";
      return;
    }
  }
  document.body.className = themeClass(shop.theme);
  applyStoreTheme(
    shop.theme,
    window.themeCatalog?.find((theme) => theme.id === shop.theme),
    page === "menu" ? "menu" : page === "design" ? "design" : "dashboard",
  );
  if (page === "menu") {
    const body = `${sectionHead("قائمة الأصناف", "أدرج ما يبيعه متجرك وحدد تقدير وقت التحضير.")}<div class="panel card catalog-manage"><div class="catalog-callout"><span class="shop-avatar">${window.StepIcons.svg("list",20)}</span><div><strong>أصناف متجرك</strong><small>تظهر الأصناف المتاحة للعميل مع البحث والتصنيف والمدة التقديرية.</small></div></div><button class="button primary" id="openCatalog">إدارة القائمة ${window.StepIcons.svg("arrow-left",18)}</button></div><div class="inline-alert" style="margin-top:13px">يمكن للأدمن أو صاحب المتجر إدارة الأصناف. إخفاء صنف يوقف ظهوره في الطلبات الجديدة، وتبقى الطلبات السابقة كما هي.</div>${subscriptionNotice(storeConfig)}`;
    shell(user, "menu", body);
    document.getElementById("pageTitle").textContent = "قائمة الأصناف";
    document.getElementById("openCatalog").onclick = () =>
      catalogDialog(window.storeInfo, false);
    return;
  }
  if (page === "design") {
    const data = await api("/api/shop/orders").catch(() => ({ orders: [] }));
    const info = window.storeInfo || {};
    const body = `${sectionHead("تصميم المتجر", "خصص الشعارات وبطاقة العميل وعبارة شاشة الترحيب.")}<div class="grid content-grid"><article class="panel card"><form id="designForm" class="form-stack"><label class="field"><span>عبارة شاشة البانر</span><input class="input" name="bannerText" maxlength="90" value="${esc(info.bannerText || "أهلاً بك — اطلب واستمتع")}"></label>${shopDesignFields(info)}<div class="shop-hero ${themeClass(info.theme)}" style="margin-top:8px"><div class="hero-copy"><span class="hero-kicker">STAP · ${esc(info.name || user.name || "متجرك")}</span><h2>أهلاً بك</h2><p>امسح رمز طلبك لمتابعته.</p></div></div><button class="button primary" type="submit">حفظ التصميم</button></form></article><aside class="panel card"><div class="eyebrow">روابط المتجر</div><h2 class="section-title" style="margin-top:8px">شاركها بسهولة</h2><p class="section-sub" style="margin-bottom:17px">هذه الروابط دائمة لمتجرك.</p><div class="form-stack"><a class="button soft" target="_blank" href="/screen/${encodeURIComponent(info.slug || "")}">شاشة البانر وQR ↗</a><div class="inline-alert">يمكنك تخصيص الشعار وتخطيط بطاقة العميل. الثيم العام يحدده الأدمن.</div></div></aside></div>${subscriptionNotice(storeConfig)}`;
    shell(user, "design", body);
    document.getElementById("pageTitle").textContent = "تصميم المتجر";
    const designForm = document.getElementById("designForm");
    bindShopDesignFields(designForm, info);
    designForm.onsubmit = async (e) => {
      e.preventDefault();
      const form = e.target,
        body = {
          bannerText: form.bannerText.value,
          customerCardStyle: form.customerCardStyle.value,
        };
      try {
        for (const [field, key, clear, side] of [
          ["logoLightFile", "logoLight", "clearLogoLight", 700],
          ["logoDarkFile", "logoDark", "clearLogoDark", 700],
          [
            "cardBackgroundFile",
            "cardBackgroundImage",
            "clearCardBackground",
            1440,
          ],
        ]) {
          const input = form.elements.namedItem(field);
          if (input.files[0])
            body[key] = await compressShopImage(input.files[0], side);
          else if (form.elements.namedItem(clear).checked) body[key] = "";
        }
        await api("/api/shop/settings", { method: "PATCH", body: json(body) });
        Object.assign(info, body);
        toast("تم حفظ تصميم المتجر");
      } catch (error) {
        toast(error.message);
      }
    };
    return;
  }
  const { orders } = await api("/api/shop/orders");
  const today = orders.filter(
    (o) => new Date(o.createdAt).toDateString() === new Date().toDateString(),
  ).length;
  const activeOrders = orders.filter((o) => o.status !== "completed");
  const completedOrders = orders.filter((o) => o.status === "completed");
  const waiting = activeOrders.filter((o) => o.status === "queued").length,
    prep = activeOrders.filter((o) => o.status === "preparing").length,
    ready = activeOrders.filter((o) => o.status === "ready").length;
  const renderOrder = (o) =>
    `<article class="order-card"><div class="order-no">#${esc(o.number)}</div><div><div class="order-title">${o.customerName ? `<span class="subtle">${esc(o.customerName)} · </span>` : ""}${esc(o.item)}</div><div class="order-meta">${new Date(o.createdAt).toLocaleTimeString(uiLocale(), { hour: "2-digit", minute: "2-digit" })} · ${o.prepMinutes ? `تحضير نحو ${o.prepMinutes} د` : "طلب يدوي"}</div></div><div class="order-status ${o.status === "ready" ? "ready" : o.status === "preparing" ? "preparing" : ""}">${labels[o.status]}</div><div class="status-actions">${o.status === "queued" ? `<button class="button soft next-status" data-status="${esc(o.id)}" data-next="preparing">بدء التحضير</button>` : o.status === "preparing" ? `<button class="button lime next-status" data-status="${esc(o.id)}" data-next="ready">جاهز للاستلام</button>` : o.status === "ready" ? `<button class="button primary next-status" data-status="${esc(o.id)}" data-next="completed">تأكيد التسليم</button>` : ""}</div></article>`;
  const activeList = activeOrders.length
    ? activeOrders.map(renderOrder).join("")
    : `<div class="panel empty active-empty"><strong>لا توجد طلبات قيد التنفيذ</strong><span>طلبات متجرك الجديدة ستظهر هنا.</span><button class="button primary" id="emptyCreateOrder">${window.StepIcons.svg("plus",18)} إنشاء طلب جديد</button></div>`;
  const completedList = `<section class="completed-orders"><div class="completed-head"><strong>الطلبات المكتملة <span>${completedOrders.length}</span></strong><button class="mini-button del" id="clearCompleted" ${completedOrders.length ? "" : "disabled"}>تصفير المكتمل</button></div>${completedOrders.length ? `<details><summary>عرض الطلبات المكتملة</summary><div class="order-list">${completedOrders.map(renderOrder).join("")}</div></details>` : `<p class="completed-empty">لا توجد طلبات مكتملة حاليًا.</p>`}</section>`;
  const body = `${stats([
    ["طلبات اليوم", today, "منذ بداية اليوم"],
    ["طلبات جديدة", waiting, "بانتظار بدء التحضير"],
    ["قيد التحضير", prep, "اضغط عند الجاهزية"],
    ["جاهزة للاستلام", ready, "بانتظار التسليم"],
  ])}<div class="current-orders-head">${sectionHead("الطلبات الحالية", "غيّر الحالة من بطاقة الطلب. حالة الطلب يديرها المتجر.", `<button class="button primary" id="createOrderBtn">${window.StepIcons.svg("plus",18)} طلب جديد</button>`)}</div><div class="order-list" id="ordersList">${activeList}</div>${completedList}<div class="grid content-grid"><aside><div class="panel card" style="margin-top:13px"><div class="eyebrow">روابط سريعة</div><div class="form-stack" style="margin-top:12px"><a class="button soft" target="_blank" href="/screen/${encodeURIComponent(window.storeInfo?.slug || "")}">شاشة البانر وQR ↗</a><button class="button soft" data-page="design">تخصيص الهوية</button><button class="button soft" data-page="menu">إدارة الأصناف</button></div></div></aside></div>${subscriptionNotice(window.storeInfo)}`;
  shell(user, "home", body);
  document.getElementById("pageTitle").textContent = "إدارة الطلبات";
  document
    .getElementById("createOrderBtn")
    ?.addEventListener("click", () => storeOrderModal(user));
  document
    .getElementById("emptyCreateOrder")
    ?.addEventListener("click", () => storeOrderModal(user));
  document.getElementById("clearCompleted").onclick = async () => {
    if (
      !completedOrders.length ||
      !confirm(
        `سيتم حذف ${completedOrders.length} طلبًا مكتملًا من سجل هذا المتجر. هل تريد المتابعة؟`,
      )
    )
      return;
    try {
      const result = await api("/api/shop/orders/completed", {
        method: "DELETE",
      });
      toast(`تم تصفير ${result.cleared} طلب مكتمل`);
      storeView("home", user);
    } catch (e) {
      toast(e.message);
    }
  };
  app.querySelectorAll("[data-status]").forEach(
    (button) =>
      (button.onclick = async () => {
        button.disabled = true;
        try {
          await api(`/api/shop/orders/${button.dataset.status}`, {
            method: "PATCH",
            body: json({ status: button.dataset.next }),
          });
          toast(
            button.dataset.next === "ready"
              ? "تم إشعار العميل أن طلبه جاهز"
              : "تم تحديث حالة الطلب",
          );
          storeView("home", user);
        } catch (e) {
          button.disabled = false;
          toast(e.message);
        }
      }),
  );
  app
    .querySelectorAll('[data-page="design"]')
    .forEach((b) => (b.onclick = () => storeView("design", user)));
  window.storeTimer = setTimeout(() => storeView("home", user), 6000);
}
// -----------------------------------------------------------------------------
// بطاقة العميل: عرض الطلب بعد المسح وتحديث حالته حتى رسالة الشكر والتقييم
// -----------------------------------------------------------------------------
function orderPage(id) {
  if (window.customerOrderPoll) clearInterval(window.customerOrderPoll);
  document.body.className = "customer-page";
  window.customerMediaArtworkUrl = `/api/public/orders/${encodeURIComponent(id)}/artwork`;
  app.innerHTML = `<main class="customer-shell" id="orderPage"><div class="customer-order-loading" id="orderLoading" role="status" aria-live="polite"><span class="customer-order-loading-mark" aria-hidden="true"></span><strong id="orderLoadingMessage">جارٍ تجهيز بطاقة طلبك…</strong><button class="button soft hidden" id="retryOrderLoad" type="button">إعادة المحاولة</button></div><article class="customer-ticket customer-card customer-card--09 hidden" data-card-layout-root><section class="customer-ticket-status" data-card-zone="status"><header class="customer-ticket-brand" data-card-element="brand"><span class="ticket-brand-copy"><strong id="orderShop">${esc(siteName)}</strong></span><span id="customerLanguage"></span></header><div class="ticket-status-body" data-card-element="status"><span class="ticket-status-label">حالة الطلب</span><h1 id="orderStatus" aria-live="polite">جاري جلب طلبك...</h1></div><ol class="ticket-progress" id="orderProgress" data-card-element="progress">${orderStates.map((state, index) => `<li class="ticket-progress-step" data-progress="${state}"><span class="ticket-progress-mark" aria-hidden="true"></span><span>${["تم استلام الطلب", "جاري التحضير", "جاهز للاستلام", "شكراً لزيارتك"][index]}</span></li>`).join("")}</ol><div class="customer-notification-group" data-card-element="notifications"><button class="button notification-setup" data-card-element="notificationButton" id="enableNotify" type="button">${window.StepIcons.svg("bell",18)} فعّل تنبيه الجاهزية</button><p class="notification-hint" data-card-element="notificationHint" id="notifyHint" aria-live="polite">فعّل التنبيه لاستلام إشعار عند جاهزية الطلب.</p></div><div class="customer-sound-group" data-card-element="sound"><button class="button notification-sound-setup" data-card-element="soundButton" id="enableSound" type="button" aria-pressed="false">${window.StepIcons.svg("volume",18)} فعّل صوت الجاهزية</button><p class="notification-hint sound-hint" data-card-element="soundHint" id="soundHint">نغمة قصيرة عند بقاء بطاقة الطلب مفتوحة.</p><audio id="readySoundAudio" src="/sounds/glass.mp3" preload="auto"></audio></div><div class="ticket-complete hidden" id="orderComplete" data-card-element="completion"><span class="ticket-complete-mark" data-card-element="completionMark" aria-hidden="true">${window.StepIcons.svg("check",22)}</span><h1 data-card-element="completionTitle">شكراً لزيارتك</h1><p data-card-element="reviewPrompt" id="reviewPrompt">يرجى تقييم تجربتك على Google Maps</p><a class="button review-btn hidden" data-card-element="reviewButton" id="reviewBtn" target="_blank" rel="noopener noreferrer">قيّم تجربتك على Google Maps ${window.StepIcons.svg("arrow-up-right",16)}</a></div></section><section class="customer-ticket-info" data-card-zone="details"><div class="customer-order-number" data-card-element="orderNumber"><span>طلب</span><strong>#<span id="orderNumber">—</span></strong></div><p id="orderCustomer" data-card-element="customerName"></p><div class="ticket-store-logo hidden" id="orderShopLogoFrame" data-card-element="logo" role="img"><img id="orderShopLogo" alt="" class="hidden"></div><div class="ticket-info-rule" data-card-element="divider"></div><div class="customer-item-copy" data-card-element="item"><span>تفاصيل الطلب</span><p id="orderItem">—</p></div><p class="prep-estimate" id="prepEstimate" data-card-element="prepTime"></p></section></article></main>`;
  let lastOrderStatus = null;
  const soundButton = document.getElementById("enableSound"),
    soundHint = document.getElementById("soundHint");
  soundButton.classList.add("hidden");
  soundHint.classList.add("hidden");
  document.getElementById("customerLanguage").append(languageToggle());
  applyLanguage(document.body);
  let orderDesignLoaded = false,
    orderCardReady = false,
    orderUpdateInFlight = false,
    orderDesign = {};
  const update = async () => {
    if (orderUpdateInFlight) return;
    orderUpdateInFlight = true;
    try {
      const response = await api(
          `/api/public/orders/${encodeURIComponent(id)}${orderDesignLoaded ? "" : "?design=1"}`,
        ),
        { order } = response;
      let shop = response.shop;
      if (!orderDesignLoaded) orderDesign = { ...shop };
      else shop = { ...shop, ...orderDesign };
      orderDesignLoaded = true;
      if (
        customerReadySoundEnabled &&
        order.status === "ready" &&
        lastOrderStatus !== "ready"
      )
        void playReadySound().catch(() => {});
      lastOrderStatus = order.status;
      window.themeData = shop.themeData;
      document.body.className = `customer-page ${themeClass(shop.theme)} customer-card-layout-${shop.customerCardStyle || "split"}`;
      applyStoreTheme(shop.theme, shop.themeData, "customerCard");
      const mode =
        document.documentElement.dataset.themeMode === "dark"
          ? "dark"
          : "light";
      window.customerMediaArtworkUrl = `/api/public/orders/${encodeURIComponent(id)}/artwork?mode=${mode}`;
      if (shop.cardBackgroundImage)
        document.documentElement.style.setProperty(
          "--customer-card-art",
          `url("${shop.cardBackgroundImage}")`,
        );
      else document.documentElement.style.removeProperty("--customer-card-art");
      const orderLogo = document.getElementById("orderShopLogo"),
        logoFrame = document.getElementById("orderShopLogoFrame"),
        customerLogo =
          shop[mode === "dark" ? "logoDark" : "logoLight"] ||
          shop[mode === "dark" ? "logoLight" : "logoDark"] ||
          shop.iconImage;
      if (customerLogo) {
        orderLogo.src = customerLogo;
        orderLogo.alt = `شعار ${shop.name}`;
        orderLogo.classList.remove("hidden");
        logoFrame.classList.remove("hidden");
      } else {
        orderLogo.classList.add("hidden");
        logoFrame.classList.add("hidden");
      }
      document.getElementById("orderShop").textContent = shop.name;
      document.getElementById("orderNumber").textContent = order.number;
      swapStatusText(
        document.getElementById("orderStatus"),
        order.status === "queued" ? "تم استلام الطلب" : order.statusLabel,
      );
      document.getElementById("orderCustomer").textContent = order.customerName
        ? `باسم: ${order.customerName}`
        : "";
      document.getElementById("orderItem").textContent = order.item;
      document.getElementById("prepEstimate").textContent = order.prepMinutes
        ? `المدة التقديرية: ${order.prepMinutes} دقائق`
        : "";
      const currentStep = orderStates.indexOf(order.status),
        isCompleted = order.status === "completed";
      document.querySelectorAll("[data-progress]").forEach((el) => {
        const step = orderStates.indexOf(el.dataset.progress),
          done =
            step >= 0 &&
            (step < currentStep ||
              (order.status === "ready" && step === currentStep) ||
              (isCompleted && step === currentStep));
        el.classList.toggle("done", done);
        el.classList.toggle("current", step === currentStep && !isCompleted);
      });
      const canReview = isCompleted && !!shop.reviewUrl,
        ticket = document.querySelector(".customer-ticket");
      ticket.classList.toggle("is-completed", isCompleted);
      document
        .querySelector(".ticket-status-body")
        .classList.toggle("hidden", isCompleted);
      document
        .getElementById("enableNotify")
        .classList.toggle("hidden", isCompleted);
      document
        .getElementById("notifyHint")
        .classList.toggle("hidden", isCompleted);
      document
        .getElementById("orderComplete")
        .classList.toggle("hidden", !isCompleted);
      document
        .getElementById("reviewPrompt")
        .classList.toggle("hidden", !canReview);
      const review = document.getElementById("reviewBtn");
      if (canReview) {
        review.href = shop.reviewUrl;
        review.classList.remove("hidden");
      } else {
        review.removeAttribute("href");
        review.classList.add("hidden");
      }
      // لا نظهر البطاقة إلا بعد اكتمال بيانات الطلب والثيم الخاص بالمتجر.
      orderCardReady = true;
      ticket.classList.remove("hidden");
      document.getElementById("orderLoading").classList.add("hidden");
    } catch (e) {
      if (!orderCardReady) {
        document.getElementById("orderLoadingMessage").textContent =
          e.message || "تعذر تحميل الطلب. تحقق من الاتصال ثم أعد المحاولة.";
        document.getElementById("retryOrderLoad").classList.remove("hidden");
      }
    } finally {
      orderUpdateInFlight = false;
    }
  };
  document.getElementById("retryOrderLoad").onclick = () => update();
  setupPush(id);
  update();
  if (window.customerOrderPoll) clearInterval(window.customerOrderPoll);
  window.customerOrderPoll = setInterval(update, 3500);
}
function decodeVapidKey(base64) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
function playReadySound() {
  const audio = document.getElementById("readySoundAudio");
  if (!audio) return Promise.reject(new Error("Audio unavailable"));
  if ("mediaSession" in navigator && "MediaMetadata" in window) {
    const artworkUrl =
      window.customerMediaArtworkUrl || "/assets/stap/app-icon-light.svg";
    navigator.mediaSession.metadata = new MediaMetadata({
      title: "طلب جاهز للاستلام",
      artist: "",
      album: "",
      artwork: [
        {
          src: new URL(artworkUrl, window.location.href).href,
          sizes: "512x512",
        },
        {
          src: new URL("/assets/stap/app-icon-light.svg", window.location.href)
            .href,
          sizes: "320x320",
        },
      ],
    });
    navigator.mediaSession.playbackState = "playing";
    if (!audio.dataset.mediaSessionBound) {
      audio.addEventListener("ended", () => {
        if ("mediaSession" in navigator)
          navigator.mediaSession.playbackState = "none";
      });
      audio.dataset.mediaSessionBound = "true";
    }
  }
  audio.currentTime = 0;
  return audio.play();
}
/** يطلب إذن Web Push بعد تفاعل المستخدم ويحفظ الاشتراك المرتبط بالطلب. */
async function setupPush(orderId) {
  const button = document.getElementById("enableNotify"),
    hint = document.getElementById("notifyHint");
  button.innerHTML = `${window.StepIcons.svg("bell",18)} فعّل الصوت وإشعار الجاهزية`;
  const soundOnly = async () => {
    try {
      await playReadySound();
      customerReadySoundEnabled = true;
      button.innerHTML = `${window.StepIcons.svg("check",18)} تم تفعيل صوت الجاهزية`;
      hint.textContent = "سيعمل الصوت عند جاهزية الطلب ما دامت البطاقة مفتوحة.";
    } catch {
      hint.textContent =
        "تعذر تشغيل الصوت. تحقق من مستوى الصوت ثم أعد المحاولة.";
    }
  };
  button.onclick = soundOnly;
  const canPush =
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;
  let key = "";
  if (canPush)
    try {
      key = (await api("/api/public/push-key")).key || "";
    } catch {}
  if (!canPush || !key) {
    hint.textContent =
      "اضغط لتفعيل صوت الجاهزية. ستتحدث حالة الطلب ما دامت هذه الصفحة مفتوحة.";
    button.onclick = soundOnly;
    return;
  }
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent),
    standalone =
      navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  if (ios && !standalone)
    hint.textContent =
      "اضغط مرة لتفعيل الصوت. لإشعارات iPhone عند إغلاق الصفحة، أضف الموقع إلى الشاشة الرئيسية وافتحه منها.";
  button.onclick = async () => {
    const soundPromise = playReadySound();
    if (ios && !standalone) {
      try {
        await soundPromise;
        customerReadySoundEnabled = true;
        button.innerHTML = `${window.StepIcons.svg("check",18)} تم تفعيل صوت الجاهزية`;
      } catch {}
      hint.textContent =
        "سيعمل الصوت عند جاهزية الطلب والبطاقة مفتوحة. لإشعارات الخلفية على iPhone، أضف الموقع للشاشة الرئيسية وافتحه منها.";
      return;
    }
    if (Notification.permission === "denied") {
      try {
        await soundPromise;
        customerReadySoundEnabled = true;
        button.innerHTML = `${window.StepIcons.svg("check",18)} تم تفعيل الصوت · الإشعار محظور`;
      } catch {}
      hint.textContent =
        "تم تفعيل الصوت للصفحة المفتوحة، لكن الإشعارات محظورة من إعدادات المتصفح.";
      return;
    }
    const permissionPromise =
      Notification.permission === "granted"
        ? Promise.resolve("granted")
        : Notification.requestPermission();
    try {
      await soundPromise;
      customerReadySoundEnabled = true;
    } catch {}
    try {
      const permission = await permissionPromise;
      if (permission !== "granted") {
        hint.textContent = customerReadySoundEnabled
          ? "تم تفعيل الصوت. لم يتم السماح بإشعارات الخلفية؛ ستتحدث الحالة داخل الصفحة."
          : "لم يتم السماح بالإشعارات؛ ستتحدث الحالة داخل الصفحة.";
        if (customerReadySoundEnabled) button.innerHTML = `${window.StepIcons.svg("check",18)} تم تفعيل الصوت`;
        return;
      }
      const { key } = await api("/api/public/push-key");
      const registration = await navigator.serviceWorker.register("/sw.js");
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription)
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(key),
        });
      await api(`/api/public/orders/${encodeURIComponent(orderId)}/push`, {
        method: "POST",
        body: json({ subscription: subscription.toJSON() }),
      });
      button.innerHTML = `${window.StepIcons.svg("check",18)} تم تفعيل الصوت والإشعارات`;
      button.disabled = true;
      hint.textContent =
        "سيعمل الصوت داخل الصفحة، وسيصلك إشعار عند جاهزية الطلب.";
    } catch (error) {
      hint.textContent = error.message || "تعذر تفعيل الإشعار على هذا الجهاز.";
    }
  };
}
// شاشة العرض تعرض البانر افتراضيًا ثم QR الطلب النشط حتى مسح العميل له.
async function screenPage(slug) {
  document.body.className = "screen-page";
  app.innerHTML = `<main class="signage"><header class="signage-head"><div class="brand"><img id="screenShopIcon" class="brand-shop-icon" alt="" hidden><span id="screenShop">${esc(siteName)}</span></div></header><section class="signage-banner" id="banner"><img class="signage-photo" src="${esc(brandCopy.bannerImage)}" alt="صورة المتجر" hidden><div class="banner-inner"><div class="hero-kicker">WELCOME / ORDER HERE</div><h1 id="bannerTitle">أهلاً بك</h1><p id="bannerCopy">${esc(brandCopy.screenInstructions)}</p></div></section><section class="screen-order" id="screenOrder"><div><div class="eyebrow">NOW SERVING</div><h1 id="screenNumber">#0000</h1><p class="customer-name" id="screenCustomer"></p><p id="screenStatus">جاري التحضير</p></div><img id="screenQr" alt="QR لمتابعة الطلب"></section><footer class="signage-foot"><span id="screenFooterShop">${esc(siteName)}</span><span>امسح الرمز لمتابعة حالة طلبك</span></footer></main>`;
  let screenDesignLoaded = false,
    screenDesign = {};
  const update = async () => {
    try {
      const response = await api(
          `/api/public/screen/${encodeURIComponent(slug)}${screenDesignLoaded ? "" : "?design=1"}`,
        ),
        { activeOrder } = response;
      let shop = response.shop;
      if (!screenDesignLoaded) screenDesign = { ...shop };
      else shop = { ...shop, ...screenDesign };
      screenDesignLoaded = true;
      window.themeData = shop.themeData;
      document.body.className = `screen-page ${themeClass(shop.theme)}`;
      applyStoreTheme(shop.theme, shop.themeData, "signage");
      const mode =
          document.documentElement.dataset.themeMode === "dark"
            ? "dark"
            : "light",
        logo =
          shop[mode === "dark" ? "logoDark" : "logoLight"] ||
          shop[mode === "dark" ? "logoLight" : "logoDark"] ||
          shop.iconImage ||
          window.themeResolvedAssets?.storeIcon ||
          "";
      document.getElementById("screenShop").textContent = shop.name;
      document.getElementById("screenFooterShop").textContent = shop.name;
      const shopIcon = document.getElementById("screenShopIcon");
      shopIcon.hidden = !logo;
      if (logo) shopIcon.src = logo;
      const photo = document.querySelector(".signage-photo"),
        bannerSource =
          shop.bannerImage ||
          window.themeResolvedAssets?.banner ||
          window.themeResolvedAssets?.background ||
          "";
      if (photo) {
        photo.hidden = !bannerSource;
        if (bannerSource) photo.src = bannerSource;
      }
      document.getElementById("bannerTitle").textContent = shop.name;
      document.getElementById("bannerCopy").textContent =
        shop.bannerText || brandCopy.screenInstructions;
      const banner = document.getElementById("banner"),
        order = document.getElementById("screenOrder");
      banner.classList.toggle("hidden", !!activeOrder);
      order.classList.toggle("active", !!activeOrder);
      if (activeOrder) {
        document.getElementById("screenNumber").textContent =
          `#${activeOrder.number}`;
        document.getElementById("screenCustomer").textContent =
          activeOrder.customerName ? `باسم: ${activeOrder.customerName}` : "";
        document.getElementById("screenStatus").textContent =
          activeOrder.statusLabel;
        document.getElementById("screenQr").src = activeOrder.qr;
      }
    } catch (e) {
      document.getElementById("bannerTitle").textContent = "المتجر غير متاح";
      document.getElementById("banner").classList.remove("hidden");
      document.getElementById("screenOrder").classList.remove("active");
    }
  };
  update();
  setInterval(update, 3000);
}
/** يحمّل الهوية والجلسة ثم يختار الصفحة التي تناسب المسار ودور المستخدم. */
async function boot() {
  const [, userData, publicSettings] = await Promise.all([
    document.fonts?.ready || Promise.resolve(),
    api("/api/auth/me").catch(() => ({ user: null })),
    api("/api/public/settings").catch(() => ({
      settings: { appName: "STEP" },
    })),
  ]);
  siteName = publicSettings.settings?.appName || "STEP";
  brandCopy = { ...defaultBrandCopy, ...publicSettings.settings?.branding };
  siteIcon = brandCopy.appIcon || "";
  textOverrides = publicSettings.settings?.textOverrides || {};
  syncSiteIdentity();
  document
    .querySelectorAll(
      '#customStyleLink,link[href*="/api/public/custom-style.css"]',
    )
    .forEach((link) => link.remove());
  applyTextOverrides();
  if (!window.__stepCopyObserver) {
    window.__stepCopyObserver = new MutationObserver(() =>
      applyTextOverrides(),
    );
    window.__stepCopyObserver.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["aria-label", "title", "placeholder", "alt"],
    });
  }
  const p = location.pathname.split("/").filter(Boolean);
  try {
    if (p[0] === "shop") {
      location.replace("/");
      return;
    }
    if (p[0] === "screen" && p[1]) return await screenPage(p[1]);
    if (p[0] === "order" && p[1]) return orderPage(p[1]);
    if (userData.user?.role === "admin")
      return await adminView("home", userData.user);
    if (userData.user?.role === "shop") {
      const me = userData.user;
      const result = await api("/api/shop/orders");
      window.storeInfo = {
        slug: me.slug,
        name: me.name,
        theme: "stap-default",
        bannerText: "أهلاً بك — اطلب واستمتع",
      };
      const adminShops = await api("/api/auth/me");
      if (adminShops.user.shopId) {
        const config = await api("/api/shop/config").catch(() => null);
        if (config) window.storeInfo = { ...window.storeInfo, ...config.shop };
      }
      return await storeView("home", me);
    }
    login();
  } catch (e) {
    console.error(e);
    if (e.message?.includes("انتهت صلاحية اشتراك")) return login(e.message);
    login();
    toast(e.message);
  }
}
document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    const search = document.getElementById("itemSearch");
    if (search) {
      event.preventDefault();
      search.focus();
    }
  }
});
boot();

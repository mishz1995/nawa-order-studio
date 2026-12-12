/**
 * واجهة STEP في المتصفح.
 * تدير التنقل بين لوحة الأدمن والمتجر والعميل، وتطلب البيانات من واجهات API.
 * يختار الأدمن واحدًا من أربعة نماذج أساسية، ويمكنه حفظ تخصيص المتجر كقالب مسمى.
 */
const app = document.getElementById("app");
const names = {};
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
  appLogoLight: "",
  appLogoDark: "",
};
const defaultBrandCopy = { ...brandCopy };
const THMANYAH_FONTS = [
  ["thmanyah-sans", "ثمانية Sans"],
  ["thmanyah-serif-display", "ثمانية Serif Display"],
  ["thmanyah-serif-text", "ثمانية Serif Text"],
];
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
  const isDark = mode === "dark";
  const selected = isDark ? brandCopy.appLogoDark : brandCopy.appLogoLight;
  const alternate = isDark ? brandCopy.appLogoLight : brandCopy.appLogoDark;
  const key = isDark ? "logoDark" : "logoLight";
  return selected || alternate || assets?.[key] || `/assets/stap/logo-${isDark ? "dark" : "light"}.svg`;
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
  root.querySelectorAll?.("[aria-label],[title],[placeholder],[alt]").forEach((el) => {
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
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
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
    if (url !== "/api/auth/login" && error.message.includes("انتهت صلاحية اشتراك"))
      login(error.message);
    throw error;
  }
  return data;
};
window.api = api;
const json = (body) => JSON.stringify(body);
const themeClass = () => "theme-stap-default";
function setThemeCatalog(catalog = [], fonts = []) {
  const fixedIds = new Set((window.ThemeSystem?.FIXED_THEMES || []).map((theme) => theme.id));
  window.themeCatalog = Array.isArray(catalog)
    ? catalog.filter((theme) => fixedIds.has(theme?.id))
    : [];
  window.fontCatalog = [];
}
function themeLabel(id) {
  return (
    window.themeCatalog?.find((theme) => theme.id === id)?.name ||
    window.ThemeSystem?.FIXED_THEMES?.find((theme) => theme.id === id)?.name ||
    "ستيب كلاسيك · Stap Classic"
  );
}
function isKnownTheme(id) {
  return window.themeCatalog?.some((theme) => theme.id === id) || false;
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
  const overrides = JSON.parse(JSON.stringify(data.overrides || {}));
  const sharedModal = window.globalModalOverrides || {};
  if (Object.keys(sharedModal).length) {
    overrides.components ||= {};
    for (const [surfaceId] of window.ThemeSystem.SURFACES) {
      const current = overrides.components[surfaceId]?.modal || {};
      const mergedModal = {};
      for (const modeName of ["light", "dark"])
        mergedModal[modeName] = {
          ...(sharedModal[modeName] || {}),
          ...(current[modeName] || {}),
        };
      overrides.components[surfaceId] = {
        ...(overrides.components[surfaceId] || {}),
        modal: mergedModal,
      };
    }
  }
  const appearance =
    overrides.appearance || assigned.appearance || data.defaultTheme?.appearance || "system";
  const dark =
    appearance === "dark" ||
    (appearance === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const mode = dark ? "dark" : "light";
  const baseTheme = data.defaultTheme || window.ThemeSystem.DEFAULT_THEME,
    resolvedOverrides = overrides;
  const resolved = window.ThemeSystem.resolve(baseTheme, assigned, resolvedOverrides, surface, "", mode);
  for (const [component] of window.ThemeSystem.COMPONENTS) {
    const layer = window.ThemeSystem.resolve(
      baseTheme,
      assigned,
      resolvedOverrides,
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
    document.body.dataset.showSidebar = String(resolved.layout.showSidebar !== false);
    for (const [key, value] of Object.entries(resolved.visibility || {}))
      document.body.dataset[`show${key[0].toUpperCase()}${key.slice(1)}`] = String(value !== false);
    document.body.dataset.themeMotion = String(Boolean(resolved.motion.enabled));
  }
  const assets = resolved.assets || {};
  document.querySelectorAll(".stap-platform-logo").forEach((img) => {
    img.src = platformLogoFor(mode, assets);
  });
  const modeIcon = `/assets/stap/app-icon-${mode}.svg`,
    configuredIcon = assets.favicon;
  const themeIcon =
    !configuredIcon || (mode === "dark" && configuredIcon === "/assets/stap/app-icon-light.svg")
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
  else if (definition?.themeData) applyCentralTheme(definition.themeData, surface);
}
function applyAdminTheme(surface = "dashboard") {
  if (window.platformTheme)
    applyCentralTheme(
      {
        defaultTheme: window.ThemeSystem.DEFAULT_THEME,
        assignedTheme: window.platformTheme,
        overrides: window.adminThemeOverrides || {},
      },
      surface,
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
    parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--text-swap-dur")) ||
    200;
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
  "تم إشعار العميل أن طلبه جاهز": "The customer was notified that the order is ready",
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
  "لا توجد رسائل. ابدأ المحادثة هنا.": "No messages yet. Start the conversation here.",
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
  "كل طلب واضح. كل خطوة في وقتها.": "Every order is clear. Every step, on time.",
  "أدرج ما يبيعه متجرك وحدد تقدير وقت التحضير.": "Add your products and set preparation times.",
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
  "تعذر تفعيل الإشعار على هذا الجهاز.": "Could not enable notifications on this device.",
  "هذا القسم غير متاح لهذا المتجر": "This section is unavailable for this store",
  "الأقسام غير متاحة لهذا المتجر. تواصل مع الأدمن.": "Sections are unavailable. Contact the admin.",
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
  "أضف المنتجات وحدد مدة تحضير كل صنف.": "Add products and set the preparation time for each item.",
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
  "أدخل اسم العميل وتفاصيل الطلب.": "Enter the customer name and order details.",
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
  "هوية واضحة وتجربة سلسة لكل عميل.": "A clear identity and a smooth customer experience.",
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
  "تظهر في بطاقة المتجر وشاشة الطلب.": "Shown on the store card and order screen.",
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
  "يرجى تقييم تجربتك على Google Maps": "Please rate your experience on Google Maps",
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
  "لم يحدد الأدمن تاريخ انتهاء الاشتراك بعد.": "The admin has not set an expiry date yet.",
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
for (const [ar, en] of Object.entries(translations)) reverseTranslations[en] = ar;
Object.assign(translations, {
  "فعّل صوت الجاهزية": "Enable ready sound",
  "صوت الجاهزية مفعّل": "Ready sound enabled",
  "نغمة قصيرة عند بقاء بطاقة الطلب مفتوحة.": "A short chime while the order card stays open.",
  "تعذر تشغيل الصوت في هذا المتصفح.": "Sound could not be enabled in this browser.",
  "تم استلام الطلب": "Order received",
  "شكراً لزيارتك": "Thank you for visiting",
});
for (const [ar, en] of Object.entries({
  "فعّل صوت الجاهزية": "Enable ready sound",
  "صوت الجاهزية مفعّل": "Ready sound enabled",
  "نغمة قصيرة عند بقاء بطاقة الطلب مفتوحة.": "A short chime while the order card stays open.",
  "تعذر تشغيل الصوت في هذا المتصفح.": "Sound could not be enabled in this browser.",
  "تم استلام الطلب": "Order received",
  "شكراً لزيارتك": "Thank you for visiting",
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
    const translated = language === "en" ? translations[trimmed] : reverseTranslations[trimmed];
    if (translated) node.nodeValue = original.replace(trimmed, translated);
  }
  root
    .querySelectorAll?.("input[placeholder],textarea[placeholder],button[aria-label]")
    .forEach((el) => {
      for (const attr of ["placeholder", "aria-label"]) {
        const value = el.getAttribute(attr);
        if (value) {
          const translated = language === "en" ? translations[value] : reverseTranslations[value];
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
    button.textContent = getLanguagePreference() === "ar" ? "English" : "العربية";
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
  box.setAttribute("aria-label", isAdmin ? `محادثة ${shopName}` : "التواصل مع الأدمن");
  box.innerHTML = `<header><div><strong>${isAdmin ? `محادثة ${esc(shopName)}` : "تواصل مع الأدمن"}</strong><small>${isAdmin ? "رسائل هذا المتجر" : "نحن هنا لمساعدتك"}</small></div><button type="button" class="close" aria-label="إغلاق">${window.StepIcons.svg("close", 18)}</button></header><div class="direct-chat-messages" aria-live="polite"><div class="loading-row">جاري تحميل المحادثة…</div></div><form class="direct-chat-compose"><textarea class="input" name="text" rows="2" maxlength="1000" placeholder="اكتب رسالتك…" required></textarea><button class="button primary" type="submit">إرسال</button></form>`;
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
        getComputedStyle(document.documentElement).getPropertyValue("--panel-close-dur"),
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
        document.querySelectorAll(`[data-chat="${CSS.escape(chat.id)}"]`).forEach((button) => {
          button.textContent = chat.unread ? `المحادثة · ${chat.unread}` : "المحادثة";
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
        latest?.sender === "admin" && chatLastSeen.__shop && latest.createdAt > chatLastSeen.__shop;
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
        hasNew = latest?.sender === "admin" && latest.createdAt > (window.shopChatLastOpened || "");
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
  const mode = document.documentElement.dataset.themeMode === "dark" ? "dark" : "light",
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
  if (description) description.content = `${siteName} لإدارة الطلبات ومتابعتها.`;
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
  const mode = document.documentElement.dataset.themeMode === "dark" ? "dark" : "light",
    assets = window.platformTheme?.modes?.[mode]?.assets || {};
  document.querySelectorAll(".brand").forEach((container) => {
    const logo = container.querySelector(".stap-platform-logo");
    if (logo) logo.src = platformLogoFor(mode, assets);
    if (container.querySelector(".brand-shop-icon")) return;
    const title = container.querySelector(":scope > span:not(.brand-mark)");
    if (title?.firstChild?.nodeType === Node.TEXT_NODE) title.firstChild.textContent = siteName;
  });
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
    ["cashier", "package", "إدخال الكاشير"],
    ["menu", "coffee", "قائمة الأصناف"],
    ["design", "brush", "تصميم المتجر"],
  ];
  const nav = admin
    ? [
        ["home", "store", "المتاجر"],
        ["settings", "settings", "إعدادات النظام"],
      ]
    : storeNav.filter(([id]) =>
        (window.storeInfo?.visibleSections || ["home", "cashier", "menu", "design"]).includes(id),
      );
  const extraTranslations = {
    "التواصل مع الأدمن": "Contact admin",
    "إدخال الكاشير": "Cashier entry",
    "طلبات الكاشير": "Cashier orders",
    "إدارة الطلبات": "Order management",
    "إنشاء طلب وتحديث حالته فقط": "Create orders and update their status",
    "إنشاء طلب جديد": "Create a new order",
    "رقم الفاتورة": "Invoice number",
    "مثال: 1542": "For example: 1542",
    "أدخل رقم الفاتورة من الكاشير. رقم طلب STEP ينشأ تلقائيًا ويظهر للعميل.": "Enter the POS invoice number. STEP generates an order number and shows it to the customer.",
    "إنشاء الطلب": "Create order",
    "شاشة QR": "QR screen",
    "الطلبات": "Orders",
    "رقم الطلب": "Order number",
    "الحالة": "Status",
    "وقت الإنشاء": "Created",
    "تحديث الحالة": "Update status",
    "تم الاستلام": "Received",
    "بدء التحضير": "Start preparing",
    "جاهز للاستلام": "Ready for pickup",
    "تأكيد التسليم": "Confirm delivery",
    "مكتمل": "Completed",
    "لا توجد طلبات في هذه القائمة.": "No orders in this list.",
    "الطلبات المكتملة": "Completed orders",
    "تصفير المكتمل": "Clear completed",
    "إدخال طلب من الكاشير": "Enter a cashier order",
    "أدخل الاسم أو الرقم الظاهر في الكاشير. رقم طلب STEP ينشأ تلقائيًا.": "Enter the name or reference shown by the POS. STEP creates its order number automatically.",
    "اسم أو رقم مرجع الكاشير": "Cashier name or reference number",
    "طلب عبر الكاشير": "Cashier order",
    "المرجع": "Reference",
    "لا توجد طلبات من الكاشير حاليًا.": "No cashier orders yet.",
    "إظهار إدخال الكاشير لصاحب المتجر": "Show cashier entry to the store owner",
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
    "لا توجد رسائل. ابدأ المحادثة هنا.": "No messages yet. Start the conversation here.",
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
  const shopScope =
    !admin && window.storeInfo?.slug ? ` data-shop-slug="${esc(window.storeInfo.slug)}"` : "";
  app.innerHTML = `<div class="shell"${shopScope}><aside class="rail">${brand(admin)}<div class="rail-label">${esc(brandCopy.workspaceLabel)}</div><nav class="rail-nav">${nav.map(([id, ico, label]) => `<button class="nav-item ${id === active ? "active" : ""}" ${id === "chat" ? 'id="shopChatLaunch" type="button" aria-label="التواصل مع الأدمن" title="التواصل مع الأدمن"' : 'data-page="' + id + '"'}><span class="nav-ico">${window.StepIcons.svg(ico, 20)}${id === "chat" ? '<span class="t-badge" data-open="false"><span class="t-badge-dot"></span></span>' : ""}</span><span class="nav-text">${label}</span></button>`).join("")}</nav><div class="rail-bottom"><strong>${esc(displayName)}</strong>${esc(admin ? brandCopy.adminFooter : brandCopy.shopFooter)}<br>${esc(siteName)} · ${esc(brandCopy.workLabel)}</div></aside><main class="work"><header class="topline"><div><div class="eyebrow">${admin ? "مساحة الأدمن" : "مساحة المتجر"}</div><h1 class="page-title" id="pageTitle">${admin ? "المتاجر" : "إدارة الطلبات"}</h1></div><div class="top-actions">${!admin && active === "cashier" ? `<button class="button soft cashier-home-button" type="button" data-page="home">${window.StepIcons.svg("arrow-right", 18)} الشاشة الرئيسية</button>` : ""}<button class="icon-button" id="refreshBtn" aria-label="تحديث">${window.StepIcons.svg("refresh", 20)}</button>${admin ? `<div class="profile"><div><strong>${esc(displayName)}</strong><small>سوبر أدمن</small></div></div>` : ""}<button class="button soft" id="logoutBtn"><span>${window.StepIcons.svg("logout", 16)}</span> خروج</button></div></header><section id="view">${body}</section></main></div>`;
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
          admin ? adminView(btn.dataset.page, user) : storeView(btn.dataset.page, user)),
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
  applyAdminTheme("login");
  app.innerHTML = `<main class="login-wrap"><section class="login-art">${platformBrand(brandCopy.loginBrandTag)}<h2 id="loginHeadline"></h2><p id="loginIntro"></p><div class="art-mark" aria-hidden="true"><i></i><i></i><i></i></div><div class="art-foot" id="loginBrandTag"></div></section><section class="login-side"><div class="login-box">${platformBrand("")}<h1>مرحبًا بك</h1><p class="login-intro">سجّل الدخول إلى مساحة إدارة الطلبات</p><form id="loginForm" class="form-stack"><div class="field"><label for="username">اسم المستخدم</label><input class="input" id="username" name="username" autocomplete="username" placeholder="مثال: admin" required></div><div class="field"><label for="password">كلمة المرور</label><input class="input" id="password" name="password" type="password" autocomplete="current-password" placeholder="أدخل كلمة المرور" required></div><div class="error" id="loginError"></div><button class="button primary" type="submit">دخول إلى لوحة العمل ${window.StepIcons.svg("arrow-left", 18)}</button></form><div class="secure-note">${window.StepIcons.svg("shield", 18)}<span>اتصال خاص وجلسة آمنة. أنشئ حسابات المتاجر من لوحة الأدمن.</span></div></div></section></main>`;
  document.getElementById("loginHeadline").textContent = brandCopy.loginHeadline;
  document.getElementById("loginIntro").textContent = brandCopy.loginIntro;
  document.getElementById("loginBrandTag").textContent = brandCopy.loginBrandTag;
  const form = document.getElementById("loginForm");
  if (initialMessage) document.getElementById("loginError").textContent = initialMessage;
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
      data.user.role === "admin" ? adminView("home", data.user) : storeView("home", data.user);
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
/** يقرأ قيمة افتراضية من بنية الثيم لنفس المسار الذي يستخدمه محرر المتجر. */
function savedThemeDefaultValue(config, path) {
  const parts = path.split(".");
  if (parts[0] === "surfaces") {
    const mode = parts[2];
    return parts.slice(3).reduce((value, key) => value?.[key], config?.modes?.[mode]);
  }
  if (parts[0] === "components") {
    const modeIndex = parts.findIndex((part) => part === "light" || part === "dark");
    if (modeIndex < 0) return undefined;
    return parts
      .slice(modeIndex + 1)
      .reduce((value, key) => value?.[key], config?.modes?.[parts[modeIndex]]?.components?.[parts[2]]);
  }
  return undefined;
}
/** يعرض مكتبة الثيمات المحفوظة ويدير تحميلها وحذفها من داخل محرر المتجر. */
async function bindSavedThemeLibrary(host, shop, callbacks = {}) {
  const panel = document.createElement("section");
  panel.className = "field theme-library-panel";
  panel.innerHTML = `<strong>الثيمات المحفوظة</strong><small>احفظ التعديلات الحالية باسم، ثم حمّلها لاحقًا إلى محرر أي متجر.</small><div class="form-grid"><input class="input" id="savedThemeName" maxlength="50" minlength="2" placeholder="اسم الثيم" aria-label="اسم الثيم المحفوظ"><button class="button soft" type="button" id="saveNamedTheme">حفظ باسم</button></div><label class="field"><span>اختيار ثيم محفوظ</span><select class="input" id="savedThemeSelect"><option value="">اختر ثيمًا محفوظًا</option></select></label><div class="row-actions"><button class="button primary" type="button" id="loadSavedTheme" disabled>تحميله في المحرر</button><button class="button soft del" type="button" id="deleteSavedTheme" disabled>حذف الثيم</button></div><small>تحميل الثيم يملأ المحرر فقط. اضغط «حفظ التعديلات» لتطبيقه على هذا المتجر.</small>`;
  host.querySelector(".theme-customizer")?.after(panel);
  if (!panel.isConnected) return;
  const form = host.querySelector("#shopForm"),
    select = panel.querySelector("#savedThemeSelect"),
    loadButton = panel.querySelector("#loadSavedTheme"),
    deleteButton = panel.querySelector("#deleteSavedTheme"),
    nameInput = panel.querySelector("#savedThemeName");
  let themes = [],
    baseOverrides = shop?.themeOverrides || {};
  const refresh = async (selectedId = "") => {
    ({ themes } = await api("/api/admin/themes"));
    select.innerHTML = `<option value="">اختر ثيمًا محفوظًا</option>${themes.map((theme) => `<option value="${esc(theme.id)}">${esc(theme.name)}</option>`).join("")}`;
    select.value = selectedId;
    loadButton.disabled = !select.value;
    deleteButton.disabled = !select.value;
  };
  select.addEventListener("change", () => {
    loadButton.disabled = !select.value;
    deleteButton.disabled = !select.value;
  });
  panel.querySelector("#saveNamedTheme").addEventListener("click", async () => {
    const name = nameInput.value.trim(),
      selectedThemeId = form.querySelector('input[name="theme"]:checked')?.value,
      baseTheme = themes.find((theme) => theme.id === selectedThemeId)?.baseTheme || selectedThemeId,
      themeOverrides = collectShopThemeOverrides(
        host.querySelector(".theme-customizer"),
        baseOverrides,
      ),
      customerCardStyle = form.elements.namedItem("customerCardStyle").value;
    if (name.length < 2) return toast("اكتب اسمًا للثيم من حرفين على الأقل");
    try {
      const result = await api("/api/admin/themes", {
        method: "POST",
        body: json({ name, baseTheme, themeOverrides, customerCardStyle }),
      });
      nameInput.value = "";
      await refresh(result.theme.id);
      callbacks.onSaved?.(result.theme);
      applySavedTheme(result.theme);
      toast("تم حفظ الثيم بالاسم المحدد");
    } catch (error) {
      toast(error.message);
    }
  });
  const applySavedTheme = (saved) => {
    if (!saved) return;
    const themeConfig = window.ThemeSystem.FIXED_THEMES.find((theme) => theme.id === saved.baseTheme)?.config;
    if (!themeConfig) return toast("الثيم الأساسي لهذا الحفظ لم يعد متاحًا");
    const isSavedTheme = themes.some((theme) => theme.id === saved.id),
      selectedId = isSavedTheme ? saved.id : saved.baseTheme,
      themeRadio = form.querySelector(`input[name="theme"][value="${CSS.escape(selectedId)}"]`);
    if (themeRadio) themeRadio.checked = true;
    form.querySelectorAll('input[name="theme"]').forEach((input) =>
      input.closest(".fixed-theme-choice")?.classList.toggle("selected", input.checked),
    );
    baseOverrides = saved.themeOverrides || {};
    host.querySelectorAll(".theme-customizer [data-theme-path]").forEach((input) => {
      const path = input.dataset.themePath,
        defaults = savedThemeDefaultValue(themeConfig, path),
        overrideValue = path.split(".").reduce((value, key) => value?.[key], baseOverrides),
        fallback = defaults ?? (input.type === "checkbox" ? true : input.value),
        value = overrideValue === undefined ? fallback : overrideValue;
      input.dataset.themeInitial = String(fallback);
      if (input.type === "checkbox") input.checked = value !== false;
      else if (value !== undefined && value !== null) input.value = String(value);
    });
    const cardStyle = form.elements.namedItem("customerCardStyle");
    cardStyle.value = saved.customerCardStyle || "split";
    form.querySelector("#cardStylePreview").dataset.style = cardStyle.value;
    select.value = isSavedTheme ? saved.id : "";
    loadButton.disabled = !isSavedTheme;
    deleteButton.disabled = !isSavedTheme;
    callbacks.onApply?.(saved, isSavedTheme);
    if (isSavedTheme) toast("حُمّل الثيم في المحرر؛ احفظ التعديلات لتطبيقه على المتجر");
  };
  loadButton.addEventListener("click", () => {
    applySavedTheme(themes.find((theme) => theme.id === select.value));
  });
  deleteButton.addEventListener("click", async () => {
    const saved = themes.find((theme) => theme.id === select.value);
    if (!saved || !confirm(`حذف الثيم المحفوظ «${saved.name}»؟`)) return;
    try {
      await api(`/api/admin/themes/${encodeURIComponent(saved.id)}`, { method: "DELETE" });
      await refresh();
      callbacks.onDeleted?.(saved);
      toast("تم حذف الثيم المحفوظ");
    } catch (error) {
      toast(error.message);
    }
  });
  try {
    await refresh();
  } catch (error) {
    panel.querySelector("small").textContent = error.message || "تعذر تحميل الثيمات المحفوظة";
  }
  return {
    getBaseOverrides: () => baseOverrides,
    applyTheme: applySavedTheme,
    resetTheme: () =>
      applySavedTheme({
        id: "",
        baseTheme: "stap-default",
        themeOverrides: {},
        customerCardStyle: form.elements.namedItem("customerCardStyle").value || "split",
      }),
  };
}
// -----------------------------------------------------------------------------
// صفحات الأدمن: إعدادات المنصة والمتاجر وإدارة حسابات المحلات
// -----------------------------------------------------------------------------
async function adminSettingsView(user) {
  const [{ settings }, savedThemeResponse] = await Promise.all([
    api("/api/admin/settings"),
    api("/api/admin/themes").catch(() => ({ themes: [] })),
  ]);
  const savedThemes = savedThemeResponse.themes || [],
    currentSavedTheme = savedThemes.find((theme) => theme.id === settings.adminSavedThemeId),
    selectedAdminThemeId = currentSavedTheme?.id || "stap-default",
    adminThemeChoices = [
      (window.themeCatalog || []).find((theme) => theme.id === "stap-default"),
      ...savedThemes,
    ]
    .filter(Boolean)
    .map(
      (theme) => {
        const colors = theme.previewColors || (() => {
          const palette = window.ThemeSystem.FIXED_THEMES.find(
            (entry) => entry.id === (theme.baseTheme || theme.id),
          )?.config?.modes.light.colors || {};
          return [palette.background, palette.accent, palette.panel, palette.text];
        })();
        return `<label class="fixed-theme-choice ${theme.id === selectedAdminThemeId ? "selected" : ""}"><input type="radio" name="adminTheme" value="${esc(theme.id)}" ${theme.id === selectedAdminThemeId ? "checked" : ""} required><span class="fixed-theme-swatches">${colors.map((color) => `<i style="--theme-swatch:${esc(color)}" aria-hidden="true"></i>`).join("")}</span><strong>${esc(theme.name)}</strong></label>`;
      },
    )
    .join("");
  const body = `${sectionHead("إعدادات النظام", "إعدادات المنصة وحساب السوبر أدمن.")}<div class="admin-settings form-stack"><form id="adminThemeForm" class="panel card form-stack"><h2 class="section-title">ثيم لوحة الأدمن</h2><p class="section-sub">اختر ستيب كلاسيك أو ثيمًا محفوظًا. يتغير مظهر لوحة الأدمن فقط.</p><fieldset class="field fixed-theme-field"><legend>ثيم لوحة الأدمن</legend><div class="fixed-theme-choices">${adminThemeChoices}</div></fieldset><button class="button primary" type="submit">حفظ ثيم لوحة الأدمن</button></form><form id="platformIdentityForm" class="panel card form-stack"><h2 class="section-title">هوية الموقع</h2><label class="field"><span>اسم الموقع</span><input class="input" name="appName" maxlength="40" minlength="2" value="${esc(settings.appName || "STEP")}" required></label><label class="field"><span>أيقونة التطبيق (اختياري)</span><input class="input" name="icon" type="file" accept="image/jpeg,image/png,image/webp"></label><img class="app-icon-preview" src="${esc(siteIcon || "/assets/stap/app-icon-light.svg")}" alt="أيقونة التطبيق"><div class="form-grid"><div class="field"><label>شعار الوضع النهاري</label><input class="input" name="logoLight" type="file" accept="image/jpeg,image/png,image/webp"><img class="app-icon-preview app-logo-preview" data-logo-preview="light" src="${esc(brandCopy.appLogoLight || "/assets/stap/logo-light.svg")}" alt="شعار الوضع النهاري"></div><div class="field"><label>شعار الوضع الليلي</label><input class="input" name="logoDark" type="file" accept="image/jpeg,image/png,image/webp"><img class="app-icon-preview app-logo-preview" data-logo-preview="dark" src="${esc(brandCopy.appLogoDark || "/assets/stap/logo-dark.svg")}" alt="شعار الوضع الليلي"></div></div><small>يبدّل الموقع الشعار تلقائيًا حسب الوضع الفاتح أو الداكن.</small><label class="field"><span>اسم السوبر أدمن الظاهر</span><input class="input" name="adminDisplayName" maxlength="60" value="${esc(settings.adminDisplayName || "")}"></label><button class="button primary">حفظ الهوية</button></form><section class="panel card form-stack"><h2 class="section-title">تعديل النصوص</h2><form id="textOverrideForm" class="brand-copy-grid"><label class="field"><span>النص الحالي</span><input class="input" name="source" maxlength="120" required></label><label class="field"><span>النص البديل</span><input class="input" name="replacement" maxlength="120" required></label><button class="button primary">حفظ النص</button></form><div class="style-preset-list">${
    Object.entries(settings.textOverrides || {})
      .map(
        ([source, replacement], index) =>
          `<article class="style-preset-row"><div><strong>${esc(source)}</strong><small>← ${esc(replacement)}</small></div><button class="mini-button del" type="button" data-text-override="${index}">حذف</button></article>`,
      )
      .join("") || '<p class="completed-empty">لا توجد تعديلات نصية.</p>'
  }</div></section><form id="adminPasswordForm" class="panel card form-stack"><h2 class="section-title">تغيير كلمة مرور السوبر أدمن</h2><label class="field"><span>كلمة المرور الحالية</span><input class="input" name="currentPassword" type="password" autocomplete="current-password" required></label><label class="field"><span>كلمة المرور الجديدة</span><input class="input" name="newPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>${settings.twoFactorEnabled ? '<label class="field"><span>رمز المصادقة</span><input class="input" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label>' : ""}<button class="button primary">تحديث كلمة المرور</button></form><section class="panel card form-stack"><h2 class="section-title">التحقق بخطوتين</h2><p class="section-sub">طبقة حماية إضافية لحساب السوبر أدمن.</p>${settings.twoFactorEnabled ? '<p class="inline-alert">التحقق بخطوتين مفعّل.</p><button class="button soft" id="disableAdmin2fa" type="button">إيقاف التحقق بخطوتين</button>' : '<button class="button soft" id="enableAdmin2fa" type="button">إعداد التحقق بخطوتين</button>'}<div id="twoFactorSetup" class="form-stack"></div></section></div>`;
  shell(user, "settings", body);
  document.getElementById("adminThemeForm")?.insertAdjacentHTML("afterend", adminCustomizationFields(settings));
  document.querySelectorAll('.theme-customizer input[type="range"]').forEach((input) => {
    input.addEventListener("input", () => {
      const output = input.closest(".theme-custom-control")?.querySelector("output");
      if (output) output.textContent = `${input.value}${input.dataset.themePath.endsWith("Blur") ? "px" : "%"}`;
    });
  });
  document.getElementById("pageTitle").textContent = "إعدادات النظام";
  applyAdminTheme();
  document.getElementById("saveAdminCustomization").onclick = async () => {
    const overrides = collectShopThemeOverrides(
      document.querySelector(".theme-customizer"),
      settings.adminThemeOverrides || {},
      false,
    );
    try {
      const result = await api("/api/admin/settings", {
        method: "PATCH",
        body: json({ adminThemeOverrides: overrides }),
      });
      window.adminThemeOverrides = result.settings.adminThemeOverrides || {};
      window.globalModalOverrides = window.adminThemeOverrides.components?.dashboard?.modal || {};
      applyAdminTheme();
      toast("تم حفظ تخصيص لوحة الأدمن");
    } catch (error) {
      toast(error.message);
    }
  };
  document.getElementById("resetAdminCustomization").onclick = async () => {
    if (!confirm("سيتم إرجاع ألوان ومقاسات لوحة الأدمن الافتراضية. هل تريد المتابعة؟")) return;
    try {
      const result = await api("/api/admin/settings", {
        method: "PATCH",
        body: json({ adminThemeOverrides: {} }),
      });
      window.adminThemeOverrides = result.settings.adminThemeOverrides || {};
      window.globalModalOverrides = {};
      toast("تم إرجاع تخصيص لوحة الأدمن للافتراضي");
      adminSettingsView(user);
    } catch (error) {
      toast(error.message);
    }
  };
  const adminThemeForm = document.getElementById("adminThemeForm");
  adminThemeForm.addEventListener("change", (event) => {
    if (event.target.name !== "adminTheme") return;
    adminThemeForm
      .querySelectorAll(".fixed-theme-choice")
      .forEach((choice) =>
        choice.classList.toggle(
          "selected",
          choice.querySelector('input[name="adminTheme"]')?.checked || false,
        ),
      );
  });
  adminThemeForm.onsubmit = async (event) => {
    event.preventDefault();
    const selectedThemeId = adminThemeForm.elements.namedItem("adminTheme").value,
      selectedTheme = savedThemes.find((theme) => theme.id === selectedThemeId),
      adminTheme = selectedTheme?.baseTheme || selectedThemeId,
      adminThemeOverrides = selectedTheme?.themeOverrides || {};
    try {
      const result = await api("/api/admin/settings", {
        method: "PATCH",
        body: json({
          adminTheme,
          adminSavedThemeId: selectedTheme?.id || "",
          adminThemeOverrides,
        }),
      });
      window.adminThemeId = result.settings.adminTheme;
      window.adminThemeOverrides = result.settings.adminThemeOverrides || {};
      window.globalModalOverrides = window.adminThemeOverrides.components?.dashboard?.modal || {};
      window.platformTheme =
        window.ThemeSystem.FIXED_THEMES.find((theme) => theme.id === window.adminThemeId)?.config ||
        window.ThemeSystem.DEFAULT_THEME;
      applyAdminTheme();
      toast("تم تطبيق ثيم لوحة الأدمن");
    } catch (error) {
      toast(error.message);
    }
  };
  document.getElementById("platformIdentityForm").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      const icon = form.elements.icon.files[0]
        ? await compressShopImage(form.elements.icon.files[0], 512)
        : "";
      const logoLight = form.elements.logoLight.files[0]
        ? await compressShopImage(form.elements.logoLight.files[0], 1000)
        : "";
      const logoDark = form.elements.logoDark.files[0]
        ? await compressShopImage(form.elements.logoDark.files[0], 1000)
        : "";
      const branding = { ...settings.branding };
      if (icon) branding.appIcon = icon;
      if (logoLight) branding.appLogoLight = logoLight;
      if (logoDark) branding.appLogoDark = logoDark;
      const result = await api("/api/admin/settings", {
        method: "PATCH",
        body: json({
          appName: form.elements.appName.value.trim(),
          adminDisplayName: form.elements.adminDisplayName.value.trim(),
          branding,
        }),
      });
      siteName = result.settings.appName;
      siteIcon = result.settings.branding.appIcon || "";
      brandCopy = { ...brandCopy, ...result.settings.branding };
      user.displayName = result.settings.adminDisplayName;
      syncPlatformIcon();
      toast("تم حفظ الهوية");
      adminSettingsView(user);
    } catch (error) {
      toast(error.message);
    }
  };
  for (const mode of ["light", "dark"]) {
    const input = document.querySelector(
      `#platformIdentityForm [name="logo${mode === "light" ? "Light" : "Dark"}"]`,
    );
    input.onchange = async () => {
      try {
        const preview = document.querySelector(`[data-logo-preview="${mode}"]`);
        if (input.files[0]) preview.src = await compressShopImage(input.files[0], 1000);
      } catch (error) {
        input.value = "";
        toast(error.message);
      }
    };
  }
  document.getElementById("textOverrideForm").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      next = {
        ...(settings.textOverrides || {}),
        [form.elements.source.value.trim()]: form.elements.replacement.value.trim(),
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
  document.getElementById("enableAdmin2fa")?.addEventListener("click", async () => {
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
  document.getElementById("disableAdmin2fa")?.addEventListener("click", async () => {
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
async function adminView(page = "home", user = { username: "admin", role: "admin" }) {
  window.currentUser = user;
  document.body.dataset.userRole = "admin";
  if (!window.adminThemeLoaded) {
    const [catalog, adminSettings] = await Promise.all([
      api("/api/admin/store-themes").catch(() => ({
        themes: window.ThemeSystem.FIXED_THEMES.map(({ id, name, config }) => ({
          id,
          name,
          previewColors: [
            config.modes.light.colors.background,
            config.modes.light.colors.accent,
            config.modes.light.colors.panel,
            config.modes.light.colors.text,
          ],
        })),
      })),
      api("/api/admin/settings").catch(() => ({
        settings: { adminTheme: "stap-default" },
      })),
    ]);
    setThemeCatalog(catalog.themes);
    window.adminThemeId = adminSettings.settings.adminTheme;
    window.adminThemeOverrides = adminSettings.settings.adminThemeOverrides || {};
    window.globalModalOverrides = window.adminThemeOverrides.components?.dashboard?.modal || {};
    window.platformTheme =
      window.ThemeSystem.FIXED_THEMES.find((theme) => theme.id === window.adminThemeId)?.config ||
      window.ThemeSystem.DEFAULT_THEME;
    window.adminThemeLoaded = true;
  }
  applyAdminTheme();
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
  ])}${sectionHead("المتاجر", "إدارة المتاجر والحسابات والأصناف والطلبات والتصميم من صفحة واحدة.", `<button class="button primary" id="addShopBtn">${window.StepIcons.svg("plus", 18)} إضافة متجر</button>`)}<div class="panel table-wrap shop-admin-table-wrap"><table class="table shop-admin-table"><thead><tr><th>المتجر</th><th>اسم المستخدم</th><th>شاشة الطلب</th><th>المظهر</th><th>الاشتراك</th><th>الحالة</th><th>إدارة</th></tr></thead><tbody>${all.length ? all.map((s) => `<tr><td><div class="shopcell">${s.iconImage ? `<img class="shop-avatar shop-avatar-image" src="${esc(s.iconImage)}" alt="">` : `<span class="shop-avatar">${window.StepIcons.svg("store", 20)}</span>`}<span>${esc(s.name)}<small class="subtle" style="display:block">أُضيف ${new Date(s.createdAt).toLocaleDateString(uiLocale())}</small></span></div></td><td>${esc(s.username)}</td><td><a class="table-link" target="_blank" href="/screen/${encodeURIComponent(s.slug)}">شاشة الطلبات ${window.StepIcons.svg("arrow-up-right", 14)}</a></td><td>${s.orderMode === "custom" ? "طلب يدوي" : "قائمة أصناف"} · ${themeLabel(s.theme)}</td><td>${!s.subscriptionEndDate ? (english ? "Not set" : "غير محدد") : s.subscriptionExpired ? (english ? "Expired" : "منتهي") : english ? `${s.subscriptionDaysRemaining} days left · Until ${new Date(`${s.subscriptionEndDate}T00:00:00`).toLocaleDateString(uiLocale())}` : `باقي ${s.subscriptionDaysRemaining} يوم · ${new Date(`${s.subscriptionEndDate}T00:00:00`).toLocaleDateString(uiLocale())}`}</td><td><span class="pill ${s.subscriptionExpired || !s.active ? "off" : ""}">${s.subscriptionExpired ? "منتهي" : s.active ? "نشط" : "متوقف"}</span></td><td><div class="row-actions"><button class="mini-button" data-orders="${esc(s.id)}">الطلبات</button><button class="mini-button" data-chat="${esc(s.id)}">المحادثة</button><button class="mini-button" data-edit="${esc(s.id)}">تعديل</button><button class="mini-button" data-menu="${esc(s.id)}">الأصناف</button><button class="mini-button" data-toggle="${esc(s.id)}" data-active="${s.active}" ${s.subscriptionExpired ? 'disabled title="مدد الاشتراك من التعديل أولًا"' : ""}>${s.active ? "إيقاف" : "تفعيل"}</button><button class="mini-button del" data-delete="${esc(s.id)}">حذف</button></div></td></tr>`).join("") : `<tr><td colspan="7" class="empty">لا توجد متاجر بعد. ابدأ بإضافة أول متجر.</td></tr>`}</tbody></table></div><div class="inline-alert" style="margin-top:14px">الأدمن سوبر أدمن: صلاحية كاملة لإدارة حسابات المتاجر وأصنافها وطلباتها وتصميمها. رابط تقييم Google Maps يحدده الأدمن فقط.</div>`;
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
  app
    .querySelectorAll("[data-edit]")
    .forEach((b) => (b.onclick = () => shopModal(all.find((s) => s.id === b.dataset.edit))));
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
  const { orders } = await api(`/api/admin/shops/${encodeURIComponent(shop.id)}/orders`);
  const active = orders.filter((order) => order.status !== "completed"),
    completed = orders.filter((order) => order.status === "completed");
  const renderOrder = (o) =>
    `<article class="order-card"><div class="order-no">#${esc(o.number)}</div><div><div class="order-title">${o.customerName ? `<span class="subtle">${esc(o.customerName)} · </span>` : ""}${esc(o.item)}</div><div class="order-meta">${new Date(o.createdAt).toLocaleString(uiLocale())} · ${o.prepMinutes ? `تحضير نحو ${o.prepMinutes} د` : "طلب يدوي"}</div></div><div class="order-status ${o.status === "ready" ? "ready" : o.status === "preparing" ? "preparing" : ""}">${labels[o.status]}</div><div class="status-actions">${o.status === "queued" ? `<button class="button soft admin-order-status" data-id="${esc(o.id)}" data-next="preparing">بدء التحضير</button>` : o.status === "preparing" ? `<button class="button lime admin-order-status" data-id="${esc(o.id)}" data-next="ready">جاهز للاستلام</button>` : o.status === "ready" ? `<button class="button primary admin-order-status" data-id="${esc(o.id)}" data-next="completed">تأكيد التسليم</button>` : ""}</div></article>`;
  const body = `${sectionHead(`طلبات ${esc(shop.name)}`, "سوبر أدمن: عرض وتحديث كل طلبات المتجر.", `<button class="button soft" id="backToShops">${window.StepIcons.svg("arrow-right", 18)} المتاجر</button><button class="button primary" id="adminCreateOrder" ${shop.active ? "" : "disabled"}>${window.StepIcons.svg("plus", 18)} طلب جديد</button>`)}<div class="order-list">${active.length ? active.map(renderOrder).join("") : `<div class="panel empty active-empty"><strong>لا توجد طلبات حالية</strong><span>أنشئ طلبًا لهذا المتجر أو راجع المكتمل.</span></div>`}</div><section class="completed-orders"><div class="completed-head"><strong>الطلبات المكتملة <span>${completed.length}</span></strong><button class="mini-button del" id="adminClearCompleted" ${completed.length ? "" : "disabled"}>تصفير المكتمل</button></div>${completed.length ? `<details><summary>عرض الطلبات المكتملة</summary><div class="order-list">${completed.map(renderOrder).join("")}</div></details>` : `<p class="completed-empty">لا توجد طلبات مكتملة حاليًا.</p>`}</section><div class="grid content-grid"><article class="panel card"><div class="eyebrow">إدارة المتجر بالكامل</div><p class="section-sub">تعديل بيانات الحساب ورابط Google Maps والتصميم وطريقة استقبال الطلبات، وإدارة قائمة الأصناف.</p><div class="row-actions"><button class="mini-button" id="adminEditShop">بيانات المتجر</button><button class="mini-button" id="adminEditItems">قائمة الأصناف</button><a class="mini-button" target="_blank" href="/screen/${encodeURIComponent(shop.slug)}">شاشة QR ↗</a></div></article></div>`;
  shell(user, "shops", body);
  document.getElementById("pageTitle").textContent = `طلبات ${shop.name}`;
  document.getElementById("backToShops").onclick = () => adminView("shops", user);
  document.getElementById("adminCreateOrder").onclick = () => storeOrderModal(user, shop);
  document.getElementById("adminClearCompleted").onclick = async () => {
    if (
      !completed.length ||
      !confirm(`سيتم حذف ${completed.length} طلبًا مكتملًا من ${shop.name}. هل تريد المتابعة؟`)
    )
      return;
    try {
      const result = await api(`/api/admin/shops/${encodeURIComponent(shop.id)}/orders/completed`, {
        method: "DELETE",
      });
      toast(`تم تصفير ${result.cleared} طلب مكتمل`);
      adminShopOrdersView(shop, user);
    } catch (e) {
      toast(e.message);
    }
  };
  document.getElementById("adminEditShop").onclick = () => shopModal(shop);
  document.getElementById("adminEditItems").onclick = () => catalogDialog(shop, true);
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
  if (file.size > 15 * 1024 * 1024) throw new Error("اختر صورة حجمها أقل من 15 ميغابايت");
  if (!file.type.startsWith("image/")) throw new Error("اختر ملف صورة صالحًا");
  const image = await createImageBitmap(file),
    scale = Math.min(1, maxSide / Math.max(image.width, image.height)),
    canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const data = canvas.toDataURL("image/webp", 0.82);
  if (data.length > 1_400_000) throw new Error("حجم الصورة بعد الضغط كبير؛ اختر صورة أصغر");
  return data;
}
/** يبني حقول تخصيص مستقلة لواجهات المتجر وشاشة QR وبطاقة العميل. */
function shopCustomizationFields(shop = {}) {
  const config = window.ThemeSystem,
    theme = config?.FIXED_THEMES.find((item) => item.id === shop.theme)?.config || config?.DEFAULT_THEME,
    overrides = shop.themeOverrides || {},
    colors = [
      ["background", "الخلفية"],
      ["backgroundSubtle", "الخلفية الثانوية"],
      ["text", "النص"],
      ["textSecondary", "النص الثانوي"],
      ["muted", "النص الخافت"],
      ["accent", "اللون الأساسي"],
      ["accentText", "نص اللون الأساسي"],
      ["card", "البطاقات"],
      ["panel", "اللوحة الداكنة"],
      ["panelText", "نص اللوحة"],
      ["sidebar", "خلفية القائمة"],
      ["sidebarText", "نص القائمة"],
      ["sidebarActive", "القسم النشط"],
      ["sidebarActiveText", "نص القسم النشط"],
      ["border", "الحدود"],
      ["success", "النجاح"],
      ["warning", "التحذير"],
      ["error", "الخطأ"],
      ["info", "المعلومات"],
    ],
    surfaces = {
      dashboard: ["dashboard", "orders", "menu", "design", "chats", "settings"],
      signage: ["signage"],
      customerCard: ["customerCard"],
    };
  const getDefault = (surface, mode, path) => {
    const [section, key] = path.split(".");
    return theme?.modes?.[mode]?.[section]?.[key] ?? "";
  };
  const valueAt = (surface, mode, path) => {
    const [section, key] = path.split("."),
      override = overrides.surfaces?.[surface]?.[mode]?.[section]?.[key];
    return override ?? getDefault(surface, mode, path);
  };
  const colorFields = (surface, mode) =>
    colors
      .map(([key, label]) => {
        const path = `surfaces.${surface}.${mode}.colors.${key}`;
        const value = valueAt(surface, mode, `colors.${key}`);
        return `<label class="theme-custom-control"><span>${label}</span><input type="color" data-theme-path="${path}" data-theme-initial="${esc(value)}" value="${esc(value)}" aria-label="${label}"></label>`;
      })
      .join("");
  const numberField = (path, label, value, min, max) =>
    `<label class="theme-custom-control"><span>${label}</span><input class="input" type="number" data-theme-path="${path}" data-theme-initial="${esc(value)}" value="${esc(value)}" min="${min}" max="${max}" step="1"></label>`;
  const colorField = (path, label, value) =>
    `<label class="theme-custom-control"><span>${label}</span><input type="color" data-theme-path="${path}" data-theme-initial="${esc(value)}" value="${esc(value)}" aria-label="${label}"></label>`;
  const fontSelect = (field, label) => {
    const value = overrides.surfaces?.dashboard?.light?.typography?.[field] ?? theme?.modes.light.typography[field];
    return `<label class="theme-custom-control"><span>${label}</span><select class="input" data-theme-path="surfaces.dashboard.light.typography.${field}" data-theme-initial="${esc(value)}">${THMANYAH_FONTS.map(([id, name]) => `<option value="${id}" ${value === id ? "selected" : ""}>${name}</option>`).join("")}</select></label>`;
  };
  const checked = (path, fallback = true) => {
    const parts = path.split("."), key = parts.pop(), object = parts.reduce((node, part) => node?.[part], overrides);
    return (object?.[key] ?? fallback) !== false ? "checked" : "";
  };
  const toggle = (path, label, fallback = true) =>
    `<label class="check-option"><input type="checkbox" data-theme-path="${path}" data-theme-initial="${checked(path, fallback) ? "true" : "false"}" ${checked(path, fallback)}> ${label}</label>`;
  const modeTabs = (surface) =>
    `<div class="theme-custom-mode"><fieldset><legend>الوضع النهاري</legend><div class="theme-custom-grid">${colorFields(surface, "light")}</div></fieldset><fieldset><legend>الوضع الليلي</legend><div class="theme-custom-grid">${colorFields(surface, "dark")}</div></fieldset></div>`;
  const storeControls = `
    <details class="theme-custom-section"><summary>لوحة المتجر — ألوان ومقاسات وعناصر الواجهة</summary>${modeTabs("dashboard")}
      <div class="theme-custom-grid">${fontSelect("bodyFont", "خط النصوص")}${fontSelect("headingFont", "خط العناوين")}${fontSelect("numberFont", "خط الأرقام")}</div>
      <div class="theme-custom-grid">${numberField("surfaces.dashboard.light.layout.sidebarWidth", "عرض القائمة الجانبية", overrides.surfaces?.dashboard?.light?.layout?.sidebarWidth ?? theme?.modes.light.layout.sidebarWidth, 180, 360)}${numberField("components.dashboard.card.light.radius", "استدارة البطاقات", overrides.components?.dashboard?.card?.light?.radius ?? theme?.modes.light.components.card.radius, 0, 32)}${numberField("components.dashboard.card.light.padding", "حشو البطاقات", overrides.components?.dashboard?.card?.light?.padding ?? theme?.modes.light.components.card.padding, 0, 56)}${numberField("components.dashboard.button.light.height", "ارتفاع الأزرار", overrides.components?.dashboard?.button?.light?.height ?? theme?.modes.light.components.button.height, 28, 80)}${numberField("components.dashboard.button.light.radius", "استدارة الأزرار", overrides.components?.dashboard?.button?.light?.radius ?? theme?.modes.light.components.button.radius, 0, 32)}${numberField("components.dashboard.button.light.paddingX", "الحشو الأفقي للأزرار", overrides.components?.dashboard?.button?.light?.paddingX ?? theme?.modes.light.components.button.paddingX, 0, 40)}${numberField("components.dashboard.button.light.fontSize", "حجم نص الأزرار", overrides.components?.dashboard?.button?.light?.fontSize ?? theme?.modes.light.components.button.fontSize, 10, 40)}${numberField("components.dashboard.input.light.height", "ارتفاع الحقول", overrides.components?.dashboard?.input?.light?.height ?? theme?.modes.light.components.input.height, 28, 80)}</div>
      <div class="theme-custom-toggles">${toggle("surfaces.dashboard.light.layout.showSidebar", "إظهار القائمة الجانبية", true)}${toggle("surfaces.dashboard.light.layout.showLogo", "إظهار الشعار", true)}${toggle("surfaces.dashboard.light.layout.showStoreName", "إظهار اسم المتجر", true)}${toggle("surfaces.dashboard.light.visibility.storeCurrentOrders", "إظهار الطلبات الحالية")}${toggle("surfaces.dashboard.light.visibility.storeCompletedOrders", "إظهار الطلبات المكتملة")}${toggle("surfaces.dashboard.light.visibility.storeQuickLinks", "إظهار الروابط السريعة")}${toggle("surfaces.dashboard.light.visibility.storeSubscription", "إظهار تنبيه الاشتراك")}</div>
      <small>الخط المختار يطبق على صفحات المتجر وشاشة QR وبطاقة العميل، وتبقى ألوان الواجهات قابلة للتخصيص لكل وجهة.</small>
    </details>`;
  const signageControls = `
    <details class="theme-custom-section"><summary>شاشة البانر وQR — إعدادات البانر والرمز</summary>${modeTabs("signage")}
      <div class="theme-custom-grid">${numberField("components.signage.banner.light.height", "ارتفاع مساحة البانر", overrides.components?.signage?.banner?.light?.height ?? theme?.modes.light.components.banner.height, 120, 1200)}${numberField("components.signage.banner.light.radius", "استدارة البانر", overrides.components?.signage?.banner?.light?.radius ?? theme?.modes.light.components.banner.radius, 0, 32)}${numberField("components.signage.qr.light.size", "حجم رمز QR", overrides.components?.signage?.qr?.light?.size ?? theme?.modes.light.components.qr.size, 80, 600)}${numberField("components.signage.qr.light.padding", "حشو رمز QR", overrides.components?.signage?.qr?.light?.padding ?? theme?.modes.light.components.qr.padding, 0, 56)}${numberField("components.signage.qr.light.radius", "استدارة الرمز", overrides.components?.signage?.qr?.light?.radius ?? theme?.modes.light.components.qr.radius, 0, 32)}${colorField("components.signage.qr.light.background", "خلفية رمز QR النهاري", overrides.components?.signage?.qr?.light?.background ?? theme?.modes.light.components.qr.background)}${colorField("components.signage.qr.dark.background", "خلفية رمز QR الليلي", overrides.components?.signage?.qr?.dark?.background ?? theme?.modes.dark.components.qr.background)}</div>
      <div class="theme-custom-toggles">${toggle("surfaces.signage.light.visibility.banner", "إظهار البانر")}${toggle("surfaces.signage.light.visibility.bannerTitle", "إظهار عنوان البانر")}${toggle("surfaces.signage.light.visibility.bannerCopy", "إظهار وصف البانر")}${toggle("surfaces.signage.light.visibility.screenBannerImage", "إظهار صورة البانر")}${toggle("surfaces.signage.light.visibility.screenBrand", "إظهار هوية المتجر")}${toggle("surfaces.signage.light.visibility.screenFooter", "إظهار التذييل")}</div>
    </details>`;
  const screenElements = {
    label: "عنوان شاشة الطلب",
    number: "رقم الطلب",
    customer: "اسم العميل",
    status: "حالة الطلب",
    qr: "رمز QR",
  };
  const screenOrderColorFields = (mode) => {
    const defaults = theme?.modes?.[mode]?.components?.screenOrder || {};
    const current = overrides.components?.signage?.screenOrder?.[mode] || {};
    return `<fieldset><legend>${mode === "light" ? "الوضع النهاري" : "الوضع الليلي"}</legend><div class="theme-custom-grid">${colorField(`components.signage.screenOrder.${mode}.backgroundColor`, "خلفية لوحة الطلب", current.backgroundColor ?? defaults.backgroundColor)}${colorField(`components.signage.screenOrder.${mode}.textColor`, "لون نص لوحة الطلب", current.textColor ?? defaults.textColor)}${Object.entries(screenElements).map(([id, label]) => { const element = current.elements?.[id] || defaults.elements?.[id] || {}; return `${colorField(`components.signage.screenOrder.${mode}.elements.${id}.textColor`, `لون ${label}`, element.textColor)}${colorField(`components.signage.screenOrder.${mode}.elements.${id}.backgroundColor`, `خلفية ${label}`, element.backgroundColor === "transparent" ? defaults.backgroundColor : element.backgroundColor || defaults.backgroundColor)}`; }).join("")}</div></fieldset>`;
  };
  const screenOrderElementFields = Object.entries(screenElements).map(([id, label], index) => {
    const path = `components.signage.screenOrder.light.elements.${id}`;
    const current = overrides.components?.signage?.screenOrder?.light?.elements?.[id] || theme?.modes?.light?.components?.screenOrder?.elements?.[id] || {};
    return `<details class="theme-custom-element"><summary>${label}</summary>${toggle(`${path}.visible`, `إظهار ${label}`, true)}<div class="theme-custom-grid">${numberField(`${path}.order`, "الترتيب", current.order ?? index + 1, 1, 5)}${numberField(`${path}.fontSize`, "حجم الخط (0 افتراضي)", current.fontSize ?? 0, 0, 96)}${numberField(`${path}.widthPercent`, "العرض (0 افتراضي)", current.widthPercent ?? 0, 0, 100)}${numberField(`${path}.padding`, "الحشو", current.padding ?? 0, 0, 56)}${numberField(`${path}.radius`, "استدارة العنصر", current.radius ?? 0, 0, 32)}${numberField(`${path}.marginTop`, "المسافة من الأعلى", current.marginTop ?? 0, 0, 64)}</div></details>`;
  }).join("");
  const screenOrderControls = `
    <details class="theme-custom-section"><summary>شاشة الطلبات — ألوان ومقاسات وإظهار وترتيب العناصر</summary><div class="theme-custom-mode">${screenOrderColorFields("light")}${screenOrderColorFields("dark")}</div>
      <div class="theme-custom-grid">${numberField("components.signage.screenOrder.light.radius", "استدارة لوحة الطلبات", overrides.components?.signage?.screenOrder?.light?.radius ?? theme?.modes.light.components.screenOrder.radius, 0, 48)}${numberField("components.signage.screenOrder.light.padding", "حشو لوحة الطلبات", overrides.components?.signage?.screenOrder?.light?.padding ?? theme?.modes.light.components.screenOrder.padding, 0, 56)}</div>
      <div class="theme-custom-elements">${screenOrderElementFields}</div><small>غيّر الألوان لكل وضع، ورتّب العناصر أو أخفِها. رقم الطلب وحالة الطلب ورمز QR تتغير في شاشة المتجر الفعلية.</small>
    </details>`;
  const cardNames = { brand: "هوية المتجر", orderNumber: "رقم الطلب", customerName: "اسم العميل", logo: "الشعار", divider: "الفاصل", item: "تفاصيل الطلب", prepTime: "مدة التحضير", status: "حالة الطلب", progress: "خطوات الطلب", notifications: "مجموعة الإشعارات", notificationButton: "زر الإشعار", notificationHint: "نص مساعدة الإشعار", sound: "مجموعة الصوت", soundButton: "زر الصوت", soundHint: "نص مساعدة الصوت", completion: "مجموعة الشكر والتقييم", completionMark: "علامة الإكمال", completionTitle: "رسالة الشكر", reviewPrompt: "نص التقييم", reviewButton: "زر تقييم Google" };
  const elements = Object.entries(cardNames).map(([id, label], index) => {
    const path = `components.customerCard.card.light.elements.${id}`;
    const current = overrides.components?.customerCard?.card?.light?.elements?.[id] || theme?.modes.light.components.card.elements[id] || {};
    return `<details class="theme-custom-element"><summary>${label}</summary>${toggle(`${path}.visible`, `إظهار ${label}`, true)}<div class="theme-custom-grid">${numberField(`${path}.order`, "الترتيب", current.order ?? index + 1, 1, 14)}${numberField(`${path}.fontSize`, "حجم الخط (0 افتراضي)", current.fontSize ?? 0, 0, 48)}${numberField(`${path}.widthPercent`, "العرض (0 افتراضي)", current.widthPercent ?? 0, 0, 100)}${numberField(`${path}.padding`, "الحشو", current.padding ?? 0, 0, 56)}${numberField(`${path}.radius`, "استدارة العنصر", current.radius ?? 0, 0, 32)}${numberField(`${path}.marginTop`, "المسافة من الأعلى", current.marginTop ?? 0, 0, 64)}</div></details>`;
  }).join("");
  const cardControls = `
    <details class="theme-custom-section"><summary>بطاقة العميل — ألوان ومقاسات وإظهار وترتيب العناصر</summary>${modeTabs("customerCard")}
      <div class="theme-custom-grid">${numberField("components.customerCard.card.light.customerCardRadius", "استدارة البطاقة", overrides.components?.customerCard?.card?.light?.customerCardRadius ?? theme?.modes.light.components.card.customerCardRadius, 0, 48)}${numberField("components.customerCard.card.light.customerCardPadding", "حشو البطاقة", overrides.components?.customerCard?.card?.light?.customerCardPadding ?? theme?.modes.light.components.card.customerCardPadding, 0, 56)}${numberField("components.customerCard.card.light.radius", "استدارة العناصر", overrides.components?.customerCard?.card?.light?.radius ?? theme?.modes.light.components.card.radius, 0, 32)}</div>
      <div class="theme-custom-elements">${elements}</div><small>حجم العنصر 0 يعني استخدام الحجم الافتراضي. تغييرات الإظهار والترتيب تنعكس على بطاقة العميل الفعلية بعد مسح QR.</small>
    </details>`;
  return `<section class="theme-customizer"><h3>تخصيص واجهات هذا المتجر</h3><p>كل إعداد محفوظ لهذا المتجر وحده، ولا يؤثر في بقية المتاجر. القيم اللونية مستقلة للوضعين النهاري والليلي.</p>${storeControls}${signageControls}${screenOrderControls}${cardControls}</section>`;
}
/** يقرأ حقول محرر الواجهات ويبني بنية التخصيص التي يتحقق منها الخادم. */
function collectShopThemeOverrides(form, previous = {}, replicateStoreSurfaces = true) {
  const result = JSON.parse(JSON.stringify(previous || {})),
    storeSurfaces = ["dashboard", "orders", "menu", "design", "chats", "settings"];
  const assign = (path, value) => {
    const parts = path.split("."), surfaceIndex = parts.indexOf("dashboard");
    const isTypography = parts.includes("typography");
    const destinations =
      surfaceIndex >= 0 && replicateStoreSurfaces
        ? isTypography
          ? [...storeSurfaces, "signage", "customerCard"]
          : storeSurfaces
        : surfaceIndex >= 0 && isTypography
          ? ["dashboard", "login"]
          : [null];
    for (const surface of destinations) {
      const current = [...parts];
      if (surface) current[surfaceIndex] = surface;
      const lightIndex = current.indexOf("light");
      const write = (targetPath, targetValue) => {
        let node = result;
        const keys = targetPath.split(".");
        for (const key of keys.slice(0, -1)) node = node[key] ||= {};
        node[keys.at(-1)] = targetValue;
      };
      write(current.join("."), value);
      const isColor =
        current.includes("colors") ||
        ["textColor", "backgroundColor"].includes(current.at(-1)) ||
        (current.includes("qr") && current.at(-1) === "background");
      if (lightIndex >= 0 && !isColor) {
        const dark = [...current];
        dark[lightIndex] = "dark";
        write(dark.join("."), value);
      }
    }
  };
  form.querySelectorAll("[data-theme-path]").forEach((input) => {
    const numeric = ["number", "range"].includes(input.type) && !input.dataset.themePath.endsWith(".order");
    const value = input.type === "checkbox" ? input.checked : numeric ? Number(input.value) : input.value;
    const initial = input.type === "checkbox" ? input.dataset.themeInitial === "true" : numeric ? Number(input.dataset.themeInitial) : input.dataset.themeInitial;
    if (value === initial) return;
    assign(input.dataset.themePath, value);
  });
  return result;
}
/** محرر ألوان ومقاسات وإظهار أقسام لوحة السوبر أدمن. */
function adminCustomizationFields(settings = {}) {
  const theme = window.ThemeSystem.FIXED_THEMES.find((entry) => entry.id === settings.adminTheme)?.config || window.ThemeSystem.DEFAULT_THEME,
    overrides = settings.adminThemeOverrides || {},
    palette = [
      ["background", "خلفية الصفحة"], ["backgroundSubtle", "الخلفية الثانوية"],
      ["text", "النص"], ["textSecondary", "النص الثانوي"], ["muted", "النص الخافت"],
      ["accent", "اللون الأساسي"], ["accentText", "نص اللون الأساسي"], ["card", "البطاقات"],
      ["panel", "اللوحة"], ["panelText", "نص اللوحة"], ["sidebar", "خلفية القائمة"],
      ["sidebarText", "نص القائمة"], ["sidebarActive", "القسم النشط"],
      ["sidebarActiveText", "نص القسم النشط"], ["border", "الحدود"],
      ["success", "النجاح"], ["warning", "التحذير"], ["error", "الخطأ"], ["info", "المعلومات"],
    ];
  const paletteFields = (surface, mode) => palette.map(([key, label]) => {
    const value = overrides.surfaces?.[surface]?.[mode]?.colors?.[key] ?? theme.modes[mode].colors[key];
    return `<label class="theme-custom-control"><span>${label}</span><input type="color" data-theme-path="surfaces.${surface}.${mode}.colors.${key}" data-theme-initial="${esc(value)}" value="${esc(value)}" aria-label="${label}"></label>`;
  }).join("");
  const number = (key, label, min, max, fallback) => {
    const value = (key === "layout" ? overrides.surfaces?.dashboard?.light?.layout?.[label] : overrides.components?.dashboard?.[key]?.light?.[label]) ?? fallback;
    const fieldName = key === "layout" ? "عرض القائمة الجانبية" : label === "height" ? "ارتفاع الأزرار" : label === "fontSize" ? "حجم نص الأزرار" : label === "radius" ? (key === "button" ? "استدارة الأزرار" : "استدارة البطاقات") : "حشو البطاقات";
    return `<label class="theme-custom-control"><span>${fieldName}</span><input class="input" type="number" data-theme-path="${key === "layout" ? `surfaces.dashboard.light.layout.${label}` : `components.dashboard.${key}.light.${label}`}" data-theme-initial="${esc(value)}" value="${esc(value)}" min="${min}" max="${max}" step="1"></label>`;
  };
  const toggle = (path, label, defaultValue = true) => {
    const parts = path.split("."), key = parts.pop(), value = parts.reduce((node, part) => node?.[part], overrides)?.[key] ?? defaultValue;
    return `<label class="check-option"><input type="checkbox" data-theme-path="${path}" data-theme-initial="${value ? "true" : "false"}" ${value ? "checked" : ""}> ${label}</label>`;
  };
  const loginNumber = (component, key, label, min, max, fallback) => {
    const value = overrides.components?.login?.[component]?.light?.[key] ?? fallback;
    return `<label class="theme-custom-control"><span>${label}</span><input class="input" type="number" data-theme-path="components.login.${component}.light.${key}" data-theme-initial="${esc(value)}" value="${esc(value)}" min="${min}" max="${max}" step="1"></label>`;
  };
  const fontSelect = (field, label) => {
    const value = overrides.surfaces?.dashboard?.light?.typography?.[field] ?? theme.modes.light.typography[field];
    return `<label class="theme-custom-control"><span>${label}</span><select class="input" data-theme-path="surfaces.dashboard.light.typography.${field}" data-theme-initial="${esc(value)}">${THMANYAH_FONTS.map(([id, name]) => `<option value="${id}" ${value === id ? "selected" : ""}>${name}</option>`).join("")}</select></label>`;
  };
  const glassRange = (field, label, min, max) => {
    const value = overrides.components?.dashboard?.modal?.light?.[field] ?? theme.modes.light.components.modal[field];
    return `<label class="theme-custom-control"><span>${label} <output>${value}%</output></span><input type="range" min="${min}" max="${max}" value="${value}" data-theme-path="components.dashboard.modal.light.${field}" data-theme-initial="${value}"></label>`;
  };
  const blurRange = (field, label) => {
    const value = overrides.components?.dashboard?.modal?.light?.[field] ?? theme.modes.light.components.modal[field];
    return `<label class="theme-custom-control"><span>${label} <output>${value}px</output></span><input type="range" min="0" max="36" value="${value}" data-theme-path="components.dashboard.modal.light.${field}" data-theme-initial="${value}"></label>`;
  };
  return `<section class="panel card form-stack theme-customizer"><h2 class="section-title">تخصيص لوحة الأدمن وصفحة الدخول</h2><p class="section-sub">كل وجهة لها ألوان مستقلة للوضعين النهاري والليلي. تخصيص الدخول يظهر قبل تسجيل الدخول.</p><details class="theme-custom-section" open><summary>لوحة الأدمن — الألوان</summary><div class="theme-custom-mode"><fieldset><legend>الوضع النهاري</legend><div class="theme-custom-grid">${paletteFields("dashboard", "light")}</div></fieldset><fieldset><legend>الوضع الليلي</legend><div class="theme-custom-grid">${paletteFields("dashboard", "dark")}</div></fieldset></div></details><details class="theme-custom-section" open><summary>لوحة الأدمن — المقاسات والعناصر</summary><div class="theme-custom-grid">${number("layout", "sidebarWidth", 180, 360, theme.modes.light.layout.sidebarWidth)}${number("card", "radius", 0, 32, theme.modes.light.components.card.radius)}${number("card", "padding", 0, 56, theme.modes.light.components.card.padding)}${number("button", "height", 28, 80, theme.modes.light.components.button.height)}${number("button", "radius", 0, 32, theme.modes.light.components.button.radius)}${number("button", "fontSize", 10, 40, theme.modes.light.components.button.fontSize)}</div><div class="theme-custom-grid">${fontSelect("bodyFont", "خط نصوص المنصة")}${fontSelect("headingFont", "خط عناوين المنصة")}${fontSelect("numberFont", "خط أرقام المنصة")}</div><details class="theme-custom-section"><summary>النوافذ الزجاجية — درجة الشفافية والوضوح</summary><div class="theme-custom-grid">${glassRange("surfaceOpacity", "عتامة خلفية النافذة (الأعلى أقل شفافية)", 20, 100)}${glassRange("backdropOpacity", "تعتيم ما خلف النافذة", 0, 95)}${blurRange("surfaceBlur", "تمويه زجاج النافذة")}${blurRange("backdropBlur", "تمويه الخلفية خلف النافذة")}</div><small>تُطبّق إعدادات الزجاج على نوافذ لوحة الأدمن والمتاجر. ارفع عتامة النافذة لزيادة وضوحها، وعدّل عتامة وتمويه الخلفية بشكل مستقل.</small></details><div class="theme-custom-toggles">${toggle("surfaces.dashboard.light.layout.showSidebar", "إظهار القائمة الجانبية")}${toggle("surfaces.dashboard.light.layout.showLogo", "إظهار الشعار")}${toggle("surfaces.dashboard.light.layout.showStoreName", "إظهار اسم المنصة")}${toggle("surfaces.dashboard.light.visibility.adminStats", "إظهار الإحصاءات")}${toggle("surfaces.dashboard.light.visibility.adminStoreList", "إظهار قائمة المتاجر")}${toggle("surfaces.dashboard.light.visibility.adminHeaderDescription", "إظهار وصف الصفحة")}</div></details><details class="theme-custom-section" open><summary>صفحة تسجيل الدخول — الألوان النهارية والليلية</summary><div class="theme-custom-mode"><fieldset><legend>الوضع النهاري</legend><div class="theme-custom-grid">${paletteFields("login", "light")}</div></fieldset><fieldset><legend>الوضع الليلي</legend><div class="theme-custom-grid">${paletteFields("login", "dark")}</div></fieldset></div><div class="theme-custom-grid">${loginNumber("card", "radius", "استدارة بطاقة الدخول", 0, 32, theme.modes.light.components.card.radius)}${loginNumber("card", "padding", "حشو بطاقة الدخول", 0, 56, theme.modes.light.components.card.padding)}${loginNumber("button", "height", "ارتفاع زر الدخول", 28, 80, theme.modes.light.components.button.height)}${loginNumber("button", "radius", "استدارة زر الدخول", 0, 32, theme.modes.light.components.button.radius)}${loginNumber("button", "fontSize", "حجم نص زر الدخول", 10, 40, theme.modes.light.components.button.fontSize)}${loginNumber("input", "height", "ارتفاع حقول الدخول", 28, 80, theme.modes.light.components.input.height)}</div><div class="theme-custom-toggles">${toggle("surfaces.login.light.layout.showLogo", "إظهار شعار صفحة الدخول")}${toggle("surfaces.login.light.layout.showStoreName", "إظهار اسم الموقع في صفحة الدخول")}</div></details><div class="row-actions"><button class="button primary" id="saveAdminCustomization" type="button">حفظ تخصيص الأدمن والدخول</button><button class="button soft" id="resetAdminCustomization" type="button">إرجاع التخصيص للافتراضي</button></div></section>`;
}
/** يفتح اختيار متجر مستهدف وينقل إليه إعدادات المظهر فقط. */
async function openThemeTransferDialog(sourceShop, themeSettings) {
  const { shops } = await api("/api/admin/shops");
  const destinations = shops.filter((shop) => shop.id !== sourceShop.id);
  if (!destinations.length) {
    toast("لا يوجد متجر آخر لتطبيق الثيم عليه");
    return;
  }

  const dialog = document.createElement("div");
  dialog.className = "modal-backdrop theme-transfer-backdrop";
  dialog.innerHTML = `<form class="modal form-stack" id="themeTransferForm"><div class="modal-head"><div><h2>تطبيق الثيم على متجر آخر</h2><p>اختر متجرًا لنسخ الثيم وتخصيص البطاقة إليه.</p></div><button class="close" type="button" data-transfer-close aria-label="إغلاق">${window.StepIcons.svg("close", 18)}</button></div><label class="field"><span>المتجر المستهدف</span><select class="input" name="targetShopId" required><option value="">اختر متجرًا</option>${destinations.map((shop) => `<option value="${esc(shop.id)}">${esc(shop.name)} · ${esc(shop.username)}</option>`).join("")}</select></label><div class="inline-alert">سيتم تحديث مظهر المتجر المختار فقط. لن تتغير بياناته أو شعاره أو أصنافه أو رابط تقييمه. حفظ تعديلات المتجر الحالي يبقى من زر «حفظ التعديلات».</div><div class="modal-actions"><button class="button primary" type="submit">تطبيق على المتجر المختار</button><button class="button soft" type="button" data-transfer-close>إلغاء</button></div></form>`;
  document.body.append(dialog);

  const close = () => dialog.remove();
  dialog.querySelectorAll("[data-transfer-close]").forEach((button) => (button.onclick = close));
  dialog.onclick = (event) => {
    if (event.target === dialog) close();
  };
  dialog.querySelector("form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const target = destinations.find((shop) => shop.id === form.elements.targetShopId.value);
    if (!target) return;
    if (!confirm(`هل تريد تطبيق ثيم «${themeLabel(themeSettings.theme)}» على متجر «${target.name}»؟`))
      return;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await api(`/api/admin/shops/${encodeURIComponent(sourceShop.id)}/apply-theme`, {
        method: "POST",
        body: json({ ...themeSettings, targetShopId: target.id }),
      });
      close();
      toast(`تم تطبيق الثيم على متجر ${target.name}`);
    } catch (error) {
      button.disabled = false;
      toast(error.message);
    }
  };
}

/** نموذج إنشاء متجر أو تحرير إعداداته عبر واجهات الأدمن المحمية. */
async function shopModal(shop = null) {
  let savedThemeOptions = [];
  try {
    ({ themes: savedThemeOptions } = await api("/api/admin/themes"));
  } catch {
    savedThemeOptions = [];
  }
  const editing = !!shop,
    orderMode = shop?.orderMode || "catalog",
    currentSavedTheme = savedThemeOptions.find((theme) => theme.id === shop?.savedThemeId),
    selectedThemeId = currentSavedTheme?.id || "stap-default",
    baseThemeChoice = (window.themeCatalog || []).find((theme) => theme.id === "stap-default"),
    themeChoices = [baseThemeChoice, ...savedThemeOptions]
      .filter(Boolean)
      .map(
        (theme) =>
          `<label class="fixed-theme-choice ${theme.id === selectedThemeId ? "selected" : ""}" data-theme-choice-id="${esc(theme.id)}"><input type="radio" name="theme" value="${esc(theme.id)}" ${theme.id === selectedThemeId ? "checked" : ""} required><span class="fixed-theme-swatches">${(theme.previewColors || (() => { const colors = window.ThemeSystem.FIXED_THEMES.find((entry) => entry.id === (theme.baseTheme || theme.id))?.config?.modes.light.colors || {}; return [colors.background, colors.accent, colors.panel, colors.text]; })()).map((color) => `<i style="--theme-swatch:${esc(color)}" aria-hidden="true"></i>`).join("")}</span><strong>${esc(theme.name)}</strong></label>`,
      )
      .join(""),
    sections = shop?.visibleSections || ["home", "cashier", "menu", "design"],
    defaultExpiry = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    subscriptionEndDate = shop?.subscriptionEndDate || (!editing ? defaultExpiry : "");
  const host = document.createElement("div");
  host.className = "modal-backdrop";
  host.innerHTML = `<form class="modal form-stack shop-admin-modal" id="shopForm" method="post" action="/"><div class="modal-head"><div><h2>${editing ? "إدارة كاملة للمتجر" : "إنشاء مساحة متجر"}</h2><p>${editing ? "إعداد الحساب والمظهر والصلاحيات والصور." : "بيانات الدخول ورابط المتجر تنشأ فور الحفظ."}</p></div><button class="close" type="button" data-close aria-label="إغلاق">${window.StepIcons.svg("close", 18)}</button></div><div class="field"><label>اسم المتجر</label><input class="input" name="name" value="${esc(shop?.name || "")}" placeholder="مثال: مقهى ندى" required minlength="2"></div><div class="form-grid"><div class="field"><label>اسم المستخدم</label><input class="input" name="username" value="${esc(shop?.username || "")}" placeholder="nada.cafe" required pattern="[A-Za-z0-9_.-]{3,40}"></div><div class="field"><label>${editing ? "كلمة مرور جديدة (اتركها فارغة للإبقاء عليها)" : "كلمة المرور"}</label><input class="input" name="password" type="password" minlength="8" maxlength="128" placeholder="8 خانات على الأقل" ${editing ? "" : "required"}></div></div><div class="field"><label for="subscriptionEndDate">انتهاء الاشتراك (بتوقيت الرياض)</label><input class="input" id="subscriptionEndDate" name="subscriptionEndDate" type="date" value="${esc(subscriptionEndDate)}" required><small>يظل المتجر فعالًا حتى نهاية اليوم المحدد. يظهر تنبيه لصاحب المتجر خلال آخر 5 أيام.</small></div><div class="field"><label>طريقة استقبال الطلبات</label><input type="hidden" name="orderMode" value="${orderMode}"><div class="mode-options"><button type="button" class="mode-card ${orderMode === "catalog" ? "selected" : ""}" data-order-mode="catalog"><strong>قائمة أصناف</strong><small>اختيار أصناف قابلة للبحث</small></button><button type="button" class="mode-card ${orderMode === "custom" ? "selected" : ""}" data-order-mode="custom"><strong>طلب يدوي</strong><small>إدخال تفاصيل الطلب كتابةً</small></button></div></div><div class="field"><label>عبارة شاشة البانر</label><input class="input" name="bannerText" maxlength="90" value="${esc(shop?.bannerText || "أهلاً بك — اطلب واستمتع")}"></div><div class="field"><label>صورة بانر المتجر</label><input class="input" type="file" name="bannerFile" accept="image/jpeg,image/png,image/webp"><small>اختر صورتك؛ سيتم ضغطها تلقائيًا لتناسب الجوال والشاشة.</small><img class="shop-image-preview" data-preview="banner" src="${esc(shop?.bannerImage || "")}" alt="معاينة البنر" ${shop?.bannerImage ? "" : "hidden"}><label class="check-option"><input type="checkbox" name="clearBanner"> إزالة صورة البنر</label></div><div class="field"><label>أيقونة المتجر</label><input class="input" type="file" name="iconFile" accept="image/jpeg,image/png,image/webp"><small>تظهر في بطاقة المتجر وشاشة الطلب.</small><img class="shop-icon-preview" data-preview="icon" src="${esc(shop?.iconImage || "")}" alt="معاينة الأيقونة" ${shop?.iconImage ? "" : "hidden"}><label class="check-option"><input type="checkbox" name="clearIcon"> إزالة الأيقونة</label></div><div class="field"><label>أقسام المتجر الظاهرة لصاحب المتجر</label><div class="section-visibility">${[
    ["home", "الطلبات الحالية"],
    ["cashier", "إظهار إدخال الكاشير لصاحب المتجر"],
    ["menu", "قائمة الأصناف"],
    ["design", "تصميم المتجر"],
  ]
    .map(
      ([key, label]) =>
        `<label class="check-option"><input type="checkbox" name="visibleSections" value="${key}" ${sections.includes(key) ? "checked" : ""}> ${label}</label>`,
    )
    .join(
      "",
    )}</div><small>يمكن إخفاء أو إظهار كل قسم لكل متجر بشكل مستقل.</small></div><fieldset class="field fixed-theme-field"><legend>ثيم المتجر</legend><div class="fixed-theme-choices">${themeChoices}</div><small>ستيب كلاسيك هو الثيم الأساسي. أي ثيم تحفظه سيظهر هنا باسمه، ويطبّق على لوحة المتجر وشاشة QR وبطاقة العميل.</small></fieldset><div class="field"><label>رابط تقييم Google Maps <span class="subtle">— الأدمن فقط</span></label><input class="input" name="reviewUrl" type="url" value="${esc(shop?.reviewUrl || "")}" placeholder="https://maps.app.goo.gl/…"><small>يظهر للعميل بعد تسليم الطلب.</small></div><div class="modal-actions"><button class="button primary" type="submit" id="shopSaveButton">${editing ? "حفظ التعديلات" : "إنشاء المتجر"}</button><button class="button soft" type="button" data-close>إلغاء</button></div></form>`;
  document.body.append(host);
  host.querySelector(".fixed-theme-field")?.insertAdjacentHTML("afterend", shopCustomizationFields(shop || {}));
  const savedThemeLibrary = await bindSavedThemeLibrary(host, shop, {
    onSaved: (theme) => {
      savedThemeOptions.push(theme);
      const colors = window.ThemeSystem.FIXED_THEMES.find((entry) => entry.id === theme.baseTheme)?.config?.modes.light.colors || {};
      const swatches = [colors.background, colors.accent, colors.panel, colors.text]
        .map((color) => `<i style="--theme-swatch:${esc(color)}" aria-hidden="true"></i>`)
        .join("");
      host.querySelector(".fixed-theme-choices")?.insertAdjacentHTML(
        "beforeend",
        `<label class="fixed-theme-choice" data-theme-choice-id="${esc(theme.id)}"><input type="radio" name="theme" value="${esc(theme.id)}" required><span class="fixed-theme-swatches">${swatches}</span><strong>${esc(theme.name)}</strong></label>`,
      );
    },
    onApply: (theme, isSavedTheme) => {
      const selectedId = isSavedTheme ? theme.id : theme.baseTheme;
      host.querySelectorAll('[name="theme"]').forEach((input) => {
        input.checked = input.value === selectedId;
        input.closest(".fixed-theme-choice")?.classList.toggle("selected", input.checked);
      });
      host.dataset.selectedSavedThemeId = isSavedTheme ? theme.id : "";
    },
    onDeleted: (theme) => {
      savedThemeOptions = savedThemeOptions.filter((item) => item.id !== theme.id);
      host.querySelector(`[data-theme-choice-id="${CSS.escape(theme.id)}"]`)?.remove();
      const fallback = host.querySelector('input[name="theme"][value="stap-default"]');
      if (fallback) fallback.checked = true;
      host.querySelectorAll('input[name="theme"]').forEach((input) =>
        input.closest(".fixed-theme-choice")?.classList.toggle("selected", input.checked),
      );
      savedThemeLibrary?.resetTheme();
    },
  });
  if (editing) {
    host.querySelector(".theme-customizer")?.insertAdjacentHTML(
      "afterend",
      '<div class="field theme-transfer-action"><strong>تطبيق هذا الثيم على متجر آخر</strong><small>انسخ إعدادات المظهر الحالية لمتجر آخر دون تغيير زر حفظ هذا المتجر.</small><button class="button soft" type="button" id="applyThemeToAnotherShop">اختيار متجر للتطبيق</button></div>',
    );
    host.querySelector("#applyThemeToAnotherShop")?.addEventListener("click", async () => {
      const form = host.querySelector("#shopForm");
      const themeSettings = {
        theme: savedThemeOptions.find((saved) => saved.id === form.elements.namedItem("theme").value)?.baseTheme || form.elements.namedItem("theme").value,
        savedThemeId: savedThemeOptions.some((saved) => saved.id === form.elements.namedItem("theme").value)
          ? form.elements.namedItem("theme").value
          : "",
        themeOverrides: collectShopThemeOverrides(
          host.querySelector(".theme-customizer"),
          shop.themeOverrides || {},
        ),
        customerCardStyle: form.elements.namedItem("customerCardStyle").value,
      };
      try {
        await openThemeTransferDialog(shop, themeSettings);
      } catch (error) {
        toast(error.message);
      }
    });
  }
  host.querySelector(".fixed-theme-choices")?.addEventListener("change", (event) => {
    const input = event.target.closest('input[name="theme"]');
    if (!input) return;
    host.querySelectorAll('input[name="theme"]').forEach((other) => {
      other.closest(".fixed-theme-choice")?.classList.toggle("selected", other.checked);
    });
    const saved = savedThemeOptions.find((theme) => theme.id === input.value);
    if (input.checked && saved) {
      host.querySelector("#savedThemeSelect").value = saved.id;
      host.querySelector("#loadSavedTheme").disabled = false;
      host.querySelector("#deleteSavedTheme").disabled = false;
      savedThemeLibrary?.applyTheme(saved);
    } else if (input.checked) {
      savedThemeLibrary?.resetTheme();
    }
  });
  const sectionField = host.querySelector('[name="visibleSections"]').closest(".field"),
    chatField = document.createElement("div");
  chatField.className = "field";
  chatField.innerHTML = `<label>محادثة الأدمن</label><label class="check-option"><input type="checkbox" name="chatEnabled" ${shop?.chatEnabled === false ? "" : "checked"}> إظهار التواصل لصاحب المتجر</label><small>يمكن تفعيل المحادثة أو إيقافها لهذا المتجر بشكل مستقل.</small>`;
  sectionField.after(chatField);
  const designField = document.createElement("section");
  designField.className = "shop-identity-settings";
  designField.innerHTML = shopDesignFields(shop || {});
  sectionField.before(designField);
  bindShopDesignFields(host, shop);
  host.querySelectorAll("[data-order-mode]").forEach(
    (b) =>
      (b.onclick = () => {
        host.querySelector('input[name="orderMode"]').value = b.dataset.orderMode;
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
      preview = host.querySelector(`[data-preview="${key === "bannerImage" ? "banner" : "icon"}"]`);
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
  host.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => host.remove()));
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
      toast(invalid?.validationMessage || "تحقق من الحقول المطلوبة ثم أعد المحاولة.");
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
        visibleSections: [...form.querySelectorAll('[name="visibleSections"]:checked')].map(
          (x) => x.value,
        ),
        customerCardStyle: field("customerCardStyle").value,
        theme: "stap-default",
        savedThemeId: "",
        themeOverrides: collectShopThemeOverrides(
          form,
          savedThemeLibrary?.getBaseOverrides() || shop?.themeOverrides || {},
        ),
      };
      const selectedThemeId = field("theme").value;
      const selectedSavedTheme = savedThemeOptions.find((saved) => saved.id === selectedThemeId);
      body.theme = selectedSavedTheme?.baseTheme || selectedThemeId;
      body.savedThemeId = selectedSavedTheme?.id || "";
      if (field("password").value) body.password = field("password").value;
      for (const [fileName, key, clearName, side] of [
        ["bannerFile", "bannerImage", "clearBanner", 1440],
        ["iconFile", "iconImage", "clearIcon", 512],
        ["logoLightFile", "logoLight", "clearLogoLight", 700],
        ["logoDarkFile", "logoDark", "clearLogoDark", 700],
        ["cardBackgroundFile", "cardBackgroundImage", "clearCardBackground", 1440],
      ]) {
        const input = field(fileName);
        if (input?.files[0]) body[key] = await compressShopImage(input.files[0], side);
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
  const base = admin ? `/api/admin/shops/${encodeURIComponent(shop.id)}/items` : "/api/shop/items";
  const host = document.createElement("div");
  host.className = "modal-backdrop";
  host.innerHTML = `<section class="modal form-stack catalog-modal"><div class="modal-head"><div><h2>أصناف ${esc(shop.name)}</h2><p>أضف المنتجات وحدد مدة تحضير كل صنف.</p></div><button class="close" type="button" data-close aria-label="إغلاق">${window.StepIcons.svg("close", 18)}</button></div><form id="itemForm" class="item-form"><input type="hidden" name="id"><div class="form-grid"><div class="field"><label>اسم الصنف</label><input class="input" name="name" placeholder="مثال: لاتيه بارد" required minlength="2"></div><div class="field"><label>التصنيف</label><input class="input" name="category" placeholder="قهوة" maxlength="35"></div></div><div class="form-grid"><div class="field"><label>مدة التحضير (دقائق)</label><input class="input" name="prepMinutes" type="number" min="1" max="180" value="4" required></div><button class="button primary" type="submit" id="itemSave">${window.StepIcons.svg("plus", 18)} إضافة الصنف</button></div></form><div class="eyebrow">الأصناف المتاحة</div><div class="catalog-list" id="catalogList"><div class="loading-row">جاري تحميل القائمة…</div></div></section>`;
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
  form.querySelector(".form-grid").insertAdjacentElement("afterend", imagePicker);
  field("image").onchange = () => (imagePicker.querySelector("img").src = field("image").value);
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
      host.querySelector("#itemSave").innerHTML = `${window.StepIcons.svg("plus", 18)} إضافة الصنف`;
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
      const catalog = await api(`/api/admin/shops/${encodeURIComponent(adminShop.id)}/items`);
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
  host.innerHTML = `<section class="modal form-stack store-order-modal"><div class="modal-head"><div><h2>إنشاء طلب جديد</h2><p>${custom ? "أدخل اسم العميل وتفاصيل الطلب." : "ابحث عن الأصناف وحدد الكمية قبل إرسال الطلب."}</p></div><button class="close" type="button" data-close aria-label="إغلاق">${window.StepIcons.svg("close", 18)}</button></div><form id="storeOrderForm" class="form-stack"><div class="field"><label for="storeCustomerName">اسم العميل</label><input class="input" id="storeCustomerName" name="customerName" maxlength="60" placeholder="مثال: أحمد" required minlength="2"></div>${custom ? `<div class="field"><label for="storeCustomItem">تفاصيل الطلب</label><textarea class="input" id="storeCustomItem" name="item" rows="3" maxlength="180" placeholder="اكتب تفاصيل الطلب…" required minlength="2"></textarea></div>` : `<label class="search-box"><span>${window.StepIcons.svg("search", 18)}</span><input class="input" id="storeItemSearch" type="search" placeholder="ابحث عن صنف…" autocomplete="off"></label><div class="category-chips" id="storeCategoryChips"></div><div class="store-product-grid" id="storeProductGrid"></div><div class="store-basket" id="storeBasket"><span>لم يتم اختيار أصناف</span></div>`}<div class="modal-actions"><button class="button primary" id="storeSubmit" type="submit" ${custom ? "" : "disabled"}>إنشاء الطلب</button><button class="button soft" type="button" data-close>إلغاء</button></div></form></section>`;
  document.body.append(host);
  host.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => host.remove()));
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
      const q = host.querySelector("#storeItemSearch").value.trim().toLocaleLowerCase("ar");
      const matches = items.filter(
        (i) =>
          (category === "الكل" || i.category === category) &&
          `${i.name} ${i.category}`.toLocaleLowerCase("ar").includes(q),
      );
      host.querySelector("#storeProductGrid").innerHTML = matches.length
        ? matches
            .map(
              (i) =>
                `<article class="store-product"><div><strong>${esc(i.name)}</strong><small>${esc(i.category)} · ${i.prepMinutes} د</small></div><div class="quantity-control"><button type="button" data-minus="${esc(i.id)}" aria-label="تقليل">${window.StepIcons.svg("minus", 16)}</button><span>${cart.get(i.id) || 0}</span><button type="button" data-plus="${esc(i.id)}" aria-label="زيادة">${window.StepIcons.svg("plus", 16)}</button></div></article>`,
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
        .map(([id, n]) => `${esc(items.find((i) => i.id === id)?.name)} × ${n}`);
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
      if (custom) payload.item = host.querySelector('[name="item"]').value.trim();
      else payload.items = [...cart].map(([id, quantity]) => ({ id, quantity }));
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
async function storeCashierView(user, automaticRefresh = false) {
  const result = await api("/api/shop/orders");
  if (
    automaticRefresh &&
    (document.activeElement?.closest("#cashierEntryForm") ||
      document.querySelector(".modal-backdrop, .cashier-entry-backdrop"))
  ) {
    window.storeTimer = setTimeout(() => storeView("cashier", user, true), 6000);
    return;
  }
  const orders = result.orders || [];
  const activeOrders = orders.filter((order) => order.status !== "completed");
  const completedOrders = orders.filter((order) => order.status === "completed");
  const nextStates = { queued: "preparing", preparing: "ready", ready: "completed" };
  const statusLabel = (status) => ({ queued: "تم الاستلام", preparing: "جاري التحضير", ready: "جاهز للاستلام", completed: "تم التسليم" })[status] || "—";
  const row = (order) => {
    const next = nextStates[order.status];
    const nextLabel =
      next === "preparing"
        ? "بدء التحضير"
        : next === "ready"
          ? "جاهز للاستلام"
          : next === "completed"
            ? "تأكيد التسليم"
            : "";
    const statusControl = next
      ? '<button type="button" class="button soft cashier-next-status" data-order-id="' + esc(order.id) + '" data-next="' + next + '" aria-label="' + nextLabel + '">' + nextLabel + '</button>'
      : '<span class="cashier-done">مكتمل</span>';
    return '<article class="cashier-order-row"><strong class="cashier-order-number">#' + esc(order.number) + '</strong><span class="cashier-status-pill ' + esc(order.status) + '">' + statusLabel(order.status) + '</span><time>' + new Date(order.createdAt).toLocaleTimeString(uiLocale(), { hour: "2-digit", minute: "2-digit" }) + '</time>' + statusControl + '</article>';
  };
  const table = (list) => '<div class="cashier-table" role="table" aria-label="طلبات المتجر"><div class="cashier-table-head" role="row"><span role="columnheader">رقم الطلب</span><span role="columnheader">الحالة</span><span role="columnheader">وقت الإنشاء</span><span role="columnheader">تحديث الحالة</span></div><div class="cashier-table-body">' + (list.length ? list.map(row).join("") : '<div class="empty cashier-empty">لا توجد طلبات في هذه القائمة.</div>') + '</div></div>';
  const body = '<div class="cashier-workspace"><section class="panel card cashier-entry-card"><div class="cashier-panel-heading">' + window.StepIcons.svg("plus", 21) + '<h2>طلب جديد</h2></div><form id="cashierEntryForm" class="form-stack"><label class="field"><span>رقم الفاتورة</span><input class="input" name="invoiceNumber" type="text" inputmode="numeric" pattern="[0-9٠-٩]{1,20}" maxlength="20" autocomplete="off" placeholder="مثال: 1542" required></label><small class="cashier-entry-hint">يظهر رقم الفاتورة نفسه للعميل كرقم الطلب.</small><button class="button primary cashier-create-button" type="submit">' + window.StepIcons.svg("plus", 18) + ' إنشاء الطلب</button></form></section><section class="panel card cashier-orders-card"><div class="cashier-panel-heading">' + window.StepIcons.svg("package", 21) + '<h2>الطلبات الحالية</h2><span class="pill">' + activeOrders.length + ' نشط</span></div>' + table(activeOrders) + (completedOrders.length ? '<details class="cashier-completed"><summary>الطلبات المكتملة (' + completedOrders.length + ')</summary>' + table(completedOrders) + '<button class="mini-button del cashier-clear-completed" type="button">تصفير المكتمل</button></details>' : '') + '</section></div>';
  shell(user, "cashier", body);
  document.getElementById("pageTitle").textContent = "إدارة الطلبات";
  const entryForm = document.getElementById("cashierEntryForm");
  entryForm.elements.invoiceNumber.value = window.cashierEntryDraft || "";
  entryForm.elements.invoiceNumber.addEventListener("input", (event) => { window.cashierEntryDraft = event.currentTarget.value; });
  entryForm.onsubmit = async (event) => {
    event.preventDefault();
    const button = entryForm.querySelector('button[type="submit"]');
    const invoiceNumber = entryForm.elements.invoiceNumber.value.trim();
    if (!invoiceNumber) return;
    button.disabled = true;
    try {
      const created = await api("/api/shop/orders", { method: "POST", body: json({ cashierEntry: true, externalReference: invoiceNumber }) });
      window.cashierEntryDraft = "";
      toast("أُنشئ طلب STEP رقم " + created.order.number);
      storeView("cashier", user);
    } catch (error) {
      button.disabled = false;
      toast(error.message);
    }
  };
  app.querySelectorAll(".cashier-next-status").forEach((button) => {
    button.onclick = async () => {
      button.disabled = true;
      try {
        await api("/api/shop/orders/" + encodeURIComponent(button.dataset.orderId), { method: "PATCH", body: json({ status: button.dataset.next }) });
        toast(button.dataset.next === "ready" ? "تم إشعار العميل أن طلبه جاهز" : "تم تحديث حالة الطلب");
        storeView("cashier", user);
      } catch (error) {
        button.disabled = false;
        toast(error.message);
      }
    };
  });
  document.querySelector(".cashier-clear-completed")?.addEventListener("click", async (event) => {
    if (!completedOrders.length || !confirm("سيتم حذف " + completedOrders.length + " طلبًا مكتملًا. هل تريد المتابعة؟")) return;
    event.currentTarget.disabled = true;
    try {
      const cleared = await api("/api/shop/orders/completed", { method: "DELETE" });
      toast("تم تصفير " + cleared.cleared + " طلب مكتمل");
      storeView("cashier", user);
    } catch (error) {
      event.currentTarget.disabled = false;
      toast(error.message);
    }
  });
  window.storeTimer = setTimeout(() => storeView("cashier", user, true), 6000);
}
async function storeView(page = "home", user, automaticRefresh = false) {
  window.currentUser = user;
  document.body.dataset.userRole = "shop";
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
  const enabledSections = storeConfig.visibleSections || ["home", "cashier", "menu", "design"];
  document.body.dataset.disabledSections = ["home", "cashier", "menu", "design"]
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
  document.body.dataset.storePage = page;
  applyStoreTheme(
    shop.theme,
    window.themeCatalog?.find((theme) => theme.id === shop.theme),
    page === "menu" ? "menu" : page === "design" ? "design" : "dashboard",
  );
  if (page === "menu") {
    const body = `${sectionHead("قائمة الأصناف", "أدرج ما يبيعه متجرك وحدد تقدير وقت التحضير.")}<div class="panel card catalog-manage"><div class="catalog-callout"><span class="shop-avatar">${window.StepIcons.svg("list", 20)}</span><div><strong>أصناف متجرك</strong><small>تظهر الأصناف المتاحة للعميل مع البحث والتصنيف والمدة التقديرية.</small></div></div><button class="button primary" id="openCatalog">إدارة القائمة ${window.StepIcons.svg("arrow-left", 18)}</button></div><div class="inline-alert" style="margin-top:13px">يمكن للأدمن أو صاحب المتجر إدارة الأصناف. إخفاء صنف يوقف ظهوره في الطلبات الجديدة، وتبقى الطلبات السابقة كما هي.</div>${subscriptionNotice(storeConfig)}`;
    shell(user, "menu", body);
    document.getElementById("pageTitle").textContent = "قائمة الأصناف";
    document.getElementById("openCatalog").onclick = () => catalogDialog(window.storeInfo, false);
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
          ["cardBackgroundFile", "cardBackgroundImage", "clearCardBackground", 1440],
        ]) {
          const input = form.elements.namedItem(field);
          if (input.files[0]) body[key] = await compressShopImage(input.files[0], side);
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
  if (page === "cashier") return storeCashierView(user, automaticRefresh);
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
    : `<div class="panel empty active-empty"><strong>لا توجد طلبات قيد التنفيذ</strong><span>طلبات متجرك الجديدة ستظهر هنا.</span><button class="button primary" id="emptyCreateOrder">${window.StepIcons.svg("plus", 18)} إنشاء طلب جديد</button></div>`;
  const completedList = `<section class="completed-orders"><div class="completed-head"><strong>الطلبات المكتملة <span>${completedOrders.length}</span></strong><button class="mini-button del" id="clearCompleted" ${completedOrders.length ? "" : "disabled"}>تصفير المكتمل</button></div>${completedOrders.length ? `<details><summary>عرض الطلبات المكتملة</summary><div class="order-list">${completedOrders.map(renderOrder).join("")}</div></details>` : `<p class="completed-empty">لا توجد طلبات مكتملة حاليًا.</p>`}</section>`;
  const body = `${stats([
    ["طلبات اليوم", today, "منذ بداية اليوم"],
    ["طلبات جديدة", waiting, "بانتظار بدء التحضير"],
    ["قيد التحضير", prep, "اضغط عند الجاهزية"],
    ["جاهزة للاستلام", ready, "بانتظار التسليم"],
  ])}<div class="current-orders-head">${sectionHead("الطلبات الحالية", "غيّر الحالة من بطاقة الطلب. حالة الطلب يديرها المتجر.", `<button class="button primary" id="createOrderBtn">${window.StepIcons.svg("plus", 18)} طلب جديد</button>`)}</div><div class="order-list" id="ordersList">${activeList}</div>${completedList}<div class="grid content-grid quick-links-area"><aside><div class="panel card quick-links-panel"><div class="eyebrow">روابط سريعة</div><div class="form-stack quick-links-list"><a class="button soft quick-link-screen" target="_blank" href="/screen/${encodeURIComponent(window.storeInfo?.slug || "")}">شاشة البانر وQR ↗</a><button class="button soft quick-link-design" data-page="design">تخصيص الهوية</button><button class="button soft quick-link-menu" data-page="menu">إدارة الأصناف</button></div></div></aside></div>${subscriptionNotice(window.storeInfo)}`;
  shell(user, "home", body);
  document.getElementById("pageTitle").textContent = "إدارة الطلبات";
  document.getElementById("createOrderBtn")?.addEventListener("click", () => storeOrderModal(user));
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
      storeView(page, user);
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
          storeView(page, user);
        } catch (e) {
          button.disabled = false;
          toast(e.message);
        }
      }),
  );
  app
    .querySelectorAll('[data-page="design"]')
    .forEach((b) => (b.onclick = () => storeView("design", user)));
  window.storeTimer = setTimeout(() => storeView(page, user), 6000);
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
  window.adminThemeId = publicSettings.settings?.adminTheme || "stap-default";
  window.platformTheme =
    window.ThemeSystem.FIXED_THEMES.find((theme) => theme.id === window.adminThemeId)?.config ||
    window.ThemeSystem.DEFAULT_THEME;
  window.adminThemeOverrides = publicSettings.settings?.loginThemeOverrides || {};
  window.globalModalOverrides = publicSettings.settings?.modalThemeOverrides || {};
  textOverrides = publicSettings.settings?.textOverrides || {};
  syncSiteIdentity();
  document
    .querySelectorAll('#customStyleLink,link[href*="/api/public/custom-style.css"]')
    .forEach((link) => link.remove());
  applyTextOverrides();
  if (!window.__stepCopyObserver) {
    window.__stepCopyObserver = new MutationObserver(() => applyTextOverrides());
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
    if (p[0] === "screen" && p[1]) return await window.StepCustomer.screenPage(p[1]);
    if (p[0] === "order" && p[1]) return window.StepCustomer.orderPage(p[1]);
    if (userData.user?.role === "admin") return await adminView("home", userData.user);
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
// واجهة مشاركة محدودة لملفات الميزات المستقلة.
window.StepCore = {
  app,
  api,
  json,
  esc,
  orderStates,
  languageToggle,
  applyLanguage,
  themeClass,
  applyStoreTheme,
  swapStatusText,
  get siteName() {
    return siteName;
  },
  set siteName(value) {
    siteName = value;
  },
  get brandCopy() {
    return brandCopy;
  },
  set brandCopy(value) {
    brandCopy = value;
  },
};

boot();

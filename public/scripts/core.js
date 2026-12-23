/** الأدوات المشتركة واللغة والثيم وعميل API. يُحمّل قبل ملف التشغيل app.js. */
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
  return (
    selected || alternate || assets?.[key] || `/assets/stap/logo-${isDark ? "dark" : "light"}.svg`
  );
}
// كل شعار يتبع لون سطحه الفعلي، فقد تختلف لوحة الدخول والقائمة عن وضع الصفحة.
function syncPlatformLogoContrast() {
  if (!window.StepLogoContrast) return;
  const assets = window.themeResolvedAssets || {};
  document.querySelectorAll(".stap-platform-logo").forEach((image) => {
    const background = window.StepLogoContrast.backgroundForElement(
      image.parentElement,
      (element) => getComputedStyle(element),
    );
    const mode = window.StepLogoContrast.modeForColor(background);
    const source = platformLogoFor(mode, assets);
    if (image.getAttribute("src") !== source) image.src = source;
  });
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
  const selector = "[aria-label],[title],[placeholder],[alt]";
  const elements = [...(root.querySelectorAll?.(selector) || [])];
  if (root.matches?.(selector)) elements.unshift(root);
  elements.forEach((el) => {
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
/** ألوان عينة الثيم من الإعدادات نفسها المستخدمة في عرض لوحة العمل. */
function themeSwatches(theme) {
  const system = window.ThemeSystem;
  const base = system.FIXED_THEMES.find((entry) => entry.id === (theme.baseTheme || theme.id));
  const colors = system.resolve(system.DEFAULT_THEME, base?.config, theme.themeOverrides || {}, "dashboard", "", "light").colors;
  return [colors.background, colors.accent, colors.panel, colors.text]
    .filter((color) => /^#[0-9a-f]{6}$/i.test(color || ""))
    .map((color) => `<i style="--theme-swatch:${color}" aria-hidden="true"></i>`)
    .join("");
}
function isKnownTheme(id) {
  return window.themeCatalog?.some((theme) => theme.id === id) || false;
}
/** يخص تفضيل العرض هذا المتصفح فقط، وتظل ألوان الثيم محفوظة كما هي. */
let workspaceAppearanceMemory = null;
function workspaceAppearance() {
  if (workspaceAppearanceMemory) return workspaceAppearanceMemory;
  try {
    const mode = localStorage.getItem("step-workspace-appearance");
    return mode === "light" || mode === "dark" ? mode : null;
  } catch { return null; }
}
function syncAppearanceButton(mode) {
  const button = document.getElementById("appearanceBtn");
  if (!button) return;
  const next = mode === "dark" ? "light" : "dark";
  const label = next === "dark" ? "التبديل للوضع الليلي" : "التبديل للوضع النهاري";
  button.innerHTML = window.StepIcons.svg(next === "dark" ? "moon" : "sun", 20);
  button.setAttribute("aria-label", label);
  button.title = label;
}
function toggleWorkspaceAppearance() {
  const mode = document.documentElement.dataset.themeMode === "dark" ? "light" : "dark";
  workspaceAppearanceMemory = mode;
  try { localStorage.setItem("step-workspace-appearance", mode); } catch { /* التخزين غير متاح */ }
  if (window.activeCentralTheme) {
    const { data, surface } = window.activeCentralTheme;
    applyCentralTheme(data, surface);
  }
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
  // إعدادات نوافذ الأدمن لا تنتقل إلى واجهات المتاجر والعملاء.
  if (!data.target && ["dashboard", "login"].includes(surface) && Object.keys(sharedModal).length) {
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
    (window.currentUser ? workspaceAppearance() : null) ||
    overrides.appearance || assigned.appearance || data.defaultTheme?.appearance || "system";
  const dark =
    appearance === "dark" ||
    (appearance === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const mode = dark ? "dark" : "light";
  const baseTheme = data.defaultTheme || window.ThemeSystem.DEFAULT_THEME,
    resolvedOverrides = overrides;
  const resolved = window.ThemeSystem.resolve(
    baseTheme,
    assigned,
    resolvedOverrides,
    surface,
    "",
    mode,
  );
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
  syncPlatformLogoContrast();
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
  syncAppearanceButton(mode);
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

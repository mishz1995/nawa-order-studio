/** إدارة المتاجر وتخصيص مظهرها. يُحمّل قبل ملف التشغيل app.js. */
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
  const body = `${sectionHead(`طلبات ${esc(shop.name)}`, "سوبر أدمن: عرض وتحديث كل طلبات المتجر.", `<button class="button soft" id="backToShops">${window.StepIcons.svg("arrow-right", 18)} المتاجر</button><button class="button primary" id="adminCreateOrder" ${shop.active ? "" : "disabled"}>${window.StepIcons.svg("plus", 18)} طلب جديد</button>`)}<div class="order-list">${active.length ? active.map(renderOrder).join("") : `<div class="panel empty active-empty"><strong>لا توجد طلبات حالية</strong><span>أنشئ طلبًا لهذا المتجر أو راجع المكتمل.</span></div>`}</div><section class="completed-orders"><div class="completed-head"><strong>الطلبات المكتملة <span>${completed.length}</span></strong><button class="mini-button del" id="adminClearCompleted" ${completed.length ? "" : "disabled"}>تصفير المكتمل</button></div>${completed.length ? `<details><summary>عرض الطلبات المكتملة</summary><div class="order-list">${completed.map(renderOrder).join("")}</div></details>` : `<p class="completed-empty">لا توجد طلبات مكتملة حاليًا.</p>`}</section><div class="grid content-grid"><article class="panel card"><div class="eyebrow">إدارة المتجر بالكامل</div><p class="section-sub">تعديل بيانات الحساب ورابط Google Maps والتصميم وطريقة استقبال الطلبات، وإدارة قائمة الأصناف.</p><div class="row-actions"><button class="mini-button" id="adminEditShop">بيانات المتجر</button><button class="mini-button" id="adminEditItems">قائمة الأصناف</button><a class="mini-button" target="_blank" href="${esc(shop.screenUrl)}">شاشة QR ↗</a></div></article></div>`;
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
// مجموعات الألوان المشتركة. القسم النشط هنا هو خلفية العنصر المحدد.
const themeColorGroups = [
  { id: "identity", label: "لون الهوية والنصوص", representative: "accent",
    keys: ["text", "textSecondary", "muted", "accent", "sidebarText", "sidebarActive"],
    description: "النص، النص الثانوي، النص الخافت، اللون الأساسي، نص القائمة، خلفية القسم النشط" },
  { id: "surfaces", label: "لون الأسطح", representative: "backgroundSubtle",
    keys: ["backgroundSubtle", "card", "panel", "sidebar"],
    description: "الخلفية الثانوية، البطاقات، اللوحة، خلفية القائمة" },
  { id: "contrast", label: "لون الخلفية والتباين", representative: "background",
    keys: ["background", "accentText", "panelText", "sidebarActiveText"],
    description: "خلفية الصفحة، نص اللون الأساسي، نص اللوحة، نص القسم النشط" },
];
const themeStatusColors = [["border", "الحدود"], ["success", "النجاح"],
  ["warning", "التحذير"], ["error", "الخطأ"], ["info", "المعلومات"]];

/** يبني ثلاثة حقول مرتبطة مع معاينة صغيرة، ويحفظ قيم الثيم القديمة حتى تعديل المجموعة. */
function groupedThemeColors(surface, mode, getColor) {
  const palette = Object.fromEntries([...themeColorGroups.flatMap(group => group.keys),
    ...themeStatusColors.map(([key]) => key)].map(key => [key, getColor(key)]));
  const groups = themeColorGroups.map(group => {
    const value = palette[group.representative];
    return `<label class="theme-custom-control theme-color-group"><strong>${group.label}</strong><small>${group.description}</small><span class="theme-group-picker"><input type="color" data-color-group="${group.id}" data-color-surface="${surface}" data-color-mode="${mode}" data-color-initial="${esc(value)}" value="${esc(value)}" aria-label="${group.label}"><output>${esc(value)}</output></span></label>`;
  }).join("");
  const extra = themeStatusColors.map(([key, label]) => {
    const value = palette[key];
    return `<label class="theme-custom-control"><span>${label}</span><input type="color" data-theme-path="surfaces.${surface}.${mode}.colors.${key}" data-theme-initial="${esc(value)}" value="${esc(value)}" aria-label="${label}"></label>`;
  }).join("");
  return `<div class="theme-group-editor" data-palette="${esc(JSON.stringify(palette))}"><div class="theme-custom-grid">${groups}</div><div class="theme-group-preview" aria-label="معاينة الألوان"><span class="theme-group-preview-sidebar"><b>القائمة</b><i>القسم النشط</i></span><span class="theme-group-preview-page"><b>خلفية الصفحة</b><i>بطاقة ولوحة</i><em>زر أساسي</em></span></div><small class="theme-group-warning" hidden>قد يكون النص غير واضح. اختر ألوانًا أكثر تباينًا.</small><details class="theme-group-extra"><summary>ألوان الحدود والحالات</summary><div class="theme-custom-grid">${extra}</div></details></div>`;
}

function themeContrastRatio(first, second) {
  const luminance = hex => {
    if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return null;
    const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  const a = luminance(first), b = luminance(second);
  return a === null || b === null ? 0 : (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
/** يحدّث معاينة المجموعة عند تحريك منتقي اللون دون تغيير ثيم محفوظ. */
function paintThemeGroupPreview(editor) {
  if (!editor) return;
  const palette = JSON.parse(editor.dataset.palette || "{}");
  for (const [key, value] of Object.entries(palette))
    if (/^#[0-9a-f]{6}$/i.test(value || "")) editor.style.setProperty(`--group-${key}`, value);
  const warning = editor.querySelector(".theme-group-warning");
  if (warning) warning.hidden = ![["text", "background"], ["text", "card"], ["panelText", "panel"],
    ["sidebarText", "sidebar"], ["sidebarActiveText", "sidebarActive"], ["accentText", "accent"]]
    .some(([text, background]) => themeContrastRatio(palette[text], palette[background]) < 4.5);
}
document.addEventListener("input", (event) => {
  const input = event.target.closest?.("[data-color-group]");
  if (!input) return;
  const editor = input.closest(".theme-group-editor"), group = themeColorGroups.find(entry => entry.id === input.dataset.colorGroup);
  if (!editor || !group) return;
  input.dataset.colorTouched = "true";
  const palette = JSON.parse(editor.dataset.palette || "{}");
  for (const key of group.keys) palette[key] = input.value;
  editor.dataset.palette = JSON.stringify(palette);
  input.parentElement.querySelector("output").textContent = input.value.toUpperCase();
  paintThemeGroupPreview(editor);
});
// تهيئة المعاينات المضافة ديناميكيًا عند فتح المحرر أو عرض إعدادات الأدمن.
function initializeThemeGroupPreviews(root = document) {
  root.querySelectorAll(".theme-group-editor").forEach(paintThemeGroupPreview);
}
/** يعيد مزامنة الحقول عند تحميل ثيم محفوظ من المكتبة. */
function refreshThemeGroupPreviews(root, config, overrides = {}) {
  root.querySelectorAll(".theme-group-editor").forEach(editor => {
    const inputs = [...editor.querySelectorAll("[data-color-group]")];
    if (!inputs.length) return;
    const { colorSurface: surface, colorMode: mode } = inputs[0].dataset;
    const keys = [...themeColorGroups.flatMap(group => group.keys), ...themeStatusColors.map(([key]) => key)];
    const palette = Object.fromEntries(keys.map(key => [key,
      overrides.surfaces?.[surface]?.[mode]?.colors?.[key] ?? config.modes[mode].colors[key]]));
    editor.dataset.palette = JSON.stringify(palette);
    inputs.forEach(input => {
      const group = themeColorGroups.find(entry => entry.id === input.dataset.colorGroup);
      input.value = palette[group.representative];
      input.dataset.colorInitial = input.value;
      delete input.dataset.colorTouched;
      input.parentElement.querySelector("output").textContent = input.value.toUpperCase();
    });
    paintThemeGroupPreview(editor);
  });
}

/** يبني حقول تخصيص مستقلة لواجهات المتجر وشاشة QR وبطاقة العميل. */
function shopCustomizationFields(shop = {}) {
  const config = window.ThemeSystem,
    theme = config?.FIXED_THEMES.find((item) => item.id === shop.theme)?.config || config?.DEFAULT_THEME,
    overrides = shop.themeOverrides || {},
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
    groupedThemeColors(surface, mode, key => valueAt(surface, mode, `colors.${key}`));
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
  form.querySelectorAll("[data-color-group]").forEach((input) => {
    const group = themeColorGroups.find(entry => entry.id === input.dataset.colorGroup);
    if (!group || (input.dataset.colorTouched !== "true" && input.value.toLowerCase() === input.dataset.colorInitial.toLowerCase())) return;
    for (const key of group.keys)
      assign(`surfaces.${input.dataset.colorSurface}.${input.dataset.colorMode}.colors.${key}`, input.value);
  });
  return result;
}
/** محرر ألوان ومقاسات وإظهار أقسام لوحة السوبر أدمن. */
function adminCustomizationFields(settings = {}) {
  const theme = window.ThemeSystem.FIXED_THEMES.find((entry) => entry.id === settings.adminTheme)?.config || window.ThemeSystem.DEFAULT_THEME,
    overrides = settings.adminThemeOverrides || {};
  const paletteFields = (surface, mode) => groupedThemeColors(surface, mode,
    key => overrides.surfaces?.[surface]?.[mode]?.colors?.[key] ?? theme.modes[mode].colors[key]);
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
  // لا تسمح بإرسال النموذج قبل اكتمال تحميل مكتبة الثيمات وربط الحفظ.
  const loadingForm = host.querySelector("#shopForm");
  loadingForm.querySelector("#shopSaveButton").disabled = true;
  loadingForm.addEventListener("submit", event => {
    if (loadingForm.dataset.ready !== "true") event.preventDefault();
  });
  host.querySelector(".fixed-theme-field")?.insertAdjacentHTML("afterend", shopCustomizationFields(shop || {}));
  initializeThemeGroupPreviews(host);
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
  form.dataset.ready = "true";
  submitButton.disabled = false;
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

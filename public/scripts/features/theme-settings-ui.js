/** أدوات تحرير ألوان الثيم وتجميعها لكل وجهة ووضع عرض. */
// مجموعات الألوان المشتركة. القسم النشط هنا هو خلفية العنصر المحدد.
const themeColorGroups = [
  {
    id: "identity",
    label: "لون الهوية",
    representative: "accent",
    keys: ["accent", "sidebarText"],
    description: "اللون الأساسي ونص القائمة الجانبية",
  },
  {
    id: "surfaces",
    label: "لون الأسطح",
    representative: "backgroundSubtle",
    keys: ["backgroundSubtle", "card", "panel", "sidebar"],
    description: "الخلفية الثانوية، البطاقات، اللوحة، خلفية القائمة",
  },
  {
    id: "contrast",
    label: "لون الخلفية والتباين",
    representative: "background",
    keys: ["background", "accentText", "panelText"],
    description: "خلفية الصفحة، نص اللون الأساسي، نص اللوحة",
  },
];
const themeStatusColors = [
  ["border", "الحدود"],
  ["borderShadow", "لون ظل الحدود"],
  ["success", "النجاح"],
  ["warning", "التحذير"],
  ["error", "الخطأ"],
  ["info", "المعلومات"],
];
const themeTextAndSelectionColors = [
  ["text", "النص الأساسي"],
  ["textSecondary", "النص الثانوي"],
  ["muted", "النص الخافت"],
  ["sidebarActive", "خلفية القسم المحدد في القائمة"],
  ["sidebarActiveText", "نص القسم المحدد"],
  ["selection", "لون تحديد النص"],
  ["selectionText", "لون النص المحدد"],
  ["selectionShadow", "لون ظل التحديد"],
];

// الحقول المشتركة التي يمكن تطبيقها دفعة واحدة على وجهات الثيم.
const unifiedThemeFields = [
  ["colors.text", "النص الأساسي"], ["colors.textSecondary", "النص الثانوي"],
  ["colors.muted", "النص الخافت"], ["colors.background", "خلفية الصفحة"],
  ["colors.backgroundSubtle", "الخلفية الثانوية"], ["colors.card", "خلفية البطاقات"],
  ["colors.panel", "خلفية اللوحات"], ["colors.panelText", "نص اللوحات"],
  ["colors.accent", "اللون الأساسي"], ["colors.accentText", "النص فوق اللون الأساسي"],
  ["colors.sidebar", "خلفية القائمة الجانبية"], ["colors.sidebarText", "نص القائمة"],
  ["colors.sidebarActive", "خلفية الخيار المحدد"], ["colors.sidebarActiveText", "نص الخيار المحدد"],
  ["colors.border", "لون الحدود"], ["colors.borderShadow", "لون ظل الحدود"],
  ["colors.selection", "لون تحديد النص"], ["colors.selectionText", "نص التحديد"],
  ["colors.success", "لون النجاح"], ["colors.warning", "لون التحذير"],
  ["colors.error", "لون الخطأ"], ["colors.info", "لون المعلومات"],
  ["borders.borderMode", "شكل الحدود", "select"],
  ["borders.borderOpacity", "وضوح الحدود (%)", "number", 0, 100],
  ["borders.borderShadowBlur", "تمويه ظل الحدود", "number", 0, 40],
  ["borders.borderShadowOpacity", "وضوح ظل الحدود (%)", "number", 0, 100],
  ["card.radius", "استدارة البطاقات", "number", 0, 32],
  ["button.radius", "استدارة الأزرار", "number", 0, 32],
  ["input.radius", "استدارة الحقول", "number", 0, 32],
  ["sidebar.itemRadius", "استدارة عناصر القائمة", "number", 0, 32],
];

/** يبني محررًا مشتركًا، وتظل القيم الأخرى لكل وجهة كما هي. */
function unifiedThemeControls(theme, overrides = {}, allowSave = false) {
  const fields = (mode) => unifiedThemeFields.map(([path, label, type = "color", min, max]) => {
    const [section, key] = path.split(".");
    const resolved = window.ThemeSystem.resolve(window.ThemeSystem.DEFAULT_THEME, theme, overrides, "dashboard", section === "colors" ? "" : section, mode);
    const value = section === "colors" ? resolved.colors[key] : resolved.components[section][key];
    const attrs = `data-unified-path="${path}" data-unified-mode="${mode}" data-unified-initial="${esc(value)}"`;
    const input = type === "select"
      ? `<select class="input" ${attrs}>${[["line", "خط"], ["shadow", "ظل"], ["both", "خط وظل"]].map(([id, name]) => `<option value="${id}" ${value === id ? "selected" : ""}>${name}</option>`).join("")}</select>`
      : `<input type="${type}" ${type === "number" ? `class="input" min="${min}" max="${max}"` : ""} ${attrs} value="${esc(value)}">`;
    return `<label class="theme-custom-control"><span>${label}</span>${input}</label>`;
  }).join("");
  return `<details class="theme-custom-section unified-theme-controls"><summary>الثيم الموحد — تعديل جميع الوجهات</summary>
    <p>غيّر الحقول المطلوبة مرة واحدة. عند الحفظ تُطبّق الحقول المعدلة على كل وجهات هذا الثيم، وتبقى بقية الإعدادات كما هي.</p>
    <div class="theme-custom-mode">${["light", "dark"].map((mode) => `<fieldset><legend>${mode === "light" ? "الوضع النهاري" : "الوضع الليلي"}</legend><div class="theme-custom-grid">${fields(mode)}</div></fieldset>`).join("")}</div>
    ${allowSave ? '<div class="row-actions"><input class="input" id="unifiedThemeName" maxlength="50" placeholder="اسم الثيم المحفوظ"><button class="button soft" type="button" id="saveUnifiedTheme">حفظ كـثيم جديد</button></div>' : ""}</details>`;
}

/** ينسخ الحقول التي تغيرت فقط إلى كل وجهة، بعد قراءة التخصيصات الفردية. */
function applyUnifiedThemeFields(form, result, includeUnchanged = false) {
  form.querySelectorAll("[data-unified-path]").forEach((input) => {
    // تعديل حقل واحد لا ينسخ بقية ألوان المعاينة إلى جميع الوجهات.
    if (!includeUnchanged && input.value.toLowerCase() === input.dataset.unifiedInitial.toLowerCase()) return;
    const [section, key] = input.dataset.unifiedPath.split("."), mode = input.dataset.unifiedMode;
    const value = input.type === "number" ? Number(input.value) : input.value;
    for (const [surface] of window.ThemeSystem.SURFACES) {
      const path = section === "colors"
        ? ["surfaces", surface, mode, "colors", key]
        : ["components", surface, section, mode, key];
      let node = result;
      for (const part of path.slice(0, -1)) node = node[part] ||= {};
      node[path.at(-1)] = value;
    }
  });
}

/** ينشئ تخصيصًا من الحقول المعروضة فقط، دون نسخ صور أو إعدادات خفية من ثيم آخر. */
function collectNewShopThemeOverrides(form) {
  const result = {};
  applyUnifiedThemeFields(form, result, true);
  for (const mode of ["light", "dark"]) {
    const field = (key) => form.querySelector(`[data-unified-mode="${mode}"][data-unified-path="colors.${key}"]`);
    const border = field("border");
    if (border && border.value === border.dataset.unifiedInitial) {
      for (const [surface] of window.ThemeSystem.SURFACES)
        result.surfaces[surface][mode].colors.border = field("accent").value;
    }
  }
  return result;
}

/** يعيد القيم المعروضة عند تحميل ثيم محفوظ حتى لا تبقى ألوان الثيم السابق. */
function refreshUnifiedThemeControls(root, theme, overrides = {}) {
  root.querySelectorAll("[data-unified-path]").forEach((input) => {
    const [section, key] = input.dataset.unifiedPath.split(".");
    const resolved = window.ThemeSystem.resolve(
      window.ThemeSystem.DEFAULT_THEME, theme, overrides, "dashboard",
      section === "colors" ? "" : section, input.dataset.unifiedMode,
    );
    const value = section === "colors" ? resolved.colors[key] : resolved.components[section][key];
    input.value = String(value);
    input.dataset.unifiedInitial = input.value;
  });
  root.querySelectorAll("[data-simple-theme-editor]").forEach((editor) => {
    delete editor.dataset.editedlight;
    delete editor.dataset.editeddark;
    editor.dispatchEvent(new Event("refresh-preview"));
  });
}

/** يتيح اختيار الألوان المستقلة وتطبيق لون واحد عليها داخل الوجهة والوضع الحاليين. */
function bulkColorControls(palette) {
  const fields = [...themeTextAndSelectionColors, ...themeStatusColors];
  return `<details class="theme-group-extra theme-bulk-colors">
    <summary>تعديل عدة ألوان معًا</summary>
    <p>حدد الحقول المطلوبة، ثم اختر اللون واضغط تطبيق. تبقى بقية الحقول كما هي.</p>
    <div class="theme-custom-grid">
      ${fields
        .map(
          ([key, label]) => `<label class="check-option">
        <input type="checkbox" data-bulk-color-key="${key}"> ${label}</label>`,
        )
        .join("")}
    </div>
    <div class="theme-bulk-actions">
      <label class="theme-custom-control"><span>اللون المشترك</span>
        <input type="color" data-bulk-color value="${esc(palette.text || "#000000")}"></label>
      <button class="button soft" type="button" data-bulk-apply disabled>تطبيق على المحدد</button>
      <output data-bulk-count aria-live="polite">0 محدد</output>
    </div>
  </details>`;
}

/** يبني ثلاثة حقول مرتبطة مع معاينة صغيرة، ويحفظ قيم الثيم القديمة حتى تعديل المجموعة. */
function groupedThemeColors(
  surface,
  mode,
  getColor,
  getSidebar = () => undefined,
  getBorders = () => undefined,
) {
  const palette = Object.fromEntries(
    [
      ...themeColorGroups.flatMap((group) => group.keys),
      ...themeStatusColors.map(([key]) => key),
      ...themeTextAndSelectionColors.map(([key]) => key),
    ].map((key) => [key, getColor(key)]),
  );
  const groups = themeColorGroups
    .map((group) => {
      const value = palette[group.representative];
      return `<label class="theme-custom-control theme-color-group"><strong>${group.label}</strong><small>${group.description}</small><span class="theme-group-picker"><input type="color" data-color-group="${group.id}" data-color-surface="${surface}" data-color-mode="${mode}" data-color-initial="${esc(value)}" value="${esc(value)}" aria-label="${group.label}"><output>${esc(value)}</output></span></label>`;
    })
    .join("");
  const colorFields = (fields) =>
    fields
      .map(([key, label]) => {
        const value = palette[key];
        return `<label class="theme-custom-control"><span>${label}</span><input type="color" data-theme-path="surfaces.${surface}.${mode}.colors.${key}" data-theme-initial="${esc(value)}" value="${esc(value)}" aria-label="${label}"></label>`;
      })
      .join("");
  const shadowFields = [
    ["selectionShadowBlur", "تمويه ظل القسم المحدد (px)", 0, 40],
    ["selectionShadowOpacity", "عتامة ظل القسم المحدد (%)", 0, 100],
  ]
    .map(([key, label, min, max]) => {
      const value = getSidebar(key) ?? (key === "selectionShadowBlur" ? 0 : 25);
      return `<label class="theme-custom-control"><span>${label}</span><input class="input" type="number" min="${min}" max="${max}" step="1" data-theme-path="surfaces.${surface}.${mode}.components.sidebar.${key}" data-theme-initial="${value}" value="${value}"></label>`;
    })
    .join("");
  const borderPath = `surfaces.${surface}.${mode}.components.borders`;
  const borderMode = getBorders("borderMode") ?? "line";
  const borderFields =
    `<label class="theme-custom-control"><span>طريقة الحدود</span>
    <select class="input" data-theme-path="${borderPath}.borderMode" data-theme-initial="${borderMode}">
      ${[
        ["line", "خط"],
        ["shadow", "ظل"],
        ["both", "خط وظل"],
      ]
        .map(
          ([value, label]) =>
            `<option value="${value}" ${value === borderMode ? "selected" : ""}>${label}</option>`,
        )
        .join("")}
    </select></label>` +
    [
      ["borderOpacity", "عتامة لون الحدود (%)", 0, 100],
      ["borderShadowBlur", "تمويه ظل الحدود (px)", 0, 40],
      ["borderShadowOpacity", "عتامة ظل الحدود (%)", 0, 100],
    ]
      .map(([key, label, min, max]) => {
        const value =
          getBorders(key) ??
          { borderOpacity: 100, borderShadowBlur: 12, borderShadowOpacity: 20 }[key];
        return `<label class="theme-custom-control"><span>${label}</span><input class="input" type="number"
        min="${min}" max="${max}" step="1" data-theme-path="${borderPath}.${key}"
        data-theme-initial="${value}" value="${value}"></label>`;
      })
      .join("");
  return `<div class="theme-group-editor" data-palette="${esc(JSON.stringify(palette))}">
    <div class="theme-custom-grid">${groups}</div>
    <div class="theme-group-preview" aria-label="معاينة الألوان"><span class="theme-group-preview-sidebar"><b>القائمة</b><i>القسم النشط</i></span><span class="theme-group-preview-page"><b>خلفية الصفحة</b><i>بطاقة ولوحة</i><em>زر أساسي</em></span></div>
    <small class="theme-group-warning" hidden>قد يكون النص غير واضح. اختر ألوانًا أكثر تباينًا.</small>
    ${bulkColorControls(palette)}
    <details class="theme-group-extra" open><summary>النصوص والتحديد والظل</summary>
      <div class="theme-custom-grid">${colorFields(themeTextAndSelectionColors)}${shadowFields}</div>
    </details>
    <details class="theme-group-extra" open><summary>ألوان الحدود والحالات</summary>
      <div class="theme-custom-grid">${colorFields(themeStatusColors)}${borderFields}</div>
    </details>
  </div>`;
}

document.addEventListener("change", (event) => {
  if (!event.target.matches?.("[data-bulk-color-key]")) return;
  const bulk = event.target.closest(".theme-bulk-colors");
  const count = bulk.querySelectorAll("[data-bulk-color-key]:checked").length;
  bulk.querySelector("[data-bulk-apply]").disabled = count === 0;
  bulk.querySelector("[data-bulk-count]").textContent = `${count} محدد`;
});

document.addEventListener("click", (event) => {
  const button = event.target.closest?.("[data-bulk-apply]");
  if (!button) return;
  const bulk = button.closest(".theme-bulk-colors");
  const editor = bulk.closest(".theme-group-editor");
  const color = bulk.querySelector("[data-bulk-color]").value;
  for (const checkbox of bulk.querySelectorAll("[data-bulk-color-key]:checked")) {
    const key = checkbox.dataset.bulkColorKey;
    const field = editor.querySelector(`[data-theme-path$=".colors.${key}"]`);
    if (!field) continue;
    field.value = color;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
});

function themeContrastRatio(first, second) {
  const luminance = (hex) => {
    if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return null;
    const rgb = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  const a = luminance(first),
    b = luminance(second);
  return a === null || b === null ? 0 : (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
/** يحدّث معاينة المجموعة عند تحريك منتقي اللون دون تغيير ثيم محفوظ. */
function paintThemeGroupPreview(editor) {
  if (!editor) return;
  const palette = JSON.parse(editor.dataset.palette || "{}");
  for (const [key, value] of Object.entries(palette))
    if (/^#[0-9a-f]{6}$/i.test(value || "")) editor.style.setProperty(`--group-${key}`, value);
  const blur = editor.querySelector('[data-theme-path$=".selectionShadowBlur"]')?.value || 0;
  const opacity = editor.querySelector('[data-theme-path$=".selectionShadowOpacity"]')?.value ?? 25;
  editor.style.setProperty(
    "--group-selection-shadow",
    `0 0 ${Number(blur)}px color-mix(in srgb, ${palette.selectionShadow} ${Number(opacity)}%, transparent)`,
  );
  const borderValue = (key, fallback) =>
    editor.querySelector(`[data-theme-path$=".${key}"]`)?.value ?? fallback;
  const borderMode = borderValue("borderMode", "line");
  editor.style.setProperty(
    "--group-border",
    `color-mix(in srgb, ${palette.border} ${borderMode === "shadow" ? 0 : Number(borderValue("borderOpacity", 100))}%, transparent)`,
  );
  editor.style.setProperty(
    "--group-border-shadow",
    `0 0 ${Number(borderValue("borderShadowBlur", 12))}px color-mix(in srgb, ${palette.borderShadow} ${borderMode === "line" ? 0 : Number(borderValue("borderShadowOpacity", 20))}%, transparent)`,
  );
  const warning = editor.querySelector(".theme-group-warning");
  if (warning)
    warning.hidden = ![
      ["text", "background"],
      ["text", "card"],
      ["panelText", "panel"],
      ["sidebarText", "sidebar"],
      ["sidebarActiveText", "sidebarActive"],
      ["accentText", "accent"],
    ].some(([text, background]) => themeContrastRatio(palette[text], palette[background]) < 4.5);
}
document.addEventListener("input", (event) => {
  const field = event.target.closest?.("[data-theme-path]");
  const fieldEditor = field?.closest(".theme-group-editor");
  if (fieldEditor) {
    const key = field.dataset.themePath.split(".").at(-1);
    if (field.type === "color") {
      const palette = JSON.parse(fieldEditor.dataset.palette || "{}");
      palette[key] = field.value;
      fieldEditor.dataset.palette = JSON.stringify(palette);
    }
    paintThemeGroupPreview(fieldEditor);
    return;
  }
  const input = event.target.closest?.("[data-color-group]");
  if (!input) return;
  const editor = input.closest(".theme-group-editor"),
    group = themeColorGroups.find((entry) => entry.id === input.dataset.colorGroup);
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
  root.querySelectorAll(".theme-group-editor").forEach((editor) => {
    const inputs = [...editor.querySelectorAll("[data-color-group]")];
    if (!inputs.length) return;
    const { colorSurface: surface, colorMode: mode } = inputs[0].dataset;
    const keys = [
      ...themeColorGroups.flatMap((group) => group.keys),
      ...themeStatusColors.map(([key]) => key),
      ...themeTextAndSelectionColors.map(([key]) => key),
    ];
    const palette = Object.fromEntries(
      keys.map((key) => [
        key,
        overrides.surfaces?.[surface]?.[mode]?.colors?.[key] ?? config.modes[mode].colors[key],
      ]),
    );
    editor.dataset.palette = JSON.stringify(palette);
    inputs.forEach((input) => {
      const group = themeColorGroups.find((entry) => entry.id === input.dataset.colorGroup);
      input.value = palette[group.representative];
      input.dataset.colorInitial = input.value;
      delete input.dataset.colorTouched;
      input.parentElement.querySelector("output").textContent = input.value.toUpperCase();
    });
    editor.querySelectorAll("[data-theme-path]").forEach((input) => {
      const key = input.dataset.themePath.split(".").at(-1);
      const component = input.dataset.themePath.includes(".components.borders.")
        ? "borders"
        : "sidebar";
      const value =
        input.type === "color"
          ? palette[key]
          : (overrides.surfaces?.[surface]?.[mode]?.components?.[component]?.[key] ??
            overrides.components?.[surface]?.[component]?.[mode]?.[key] ??
            config.modes[mode].components[component][key]);
      if (value === undefined) return;
      input.value = value;
      input.dataset.themeInitial = String(value);
    });
    paintThemeGroupPreview(editor);
  });
}

/** يبني حقول تخصيص مستقلة لواجهات المتجر وشاشة QR وبطاقة العميل. */
function shopCustomizationFields(shop = {}) {
  const config = window.ThemeSystem,
    theme =
      config?.FIXED_THEMES.find((item) => item.id === shop.theme)?.config || config?.DEFAULT_THEME,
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
    groupedThemeColors(
      surface,
      mode,
      (key) => valueAt(surface, mode, `colors.${key}`),
      (key) =>
        overrides.surfaces?.[surface]?.[mode]?.components?.sidebar?.[key] ??
        overrides.components?.[surface]?.sidebar?.[mode]?.[key] ??
        theme?.modes?.[mode]?.components?.sidebar?.[key],
      (key) =>
        overrides.surfaces?.[surface]?.[mode]?.components?.borders?.[key] ??
        overrides.components?.[surface]?.borders?.[mode]?.[key] ??
        theme?.modes?.[mode]?.components?.borders?.[key],
    );
  const numberField = (path, label, value, min, max) =>
    `<label class="theme-custom-control"><span>${label}</span><input class="input" type="number" data-theme-path="${path}" data-theme-initial="${esc(value)}" value="${esc(value)}" min="${min}" max="${max}" step="1"></label>`;
  const colorField = (path, label, value) =>
    `<label class="theme-custom-control"><span>${label}</span><input type="color" data-theme-path="${path}" data-theme-initial="${esc(value)}" value="${esc(value)}" aria-label="${label}"></label>`;
  const fontSelect = (field, label) => {
    const value =
      overrides.surfaces?.dashboard?.light?.typography?.[field] ??
      theme?.modes.light.typography[field];
    return `<label class="theme-custom-control"><span>${label}</span><select class="input" data-theme-path="surfaces.dashboard.light.typography.${field}" data-theme-initial="${esc(value)}">${THMANYAH_FONTS.map(([id, name]) => `<option value="${id}" ${value === id ? "selected" : ""}>${name}</option>`).join("")}</select></label>`;
  };
  const checked = (path, fallback = true) => {
    const parts = path.split("."),
      key = parts.pop(),
      object = parts.reduce((node, part) => node?.[part], overrides);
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
    <div><h4>البانر ورمز QR</h4>${modeTabs("signage")}
      <div class="theme-custom-grid">${numberField("components.signage.banner.light.height", "ارتفاع مساحة البانر", overrides.components?.signage?.banner?.light?.height ?? theme?.modes.light.components.banner.height, 120, 1200)}${numberField("components.signage.banner.light.radius", "استدارة البانر", overrides.components?.signage?.banner?.light?.radius ?? theme?.modes.light.components.banner.radius, 0, 32)}${numberField("components.signage.qr.light.size", "حجم رمز QR", overrides.components?.signage?.qr?.light?.size ?? theme?.modes.light.components.qr.size, 80, 600)}${numberField("components.signage.qr.light.padding", "حشو رمز QR", overrides.components?.signage?.qr?.light?.padding ?? theme?.modes.light.components.qr.padding, 0, 56)}${numberField("components.signage.qr.light.radius", "استدارة الرمز", overrides.components?.signage?.qr?.light?.radius ?? theme?.modes.light.components.qr.radius, 0, 32)}${colorField("components.signage.qr.light.background", "خلفية رمز QR النهاري", overrides.components?.signage?.qr?.light?.background ?? theme?.modes.light.components.qr.background)}${colorField("components.signage.qr.dark.background", "خلفية رمز QR الليلي", overrides.components?.signage?.qr?.dark?.background ?? theme?.modes.dark.components.qr.background)}</div>
      <div class="theme-custom-toggles">${toggle("surfaces.signage.light.visibility.banner", "إظهار البانر")}${toggle("surfaces.signage.light.visibility.bannerTitle", "إظهار عنوان البانر")}${toggle("surfaces.signage.light.visibility.bannerCopy", "إظهار وصف البانر")}${toggle("surfaces.signage.light.visibility.screenBannerImage", "إظهار صورة البانر")}${toggle("surfaces.signage.light.visibility.screenBrand", "إظهار هوية المتجر")}${toggle("surfaces.signage.light.visibility.screenFooter", "إظهار التذييل")}</div>
    </div>`;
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
    return `<fieldset><legend>${mode === "light" ? "الوضع النهاري" : "الوضع الليلي"}</legend><div class="theme-custom-grid">${colorField(`components.signage.screenOrder.${mode}.backgroundColor`, "خلفية لوحة الطلب", current.backgroundColor ?? defaults.backgroundColor)}${colorField(`components.signage.screenOrder.${mode}.textColor`, "لون نص لوحة الطلب", current.textColor ?? defaults.textColor)}${Object.entries(
      screenElements,
    )
      .map(([id, label]) => {
        const element = current.elements?.[id] || defaults.elements?.[id] || {};
        return `${colorField(`components.signage.screenOrder.${mode}.elements.${id}.textColor`, `لون ${label}`, element.textColor)}${colorField(`components.signage.screenOrder.${mode}.elements.${id}.backgroundColor`, `خلفية ${label}`, element.backgroundColor === "transparent" ? defaults.backgroundColor : element.backgroundColor || defaults.backgroundColor)}`;
      })
      .join("")}</div></fieldset>`;
  };
  const screenOrderElementFields = Object.entries(screenElements)
    .map(([id, label], index) => {
      const path = `components.signage.screenOrder.light.elements.${id}`;
      const current =
        overrides.components?.signage?.screenOrder?.light?.elements?.[id] ||
        theme?.modes?.light?.components?.screenOrder?.elements?.[id] ||
        {};
      return `<details class="theme-custom-element"><summary>${label}</summary>${toggle(`${path}.visible`, `إظهار ${label}`, true)}<div class="theme-custom-grid">${numberField(`${path}.order`, "الترتيب", current.order ?? index + 1, 1, 5)}${numberField(`${path}.fontSize`, "حجم الخط (0 افتراضي)", current.fontSize ?? 0, 0, 96)}${numberField(`${path}.widthPercent`, "العرض (0 افتراضي)", current.widthPercent ?? 0, 0, 100)}${numberField(`${path}.padding`, "الحشو", current.padding ?? 0, 0, 56)}${numberField(`${path}.radius`, "استدارة العنصر", current.radius ?? 0, 0, 32)}${numberField(`${path}.marginTop`, "المسافة من الأعلى", current.marginTop ?? 0, 0, 64)}</div></details>`;
    })
    .join("");
  const screenOrderControls = `
    <div><h4>لوحة الطلب داخل شاشة العرض</h4><div class="theme-custom-mode">${screenOrderColorFields("light")}${screenOrderColorFields("dark")}</div>
      <div class="theme-custom-grid">${numberField("components.signage.screenOrder.light.radius", "استدارة لوحة الطلبات", overrides.components?.signage?.screenOrder?.light?.radius ?? theme?.modes.light.components.screenOrder.radius, 0, 48)}${numberField("components.signage.screenOrder.light.padding", "حشو لوحة الطلبات", overrides.components?.signage?.screenOrder?.light?.padding ?? theme?.modes.light.components.screenOrder.padding, 0, 56)}</div>
      <div class="theme-custom-elements">${screenOrderElementFields}</div><small>غيّر الألوان لكل وضع، ورتّب العناصر أو أخفِها. رقم الطلب وحالة الطلب ورمز QR تتغير في شاشة المتجر الفعلية.</small>
    </div>`;
  const cardNames = {
    brand: "هوية المتجر",
    orderNumber: "رقم الطلب",
    customerName: "اسم العميل",
    logo: "الشعار",
    divider: "الفاصل",
    item: "تفاصيل الطلب",
    prepTime: "مدة التحضير",
    status: "حالة الطلب",
    progress: "خطوات الطلب",
    notifications: "مجموعة الإشعارات",
    notificationButton: "زر الإشعار",
    notificationHint: "نص مساعدة الإشعار",
    sound: "مجموعة الصوت",
    soundButton: "زر الصوت",
    soundHint: "نص مساعدة الصوت",
    completion: "مجموعة الشكر والتقييم",
    completionMark: "علامة الإكمال",
    completionTitle: "رسالة الشكر",
    reviewPrompt: "نص التقييم",
    reviewButton: "زر تقييم Google",
  };
  const elements = Object.entries(cardNames)
    .map(([id, label], index) => {
      const path = `components.customerCard.card.light.elements.${id}`;
      const current =
        overrides.components?.customerCard?.card?.light?.elements?.[id] ||
        theme?.modes.light.components.card.elements[id] ||
        {};
      return `<details class="theme-custom-element"><summary>${label}</summary>${toggle(`${path}.visible`, `إظهار ${label}`, true)}<div class="theme-custom-grid">${numberField(`${path}.order`, "الترتيب", current.order ?? index + 1, 1, 14)}${numberField(`${path}.fontSize`, "حجم الخط (0 افتراضي)", current.fontSize ?? 0, 0, 48)}${numberField(`${path}.widthPercent`, "العرض (0 افتراضي)", current.widthPercent ?? 0, 0, 100)}${numberField(`${path}.padding`, "الحشو", current.padding ?? 0, 0, 56)}${numberField(`${path}.radius`, "استدارة العنصر", current.radius ?? 0, 0, 32)}${numberField(`${path}.marginTop`, "المسافة من الأعلى", current.marginTop ?? 0, 0, 64)}</div></details>`;
    })
    .join("");
  const cardControls = `
    <details class="theme-custom-section"><summary>بطاقة العميل — ألوان ومقاسات وإظهار وترتيب العناصر</summary>${modeTabs("customerCard")}
      <div class="theme-custom-grid">${numberField("components.customerCard.card.light.customerCardRadius", "استدارة البطاقة", overrides.components?.customerCard?.card?.light?.customerCardRadius ?? theme?.modes.light.components.card.customerCardRadius, 0, 48)}${numberField("components.customerCard.card.light.customerCardPadding", "حشو البطاقة", overrides.components?.customerCard?.card?.light?.customerCardPadding ?? theme?.modes.light.components.card.customerCardPadding, 0, 56)}${numberField("components.customerCard.card.light.radius", "استدارة العناصر", overrides.components?.customerCard?.card?.light?.radius ?? theme?.modes.light.components.card.radius, 0, 32)}</div>
      <div class="theme-custom-elements">${elements}</div><small>حجم العنصر 0 يعني استخدام الحجم الافتراضي. تغييرات الإظهار والترتيب تنعكس على بطاقة العميل الفعلية بعد مسح QR.</small>
    </details>`;
  return `<section class="theme-customizer"><h3>تخصيص واجهات هذا المتجر</h3><p>كل إعداد محفوظ لهذا المتجر وحده، ولا يؤثر في بقية المتاجر. القيم اللونية مستقلة للوضعين النهاري والليلي.</p>${unifiedThemeControls(theme, overrides)}${storeControls}<details class="theme-custom-section"><summary>شاشة العرض — البنر وQR والطلب</summary>${signageControls}${screenOrderControls}</details>${cardControls}</section>`;
}
/** يقرأ حقول محرر الواجهات ويبني بنية التخصيص التي يتحقق منها الخادم. */
function collectShopThemeOverrides(form, previous = {}, replicateStoreSurfaces = true) {
  const result = JSON.parse(JSON.stringify(previous || {})),
    storeSurfaces = ["dashboard", "orders", "menu", "design", "chats", "settings"];
  const assign = (path, value) => {
    const parts = path.split("."),
      surfaceIndex = parts.indexOf("dashboard");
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
      const isModeSpecific =
        current.includes("colors") ||
        ["textColor", "backgroundColor"].includes(current.at(-1)) ||
        [
          "selectionShadowBlur",
          "selectionShadowOpacity",
          "borderMode",
          "borderOpacity",
          "borderShadowBlur",
          "borderShadowOpacity",
        ].includes(current.at(-1)) ||
        (current.includes("qr") && current.at(-1) === "background");
      if (lightIndex >= 0 && !isModeSpecific) {
        const dark = [...current];
        dark[lightIndex] = "dark";
        write(dark.join("."), value);
      }
    }
  };
  form.querySelectorAll("[data-theme-path]").forEach((input) => {
    const numeric =
      ["number", "range"].includes(input.type) && !input.dataset.themePath.endsWith(".order");
    const value =
      input.type === "checkbox" ? input.checked : numeric ? Number(input.value) : input.value;
    const initial =
      input.type === "checkbox"
        ? input.dataset.themeInitial === "true"
        : numeric
          ? Number(input.dataset.themeInitial)
          : input.dataset.themeInitial;
    if (value === initial) return;
    assign(input.dataset.themePath, value);
  });
  form.querySelectorAll("[data-color-group]").forEach((input) => {
    const group = themeColorGroups.find((entry) => entry.id === input.dataset.colorGroup);
    if (
      !group ||
      (input.dataset.colorTouched !== "true" &&
        input.value.toLowerCase() === input.dataset.colorInitial.toLowerCase())
    )
      return;
    for (const key of group.keys)
      assign(
        `surfaces.${input.dataset.colorSurface}.${input.dataset.colorMode}.colors.${key}`,
        input.value,
      );
  });
  applyUnifiedThemeFields(form, result);
  return result;
}
/** محرر ألوان ومقاسات وإظهار أقسام لوحة السوبر أدمن. */
function adminCustomizationFields(settings = {}) {
  const theme =
      window.ThemeSystem.FIXED_THEMES.find((entry) => entry.id === settings.adminTheme)?.config ||
      window.ThemeSystem.DEFAULT_THEME,
    overrides = settings.adminThemeOverrides || {};
  const paletteFields = (surface, mode) =>
    groupedThemeColors(
      surface,
      mode,
      (key) =>
        overrides.surfaces?.[surface]?.[mode]?.colors?.[key] ?? theme.modes[mode].colors[key],
      (key) =>
        overrides.surfaces?.[surface]?.[mode]?.components?.sidebar?.[key] ??
        overrides.components?.[surface]?.sidebar?.[mode]?.[key] ??
        theme.modes[mode].components.sidebar[key],
      (key) =>
        overrides.surfaces?.[surface]?.[mode]?.components?.borders?.[key] ??
        overrides.components?.[surface]?.borders?.[mode]?.[key] ??
        theme.modes[mode].components.borders[key],
    );
  const number = (key, label, min, max, fallback) => {
    const value =
      (key === "layout"
        ? overrides.surfaces?.dashboard?.light?.layout?.[label]
        : overrides.components?.dashboard?.[key]?.light?.[label]) ?? fallback;
    const fieldName =
      key === "layout"
        ? "عرض القائمة الجانبية"
        : label === "height"
          ? "ارتفاع الأزرار"
          : label === "fontSize"
            ? "حجم نص الأزرار"
            : label === "radius"
              ? key === "button"
                ? "استدارة الأزرار"
                : "استدارة البطاقات"
              : "حشو البطاقات";
    return `<label class="theme-custom-control"><span>${fieldName}</span><input class="input" type="number" data-theme-path="${key === "layout" ? `surfaces.dashboard.light.layout.${label}` : `components.dashboard.${key}.light.${label}`}" data-theme-initial="${esc(value)}" value="${esc(value)}" min="${min}" max="${max}" step="1"></label>`;
  };
  const toggle = (path, label, defaultValue = true) => {
    const parts = path.split("."),
      key = parts.pop(),
      value = parts.reduce((node, part) => node?.[part], overrides)?.[key] ?? defaultValue;
    return `<label class="check-option"><input type="checkbox" data-theme-path="${path}" data-theme-initial="${value ? "true" : "false"}" ${value ? "checked" : ""}> ${label}</label>`;
  };
  const loginNumber = (component, key, label, min, max, fallback) => {
    const value = overrides.components?.login?.[component]?.light?.[key] ?? fallback;
    return `<label class="theme-custom-control"><span>${label}</span><input class="input" type="number" data-theme-path="components.login.${component}.light.${key}" data-theme-initial="${esc(value)}" value="${esc(value)}" min="${min}" max="${max}" step="1"></label>`;
  };
  const fontSelect = (field, label) => {
    const value =
      overrides.surfaces?.dashboard?.light?.typography?.[field] ??
      theme.modes.light.typography[field];
    return `<label class="theme-custom-control"><span>${label}</span><select class="input" data-theme-path="surfaces.dashboard.light.typography.${field}" data-theme-initial="${esc(value)}">${THMANYAH_FONTS.map(([id, name]) => `<option value="${id}" ${value === id ? "selected" : ""}>${name}</option>`).join("")}</select></label>`;
  };
  const glassRange = (field, label, min, max) => {
    const value =
      overrides.components?.dashboard?.modal?.light?.[field] ??
      theme.modes.light.components.modal[field];
    return `<label class="theme-custom-control"><span>${label} <output>${value}%</output></span><input type="range" min="${min}" max="${max}" value="${value}" data-theme-path="components.dashboard.modal.light.${field}" data-theme-initial="${value}"></label>`;
  };
  const blurRange = (field, label) => {
    const value =
      overrides.components?.dashboard?.modal?.light?.[field] ??
      theme.modes.light.components.modal[field];
    return `<label class="theme-custom-control"><span>${label} <output>${value}px</output></span><input type="range" min="0" max="36" value="${value}" data-theme-path="components.dashboard.modal.light.${field}" data-theme-initial="${value}"></label>`;
  };
  return `<section class="panel card form-stack theme-customizer"><h2 class="section-title">تخصيص لوحة الأدمن وصفحة الدخول</h2><p class="section-sub">كل وجهة لها ألوان مستقلة للوضعين النهاري والليلي. تخصيص الدخول يظهر قبل تسجيل الدخول.</p><details class="theme-custom-section" open><summary>لوحة الأدمن — الألوان</summary><div class="theme-custom-mode"><fieldset><legend>الوضع النهاري</legend><div class="theme-custom-grid">${paletteFields("dashboard", "light")}</div></fieldset><fieldset><legend>الوضع الليلي</legend><div class="theme-custom-grid">${paletteFields("dashboard", "dark")}</div></fieldset></div></details><details class="theme-custom-section" open><summary>لوحة الأدمن — المقاسات والعناصر</summary><div class="theme-custom-grid">${number("layout", "sidebarWidth", 180, 360, theme.modes.light.layout.sidebarWidth)}${number("card", "radius", 0, 32, theme.modes.light.components.card.radius)}${number("card", "padding", 0, 56, theme.modes.light.components.card.padding)}${number("button", "height", 28, 80, theme.modes.light.components.button.height)}${number("button", "radius", 0, 32, theme.modes.light.components.button.radius)}${number("button", "fontSize", 10, 40, theme.modes.light.components.button.fontSize)}</div><div class="theme-custom-grid">${fontSelect("bodyFont", "خط نصوص المنصة")}${fontSelect("headingFont", "خط عناوين المنصة")}${fontSelect("numberFont", "خط أرقام المنصة")}</div><details class="theme-custom-section"><summary>النوافذ الزجاجية — درجة الشفافية والوضوح</summary><div class="theme-custom-grid">${glassRange("surfaceOpacity", "عتامة خلفية النافذة (الأعلى أقل شفافية)", 20, 100)}${glassRange("backdropOpacity", "تعتيم ما خلف النافذة", 0, 95)}${blurRange("surfaceBlur", "تمويه زجاج النافذة")}${blurRange("backdropBlur", "تمويه الخلفية خلف النافذة")}</div><small>تُطبّق إعدادات الزجاج على نوافذ لوحة الأدمن والمتاجر. ارفع عتامة النافذة لزيادة وضوحها، وعدّل عتامة وتمويه الخلفية بشكل مستقل.</small></details><div class="theme-custom-toggles">${toggle("surfaces.dashboard.light.layout.showSidebar", "إظهار القائمة الجانبية")}${toggle("surfaces.dashboard.light.layout.showLogo", "إظهار الشعار")}${toggle("surfaces.dashboard.light.layout.showStoreName", "إظهار اسم المنصة")}${toggle("surfaces.dashboard.light.visibility.adminStats", "إظهار الإحصاءات")}${toggle("surfaces.dashboard.light.visibility.adminStoreList", "إظهار قائمة المتاجر")}${toggle("surfaces.dashboard.light.visibility.adminHeaderDescription", "إظهار وصف الصفحة")}</div></details><details class="theme-custom-section" open><summary>صفحة تسجيل الدخول — الألوان النهارية والليلية</summary><div class="theme-custom-mode"><fieldset><legend>الوضع النهاري</legend><div class="theme-custom-grid">${paletteFields("login", "light")}</div></fieldset><fieldset><legend>الوضع الليلي</legend><div class="theme-custom-grid">${paletteFields("login", "dark")}</div></fieldset></div><div class="theme-custom-grid">${loginNumber("card", "radius", "استدارة بطاقة الدخول", 0, 32, theme.modes.light.components.card.radius)}${loginNumber("card", "padding", "حشو بطاقة الدخول", 0, 56, theme.modes.light.components.card.padding)}${loginNumber("button", "height", "ارتفاع زر الدخول", 28, 80, theme.modes.light.components.button.height)}${loginNumber("button", "radius", "استدارة زر الدخول", 0, 32, theme.modes.light.components.button.radius)}${loginNumber("button", "fontSize", "حجم نص زر الدخول", 10, 40, theme.modes.light.components.button.fontSize)}${loginNumber("input", "height", "ارتفاع حقول الدخول", 28, 80, theme.modes.light.components.input.height)}</div><div class="theme-custom-toggles">${toggle("surfaces.login.light.layout.showLogo", "إظهار شعار صفحة الدخول")}${toggle("surfaces.login.light.layout.showStoreName", "إظهار اسم الموقع في صفحة الدخول")}</div></details><div class="row-actions"><button class="button primary" id="saveAdminCustomization" type="button">حفظ تخصيص الأدمن والدخول</button><button class="button soft" id="resetAdminCustomization" type="button">إرجاع التخصيص للافتراضي</button></div></section>`;
}
/** يفتح اختيار متجر مستهدف وينقل إليه إعدادات المظهر فقط. */

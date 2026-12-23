/** محرر ألوان واحد. الحقول تتبع أدوار التصميم نفسها في جميع الوجهات. */
const simpleThemeGroups = [
  ["النصوص", [["colors.text", "النص الأساسي", "العناوين وأرقام الطلبات"], ["colors.textSecondary", "النص الثانوي", "وصف الصفحات وتفاصيل الطلب"], ["colors.muted", "النص الخافت", "التواريخ والتلميحات"]]],
  ["الخلفيات", [["colors.background", "خلفية الصفحة", "المساحة خلف البطاقات"], ["colors.backgroundSubtle", "الخلفية الثانوية", "المساحات المساندة"], ["colors.card", "خلفية البطاقات", "بطاقات الطلبات والإحصاءات والحقول"], ["colors.panel", "خلفية اللوحات", "لوحة حالة بطاقة العميل"], ["colors.panelText", "نص اللوحات", "النص فوق خلفية اللوحة"]]],
  ["الأزرار", [["colors.accent", "اللون الرئيسي", "أزرار الحفظ والإنشاء"], ["colors.accentText", "نص الزر الرئيسي", "الكتابة داخل الزر"]]],
  ["القائمة الجانبية", [["colors.sidebar", "خلفية القائمة", "الشريط الجانبي"], ["colors.sidebarText", "نص القائمة", "الأقسام غير المحددة"], ["colors.sidebarActive", "خلفية القسم المحدد", "القسم المفتوح"], ["colors.sidebarActiveText", "نص القسم المحدد", "الكتابة داخل القسم المفتوح"]]],
  ["أزرار إدارة المتاجر", [["colors.actionBackground", "خلفية الأزرار", "الطلبات والمحادثة والتعديل والأصناف"], ["colors.actionText", "نص الأزرار", "الكتابة داخل أزرار الإدارة"], ["colors.actionBorder", "حدود الأزرار", "حواف أزرار الإدارة"], ["colors.actionHoverBackground", "خلفية المرور", "عند المرور على الزر"], ["colors.actionHoverText", "نص المرور", "الكتابة عند المرور"]]],
  ["الحدود والظلال", [["colors.border", "لون الحدود", "حواف البطاقات والحقول"], ["colors.borderShadow", "لون الظل", "ظل الحدود"], ["borders.borderMode", "شكل الحدود"], ["borders.borderOpacity", "وضوح الحدود"], ["borders.borderShadowBlur", "تمويه الظل"], ["borders.borderShadowOpacity", "وضوح الظل"], ["card.radius", "استدارة البطاقات"], ["button.radius", "استدارة الأزرار"]]],
  ["الحالات والتحديد", [["colors.success", "النجاح", "جاهز للاستلام"], ["colors.warning", "التحذير", "حالة تحتاج انتباهًا"], ["colors.error", "الخطأ", "رسائل الخطأ"], ["colors.info", "المعلومات", "التنبيهات المعلوماتية"], ["colors.selection", "تحديد النص", "خلفية النص المحدد بالماوس"], ["colors.selectionText", "نص التحديد", "الكتابة المحددة"]]],
];

function simpleThemeEditor(theme, overrides = {}, allowSave = false) {
  const fields = (mode) => simpleThemeGroups.map(([title, entries], index) => {
    const controls = entries.map(([path, label, help]) => {
      const [section, key] = path.split(".");
      const resolved = window.ThemeSystem.resolve(window.ThemeSystem.DEFAULT_THEME, theme, overrides, "dashboard", section === "colors" ? "" : section, mode);
      const value = section === "colors" ? resolved.colors[key] : resolved.components[section][key];
      const attrs = `data-unified-path="${path}" data-unified-mode="${mode}" data-unified-initial="${esc(value)}"`;
      const input = key === "borderMode" ? `<select class="input" ${attrs}>${[["line", "خط"], ["shadow", "ظل"], ["both", "خط وظل"]].map(([id, name]) => `<option value="${id}" ${value === id ? "selected" : ""}>${name}</option>`).join("")}</select>` : section === "colors" ? `<input type="color" ${attrs} value="${esc(value)}" aria-label="${label}">` : `<input class="input" type="number" min="0" max="${key === "borderShadowBlur" ? 40 : key.includes("Opacity") ? 100 : 32}" ${attrs} value="${esc(value)}">`;
      return `<label class="simple-theme-field"><span><strong>${label}</strong>${help ? `<small>${help}</small>` : ""}</span>${input}</label>`;
    }).join("");
    return `<details class="simple-theme-group" ${index === 0 ? "open" : ""}><summary>${title}</summary>${controls}</details>`;
  }).join("");
  return `<div class="simple-theme-editor" data-simple-theme-editor>
    <div class="simple-theme-controls"><h3>الثيم العام</h3><p>كل لون له وظيفة واحدة في جميع الشاشات. الحفظ يوحّد القيم المعروضة للوضع المعدّل.</p>
    <div class="simple-theme-modes"><button type="button" class="button soft selected" data-simple-mode="light">نهاري</button><button type="button" class="button soft" data-simple-mode="dark">ليلي</button></div>
    <div data-simple-fields="light">${fields("light")}</div><div data-simple-fields="dark" hidden>${fields("dark")}</div>
    ${allowSave ? '<div class="simple-theme-save"><label class="field"><span>اسم ثيم جديد</span><input class="input" id="unifiedThemeName" maxlength="50" placeholder="مثال: عنابي كلاسيكي"></label><button class="button soft" type="button" id="saveUnifiedTheme">حفظ كـثيم جديد</button></div>' : ""}</div>
    <div class="simple-theme-preview"><h3>معاينة الألوان</h3><p>مثال حي على الأدوار اللونية المشتركة.</p>
      <div class="simple-contrast-check" data-simple-contrast></div>
      <div class="simple-preview-screen" dir="rtl"><aside class="simple-preview-rail"><b>STEP</b><span>الرئيسية</span><span class="simple-preview-active">الطلبات</span><span>الأصناف</span><span>الإعدادات</span></aside>
      <div class="simple-preview-main"><header><strong>الطلبات الحالية</strong><button type="button" tabindex="-1">+ طلب جديد</button></header><p class="simple-preview-secondary">إدارة الطلبات ومتابعة حالتها</p>
      <article class="simple-preview-card"><strong>#128</strong><span class="simple-preview-secondary">تفاصيل الطلب</span><small class="simple-preview-muted">اليوم، 10:24 ص</small><span class="simple-preview-status">جاهز للاستلام</span></article>
      <div class="simple-preview-panel"><strong>حالة الطلب</strong><span>تم استلام الطلب</span></div>
      <div class="simple-preview-actions"><span>الطلبات</span><span>تعديل</span></div></div></div>
    </div></div>`;
}

/** يربط معاينة النموذج بالقيم المدخلة دون تعديل ثيم التطبيق الجاري. */
function initializeSimpleThemeEditors(root = document) {
  root.querySelectorAll("[data-simple-theme-editor]").forEach((editor) => {
    if (editor.dataset.ready) return;
    editor.dataset.ready = "true";
    let mode = "light";
    const paint = () => {
      const preview = editor.querySelector(".simple-preview-screen");
      editor.querySelectorAll(`[data-unified-mode="${mode}"]`).forEach((input) => {
        preview.style.setProperty(`--preview-${input.dataset.unifiedPath.replace(".", "-")}`, input.value);
      });
      const value = (key) => editor.querySelector(`[data-unified-mode="${mode}"][data-unified-path="${key}"]`)?.value;
      preview.style.setProperty("--preview-border-style", value("borders.borderMode") === "shadow" ? "none" : "solid");
      preview.style.setProperty("--preview-shadow", value("borders.borderMode") === "line" ? "none" : `0 5px ${value("borders.borderShadowBlur")}px ${value("colors.borderShadow")}`);
      preview.style.setProperty("--preview-border-opacity", `${value("borders.borderOpacity")}%`);
      const pairs = [
        ["النص على الصفحة", "colors.text", "colors.background"],
        ["النص على البطاقة", "colors.text", "colors.card"],
        ["نص اللوحة", "colors.panelText", "colors.panel"],
        ["نص الزر", "colors.accentText", "colors.accent"],
        ["نص القائمة", "colors.sidebarText", "colors.sidebar"],
        ["نص القسم المحدد", "colors.sidebarActiveText", "colors.sidebarActive"],
      ];
      const checks = pairs.map(([label, foreground, background]) => {
        const ratio = themeContrastRatio(value(foreground), value(background));
        return !ratio ? "" : `<li><span>${label}</span><strong>${ratio >= 4.5 ? "مناسب" : "تباين منخفض"} · ${ratio.toFixed(1)}:1</strong></li>`;
      }).join("");
      const contrast = editor.querySelector("[data-simple-contrast]");
      const expanded = contrast.querySelector("details")?.open || false;
      contrast.innerHTML = `<details ${expanded ? "open" : ""}><summary>فحص وضوح النصوص</summary><ul>${checks}</ul></details>`;
    };
    editor.addEventListener("input", (event) => {
      if (!event.target.matches("[data-unified-path]")) return;
      editor.dataset[`edited${event.target.dataset.unifiedMode}`] = "true";
      paint();
    });
    editor.querySelectorAll("[data-simple-mode]").forEach((button) => button.addEventListener("click", () => {
      mode = button.dataset.simpleMode;
      editor.querySelectorAll("[data-simple-fields]").forEach((panel) => { panel.hidden = panel.dataset.simpleFields !== mode; });
      editor.querySelectorAll("[data-simple-mode]").forEach((item) => item.classList.toggle("selected", item === button));
      paint();
    }));
    editor.addEventListener("refresh-preview", paint);
    paint();
  });
}

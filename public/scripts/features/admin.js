/** إعدادات الأدمن ولوحة إدارة المتاجر. يُحمّل قبل ملف التشغيل app.js. */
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
      .reduce(
        (value, key) => value?.[key],
        config?.modes?.[parts[modeIndex]]?.components?.[parts[2]],
      );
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
      baseTheme =
        themes.find((theme) => theme.id === selectedThemeId)?.baseTheme || selectedThemeId,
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
    const themeConfig = window.ThemeSystem.FIXED_THEMES.find(
      (theme) => theme.id === saved.baseTheme,
    )?.config;
    if (!themeConfig) return toast("الثيم الأساسي لهذا الحفظ لم يعد متاحًا");
    const isSavedTheme = themes.some((theme) => theme.id === saved.id),
      selectedId = isSavedTheme ? saved.id : saved.baseTheme,
      themeRadio = form.querySelector(`input[name="theme"][value="${CSS.escape(selectedId)}"]`);
    if (themeRadio) themeRadio.checked = true;
    form
      .querySelectorAll('input[name="theme"]')
      .forEach((input) =>
        input.closest(".fixed-theme-choice")?.classList.toggle("selected", input.checked),
      );
    baseOverrides = saved.themeOverrides || {};
    refreshUnifiedThemeControls(host, themeConfig, baseOverrides);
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
    refreshThemeGroupPreviews(host, themeConfig, baseOverrides);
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
      .map((theme) => `<label class="fixed-theme-choice ${theme.id === selectedAdminThemeId ? "selected" : ""}"><input type="radio" name="adminTheme" value="${esc(theme.id)}" ${theme.id === selectedAdminThemeId ? "checked" : ""} required><span class="fixed-theme-swatches">${themeSwatches(theme)}</span><strong>${esc(theme.name)}</strong></label>`)
      .join("");
  const body = `${sectionHead("إعدادات النظام", "إعدادات المنصة وحساب السوبر أدمن.")}<div class="admin-settings form-stack"><form id="adminThemeForm" class="panel card form-stack"><h2 class="section-title">ثيم لوحة الأدمن</h2><p class="section-sub">اختر ستيب كلاسيك أو ثيمًا محفوظًا. يتغير مظهر لوحة الأدمن فقط.</p><fieldset class="field fixed-theme-field"><legend>ثيم لوحة الأدمن</legend><div class="fixed-theme-choices">${adminThemeChoices}</div></fieldset><button class="button primary" type="submit">حفظ ثيم لوحة الأدمن</button></form><form id="platformIdentityForm" class="panel card form-stack"><h2 class="section-title">هوية الموقع</h2><label class="field"><span>اسم الموقع</span><input class="input" name="appName" maxlength="40" minlength="2" value="${esc(settings.appName || "STEP")}" required></label><label class="field"><span>أيقونة التطبيق (اختياري)</span><input class="input" name="icon" type="file" accept="image/jpeg,image/png,image/webp"></label><img class="app-icon-preview" src="${esc(siteIcon || "/assets/stap/app-icon-light.svg")}" alt="أيقونة التطبيق"><div class="form-grid"><div class="field"><label>شعار الوضع النهاري</label><input class="input" name="logoLight" type="file" accept="image/jpeg,image/png,image/webp"><img class="app-icon-preview app-logo-preview" data-logo-preview="light" src="${esc(brandCopy.appLogoLight || "/assets/stap/logo-light.svg")}" alt="شعار الوضع النهاري"></div><div class="field"><label>شعار الوضع الليلي</label><input class="input" name="logoDark" type="file" accept="image/jpeg,image/png,image/webp"><img class="app-icon-preview app-logo-preview" data-logo-preview="dark" src="${esc(brandCopy.appLogoDark || "/assets/stap/logo-dark.svg")}" alt="شعار الوضع الليلي"></div></div><small>يبدّل الموقع الشعار تلقائيًا حسب الوضع الفاتح أو الداكن.</small><label class="field"><span>اسم السوبر أدمن الظاهر</span><input class="input" name="adminDisplayName" maxlength="60" value="${esc(settings.adminDisplayName || "")}"></label><button class="button primary">حفظ الهوية</button></form><section class="panel card form-stack"><h2 class="section-title">تعديل النصوص</h2><form id="textOverrideForm" class="brand-copy-grid"><label class="field"><span>النص الحالي</span><input class="input" name="source" maxlength="500" required></label><label class="field"><span>النص البديل</span><input class="input" name="replacement" maxlength="500" required></label><button class="button primary">حفظ النص</button></form><div class="style-preset-list">${
    Object.entries(settings.textOverrides || {})
      .map(
        ([source, replacement], index) =>
          `<article class="style-preset-row"><div><strong>${esc(source)}</strong><small>← ${esc(replacement)}</small></div><button class="mini-button del" type="button" data-text-override="${index}">حذف</button></article>`,
      )
      .join("") || '<p class="completed-empty">لا توجد تعديلات نصية.</p>'
  }</div></section><form id="adminPasswordForm" class="panel card form-stack"><h2 class="section-title">تغيير كلمة مرور السوبر أدمن</h2><label class="field"><span>كلمة المرور الحالية</span><input class="input" name="currentPassword" type="password" autocomplete="current-password" required></label><label class="field"><span>كلمة المرور الجديدة</span><input class="input" name="newPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>${settings.twoFactorEnabled ? '<label class="field"><span>رمز المصادقة</span><input class="input" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></label>' : ""}<button class="button primary">تحديث كلمة المرور</button></form><section class="panel card form-stack"><h2 class="section-title">التحقق بخطوتين</h2><p class="section-sub">طبقة حماية إضافية لحساب السوبر أدمن.</p>${settings.twoFactorEnabled ? '<p class="inline-alert">التحقق بخطوتين مفعّل.</p><button class="button soft" id="disableAdmin2fa" type="button">إيقاف التحقق بخطوتين</button>' : '<button class="button soft" id="enableAdmin2fa" type="button">إعداد التحقق بخطوتين</button>'}<div id="twoFactorSetup" class="form-stack"></div></section></div>`;
  shell(user, "settings", body);
  const adminThemeConfig = window.ThemeSystem.FIXED_THEMES.find((theme) => theme.id === settings.adminTheme)?.config || window.ThemeSystem.DEFAULT_THEME;
  document.getElementById("adminThemeForm").insertAdjacentHTML("afterend", `<section class="panel card form-stack theme-customizer">
    ${simpleThemeEditor(adminThemeConfig, settings.adminThemeOverrides || {}, true)}
    <div class="row-actions"><button class="button primary" id="saveAdminCustomization" type="button">تطبيق على لوحة الأدمن</button>${currentSavedTheme ? `<button class="button soft" id="updateAdminSavedTheme" type="button">تحديث ثيم ${esc(currentSavedTheme.name)} المحفوظ</button>` : ""}<button class="button soft" id="resetAdminCustomization" type="button">إرجاع للافتراضي</button></div></section>`);
  const customization = document.querySelector(".theme-customizer");
  initializeSimpleThemeEditors(customization);
  const updateSaved = document.getElementById("updateAdminSavedTheme");
  if (updateSaved) updateSaved.onclick = async () => {
    const overrides = collectShopThemeOverrides(customization, settings.adminThemeOverrides || {}, false);
    // تحديث الثيم المحفوظ يوحّد كل القيم المعروضة حتى إن كانت بعض الحقول دون تغيير.
    applyUnifiedThemeFields(customization, overrides, true);
    updateSaved.disabled = true;
    try {
      await api(`/api/admin/themes/${encodeURIComponent(currentSavedTheme.id)}`, {
        method: "PATCH", body: json({ themeOverrides: overrides }),
      });
      const result = await api("/api/admin/settings", {
        method: "PATCH", body: json({ adminThemeOverrides: overrides }),
      });
      window.adminThemeOverrides = result.settings.adminThemeOverrides || {};
      window.globalModalOverrides = window.adminThemeOverrides.components?.dashboard?.modal || {};
      applyAdminTheme();
      toast("تم تحديث الثيم المحفوظ ولوحة الأدمن");
      await adminSettingsView(user);
    } catch (error) { toast(error.message); }
    finally { updateSaved.disabled = false; }
  };
  document.getElementById("saveUnifiedTheme").onclick = async () => {
    const name = document.getElementById("unifiedThemeName").value.trim();
    if (name.length < 2) return toast("اكتب اسمًا للثيم من حرفين على الأقل");
    const overrides = collectShopThemeOverrides(customization, settings.adminThemeOverrides || {}, false);
    applyUnifiedThemeFields(customization, overrides, true);
    const button = document.getElementById("saveUnifiedTheme");
    button.disabled = true;
    try {
      await api("/api/admin/themes", {
        method: "POST", body: json({ name, baseTheme: settings.adminTheme, themeOverrides: overrides, customerCardStyle: "split" }),
      });
      toast("تم إنشاء الثيم. يمكنك اختياره من قائمة الثيمات المحفوظة.");
      await adminSettingsView(user);
    } catch (error) { toast(error.message); }
    finally { button.disabled = false; }
  };
  initializeThemeGroupPreviews(document);
  document.querySelectorAll('.theme-customizer input[type="range"]').forEach((input) => {
    input.addEventListener("input", () => {
      const output = input.closest(".theme-custom-control")?.querySelector("output");
      if (output)
        output.textContent = `${input.value}${input.dataset.themePath.endsWith("Blur") ? "px" : "%"}`;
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
      settings.adminThemeOverrides = window.adminThemeOverrides;
      window.globalModalOverrides = window.adminThemeOverrides.components?.dashboard?.modal || {};
      applyAdminTheme();
      toast("تم حفظ تخصيص لوحة الأدمن");
      await adminSettingsView(user);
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
  let defaultThemeId = settings.defaultSavedThemeId || "stap-default";
  adminThemeForm.querySelector('button[type="submit"]').insertAdjacentHTML(
    "beforebegin",
    `<label class="check-option"><input type="checkbox" name="platformDefault" ${selectedAdminThemeId === defaultThemeId ? "checked" : ""}> استخدام الثيم المحدد افتراضيًا للمتاجر الجديدة</label>`,
  );
  adminThemeForm.querySelector('button[type="submit"]').insertAdjacentHTML(
    "afterend",
    `<button class="button soft del" type="button" id="deleteAdminSavedTheme" ${currentSavedTheme || savedThemes.length ? "" : "disabled"}>حذف الثيم المحدد نهائيًا</button>`,
  );
  const deleteThemeButton = document.getElementById("deleteAdminSavedTheme");
  deleteThemeButton.onclick = async () => {
    const id = adminThemeForm.elements.namedItem("adminTheme").value;
    const theme = savedThemes.find((entry) => entry.id === id) ||
      (id === "stap-default" && savedThemes.length ? { id, name: "ستيب كلاسيك" } : null);
    if (!theme || !confirm(`حذف ثيم «${theme.name}» نهائيًا؟ لا يمكن استعادته. تبقى إعدادات المتاجر المطبقة عليها محفوظة.`)) return;
    deleteThemeButton.disabled = true;
    try {
      await api(`/api/admin/themes/${encodeURIComponent(theme.id)}`, { method: "DELETE" });
      const catalog = await api("/api/admin/store-themes");
      setThemeCatalog(catalog.themes);
      toast("تم حذف الثيم نهائيًا");
      await adminSettingsView(user);
    } catch (error) {
      toast(error.message);
      deleteThemeButton.disabled = false;
    }
  };
  adminThemeForm.addEventListener("change", (event) => {
    if (event.target.name !== "adminTheme") return;
    deleteThemeButton.disabled = !(savedThemes.some((theme) => theme.id === event.target.value) ||
      (event.target.value === "stap-default" && savedThemes.length));
    adminThemeForm.elements.platformDefault.checked = event.target.value === defaultThemeId;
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
          defaultSavedThemeId: adminThemeForm.elements.platformDefault.checked
            ? selectedThemeId
            : defaultThemeId === selectedThemeId ? "stap-default" : defaultThemeId,
        }),
      });
      window.adminThemeId = result.settings.adminTheme;
      defaultThemeId = result.settings.defaultSavedThemeId || "stap-default";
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
  if (page === "commerce") return commerceView(user);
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
  ])}${sectionHead("المتاجر", "إدارة المتاجر والحسابات والأصناف والطلبات والتصميم من صفحة واحدة.", `<button class="button primary" id="addShopBtn">${window.StepIcons.svg("plus", 18)} إضافة متجر</button>`)}<div class="panel table-wrap shop-admin-table-wrap"><table class="table shop-admin-table"><thead><tr><th>المتجر</th><th>اسم المستخدم</th><th>شاشة الطلب</th><th>المظهر</th><th>الاشتراك</th><th>الحالة</th><th>إدارة</th></tr></thead><tbody>${all.length ? all.map((s) => `<tr><td><div class="shopcell">${s.iconImage ? `<img class="shop-avatar shop-avatar-image" src="${esc(s.iconImage)}" alt="">` : `<span class="shop-avatar">${window.StepIcons.svg("store", 20)}</span>`}<span>${esc(s.name)}<small class="subtle" style="display:block">أُضيف ${new Date(s.createdAt).toLocaleDateString(uiLocale())}</small></span></div></td><td>${esc(s.username)}</td><td><a class="table-link" target="_blank" href="${esc(s.screenUrl)}">شاشة الطلبات ${window.StepIcons.svg("arrow-up-right", 14)}</a></td><td>${s.orderMode === "custom" ? "طلب يدوي" : "قائمة أصناف"} · ${themeLabel(s.theme)}</td><td>${!s.subscriptionEndDate ? (english ? "Not set" : "غير محدد") : s.subscriptionExpired ? (english ? "Expired" : "منتهي") : english ? `${s.subscriptionDaysRemaining} days left · Until ${new Date(`${s.subscriptionEndDate}T00:00:00`).toLocaleDateString(uiLocale())}` : `باقي ${s.subscriptionDaysRemaining} يوم · ${new Date(`${s.subscriptionEndDate}T00:00:00`).toLocaleDateString(uiLocale())}`}</td><td><span class="pill ${s.subscriptionExpired || !s.active ? "off" : ""}">${s.subscriptionExpired ? "منتهي" : s.active ? "نشط" : "متوقف"}</span></td><td><div class="row-actions"><button class="mini-button" data-orders="${esc(s.id)}">الطلبات</button><button class="mini-button" data-chat="${esc(s.id)}">المحادثة</button><button class="mini-button" data-edit="${esc(s.id)}">تعديل</button><button class="mini-button" data-menu="${esc(s.id)}">الأصناف</button><button class="mini-button" data-toggle="${esc(s.id)}" data-active="${s.active}" ${s.subscriptionExpired ? 'disabled title="مدد الاشتراك من التعديل أولًا"' : ""}>${s.active ? "إيقاف" : "تفعيل"}</button><button class="mini-button del" data-delete="${esc(s.id)}">حذف</button></div></td></tr>`).join("") : `<tr><td colspan="7" class="empty">لا توجد متاجر بعد. ابدأ بإضافة أول متجر.</td></tr>`}</tbody></table></div><div class="inline-alert" style="margin-top:14px">الأدمن سوبر أدمن: صلاحية كاملة لإدارة حسابات المتاجر وأصنافها وطلباتها وتصميمها. رابط تقييم Google Maps يحدده الأدمن فقط.</div>`;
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

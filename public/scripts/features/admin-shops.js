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
    if (
      !confirm(`هل تريد تطبيق ثيم «${themeLabel(themeSettings.theme)}» على متجر «${target.name}»؟`)
    )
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
  let savedThemeOptions = [], defaultThemeId = "stap-default";
  try {
    ({ themes: savedThemeOptions } = await api("/api/admin/themes"));
    if (!shop) defaultThemeId = (await api("/api/admin/settings")).settings.defaultSavedThemeId || "stap-default";
  } catch {
    savedThemeOptions = [];
  }
  const editing = !!shop,
    orderMode = shop?.orderMode || "catalog",
    currentSavedTheme = savedThemeOptions.find((theme) => theme.id === shop?.savedThemeId),
    selectedThemeId = currentSavedTheme?.id || (editing ? "stap-default" : defaultThemeId),
    baseThemeChoice = (window.themeCatalog || []).find((theme) => theme.id === "stap-default"),
    themeChoices = [baseThemeChoice, ...savedThemeOptions]
      .filter(Boolean)
      .map(
        (theme) =>
          `<label class="fixed-theme-choice ${theme.id === selectedThemeId ? "selected" : ""}" data-theme-choice-id="${esc(theme.id)}"><input type="radio" name="theme" value="${esc(theme.id)}" ${theme.id === selectedThemeId ? "checked" : ""} required><span class="fixed-theme-swatches">${themeSwatches(theme)}</span><strong>${esc(theme.name)}</strong></label>`,
      )
      .join("") + (editing && !currentSavedTheme && !baseThemeChoice
        ? '<input type="radio" name="theme" value="stap-default" checked hidden><small>المظهر السابق محفوظ لهذا المتجر.</small>' : ""),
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
  loadingForm.addEventListener("submit", (event) => {
    if (loadingForm.dataset.ready !== "true") event.preventDefault();
  });
  const previewTheme = window.ThemeSystem.FIXED_THEMES.find((theme) => theme.id === shop?.theme)?.config || window.ThemeSystem.DEFAULT_THEME;
  host.querySelector(".fixed-theme-field")?.insertAdjacentHTML("afterend", `<section class="theme-customizer">
    ${simpleThemeEditor(previewTheme, shop?.themeOverrides || {})}
    </section>`);
  initializeSimpleThemeEditors(host);
  initializeThemeGroupPreviews(host);
  const savedThemeLibrary = await bindSavedThemeLibrary(host, shop, {
    onSaved: (theme) => {
      savedThemeOptions.push(theme);
      const swatches = themeSwatches(theme);
      host
        .querySelector(".fixed-theme-choices")
        ?.insertAdjacentHTML(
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
      host
        .querySelectorAll('input[name="theme"]')
        .forEach((input) =>
          input.closest(".fixed-theme-choice")?.classList.toggle("selected", input.checked),
        );
      savedThemeLibrary?.resetTheme();
    },
  });
  if (editing) {
    host
      .querySelector(".theme-customizer")
      ?.insertAdjacentHTML(
        "afterend",
        '<div class="field theme-transfer-action"><strong>تطبيق هذا الثيم على متجر آخر</strong><small>انسخ إعدادات المظهر الحالية لمتجر آخر دون تغيير زر حفظ هذا المتجر.</small><button class="button soft" type="button" id="applyThemeToAnotherShop">اختيار متجر للتطبيق</button></div>',
      );
    host.querySelector("#applyThemeToAnotherShop")?.addEventListener("click", async () => {
      const form = host.querySelector("#shopForm");
      const themeSettings = {
        theme:
          savedThemeOptions.find((saved) => saved.id === form.elements.namedItem("theme").value)
            ?.baseTheme || form.elements.namedItem("theme").value,
        savedThemeId: savedThemeOptions.some(
          (saved) => saved.id === form.elements.namedItem("theme").value,
        )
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
  // تحميل الثيم الافتراضي بعد إنشاء حقول البطاقة التي يحدّثها المحرر.
  if (!editing && selectedThemeId !== "stap-default") {
    const defaultTheme = savedThemeOptions.find((theme) => theme.id === selectedThemeId);
    if (defaultTheme) savedThemeLibrary?.applyTheme(defaultTheme);
  }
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
      const editor = form.querySelector("[data-simple-theme-editor]");
      if (!editing && (editor?.dataset.editedlight === "true" || editor?.dataset.editeddark === "true")) {
        body.theme = "stap-default";
        body.savedThemeId = "";
        body.themeOverrides = collectNewShopThemeOverrides(form);
      }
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

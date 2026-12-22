/** إنشاء الطلبات ولوحة المتجر والكاشير. يُحمّل قبل ملف التشغيل app.js. */
// يبقى المعرّف نفسه عند إعادة إرسال البيانات نفسها بعد انقطاع الاتصال.
function orderSubmission(previous, payload) {
  const signature = JSON.stringify(payload);
  if (previous?.signature === signature) return previous;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const key = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return { signature, key };
}
// يجمع اختيار المنتجات أو الإدخال اليدوي ثم يرسل الطلب إلى الخادم.
async function storeOrderModal(user, adminShop = null) {
  let pendingSubmission;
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
      pendingSubmission = orderSubmission(pendingSubmission, payload);
      await api(endpoint, {
        method: "POST",
        body: json({ ...payload, requestKey: pendingSubmission.key }),
      });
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
  const statusLabel = (status) =>
    ({
      queued: "تم الاستلام",
      preparing: "جاري التحضير",
      ready: "جاهز للاستلام",
      completed: "تم التسليم",
    })[status] || "—";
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
      ? '<button type="button" class="button soft cashier-next-status" data-order-id="' +
        esc(order.id) +
        '" data-next="' +
        next +
        '" aria-label="' +
        nextLabel +
        '">' +
        nextLabel +
        "</button>"
      : '<span class="cashier-done">مكتمل</span>';
    return (
      '<article class="cashier-order-row"><strong class="cashier-order-number">#' +
      esc(order.number) +
      '</strong><span class="cashier-status-pill ' +
      esc(order.status) +
      '">' +
      statusLabel(order.status) +
      "</span><time>" +
      new Date(order.createdAt).toLocaleTimeString(uiLocale(), {
        hour: "2-digit",
        minute: "2-digit",
      }) +
      "</time>" +
      statusControl +
      "</article>"
    );
  };
  const table = (list) =>
    '<div class="cashier-table" role="table" aria-label="طلبات المتجر"><div class="cashier-table-head" role="row"><span role="columnheader">رقم الطلب</span><span role="columnheader">الحالة</span><span role="columnheader">وقت الإنشاء</span><span role="columnheader">تحديث الحالة</span></div><div class="cashier-table-body">' +
    (list.length
      ? list.map(row).join("")
      : '<div class="empty cashier-empty">لا توجد طلبات في هذه القائمة.</div>') +
    "</div></div>";
  const body =
    '<div class="cashier-workspace"><section class="panel card cashier-entry-card"><div class="cashier-panel-heading">' +
    window.StepIcons.svg("plus", 21) +
    '<h2>طلب جديد</h2></div><form id="cashierEntryForm" class="form-stack"><label class="field"><span>رقم الفاتورة</span><input class="input" name="invoiceNumber" type="text" inputmode="numeric" pattern="[0-9٠-٩]{1,20}" maxlength="20" autocomplete="off" placeholder="مثال: 1542" required></label><small class="cashier-entry-hint">يظهر رقم الفاتورة نفسه للعميل كرقم الطلب.</small><button class="button primary cashier-create-button" type="submit">' +
    window.StepIcons.svg("plus", 18) +
    ' إنشاء الطلب</button></form></section><section class="panel card cashier-orders-card"><div class="cashier-panel-heading">' +
    window.StepIcons.svg("package", 21) +
    '<h2>الطلبات الحالية</h2><span class="pill">' +
    activeOrders.length +
    " نشط</span></div>" +
    table(activeOrders) +
    (completedOrders.length
      ? '<details class="cashier-completed"><summary>الطلبات المكتملة (' +
        completedOrders.length +
        ")</summary>" +
        table(completedOrders) +
        '<button class="mini-button del cashier-clear-completed" type="button">تصفير المكتمل</button></details>'
      : "") +
    "</section></div>";
  shell(user, "cashier", body);
  document.getElementById("pageTitle").textContent = "إدارة الطلبات";
  const entryForm = document.getElementById("cashierEntryForm");
  entryForm.elements.invoiceNumber.value = window.cashierEntryDraft || "";
  entryForm.elements.invoiceNumber.addEventListener("input", (event) => {
    window.cashierEntryDraft = event.currentTarget.value;
  });
  entryForm.onsubmit = async (event) => {
    event.preventDefault();
    const button = entryForm.querySelector('button[type="submit"]');
    const invoiceNumber = entryForm.elements.invoiceNumber.value.trim();
    if (!invoiceNumber) return;
    button.disabled = true;
    try {
      const payload = { cashierEntry: true, externalReference: invoiceNumber };
      window.cashierSubmission = orderSubmission(window.cashierSubmission, payload);
      const created = await api("/api/shop/orders", {
        method: "POST",
        body: json({ ...payload, requestKey: window.cashierSubmission.key }),
      });
      window.cashierSubmission = null;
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
        await api("/api/shop/orders/" + encodeURIComponent(button.dataset.orderId), {
          method: "PATCH",
          body: json({ status: button.dataset.next }),
        });
        toast(
          button.dataset.next === "ready" ? "تم إشعار العميل أن طلبه جاهز" : "تم تحديث حالة الطلب",
        );
        storeView("cashier", user);
      } catch (error) {
        button.disabled = false;
        toast(error.message);
      }
    };
  });
  document.querySelector(".cashier-clear-completed")?.addEventListener("click", async (event) => {
    if (
      !completedOrders.length ||
      !confirm("سيتم حذف " + completedOrders.length + " طلبًا مكتملًا. هل تريد المتابعة؟")
    )
      return;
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
    const body = `${sectionHead("تصميم المتجر", "خصص الشعارات وبطاقة العميل وعبارة شاشة الترحيب.")}<div class="grid content-grid"><article class="panel card"><form id="designForm" class="form-stack"><label class="field"><span>عبارة شاشة البانر</span><input class="input" name="bannerText" maxlength="90" value="${esc(info.bannerText || "أهلاً بك — اطلب واستمتع")}"></label>${shopDesignFields(info)}<div class="shop-hero ${themeClass(info.theme)}" style="margin-top:8px"><div class="hero-copy"><span class="hero-kicker">STAP · ${esc(info.name || user.name || "متجرك")}</span><h2>أهلاً بك</h2><p>امسح رمز طلبك لمتابعته.</p></div></div><button class="button primary" type="submit">حفظ التصميم</button></form></article><aside class="panel card"><div class="eyebrow">روابط المتجر</div><h2 class="section-title" style="margin-top:8px">شاركها بسهولة</h2><p class="section-sub" style="margin-bottom:17px">هذه الروابط دائمة لمتجرك.</p><div class="form-stack"><a class="button soft" target="_blank" href="${esc(info.screenUrl || "#")}">شاشة البانر وQR ↗</a><div class="inline-alert">يمكنك تخصيص الشعار وتخطيط بطاقة العميل. الثيم العام يحدده الأدمن.</div></div></aside></div>${subscriptionNotice(storeConfig)}`;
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
  ])}<div class="current-orders-head">${sectionHead("الطلبات الحالية", "غيّر الحالة من بطاقة الطلب. حالة الطلب يديرها المتجر.", `<button class="button primary" id="createOrderBtn">${window.StepIcons.svg("plus", 18)} طلب جديد</button>`)}</div><div class="order-list" id="ordersList">${activeList}</div>${completedList}<div class="grid content-grid quick-links-area"><aside><div class="panel card quick-links-panel"><div class="eyebrow">روابط سريعة</div><div class="form-stack quick-links-list"><a class="button soft quick-link-screen" target="_blank" href="${esc(window.storeInfo?.screenUrl || "#")}">شاشة البانر وQR ↗</a><button class="button soft quick-link-design" data-page="design">تخصيص الهوية</button><button class="button soft quick-link-menu" data-page="menu">إدارة الأصناف</button></div></div></aside></div>${subscriptionNotice(window.storeInfo)}`;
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

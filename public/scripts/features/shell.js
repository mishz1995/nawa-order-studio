/** هوية الواجهة والقائمة وتسجيل الدخول. يُحمّل قبل ملف التشغيل app.js. */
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
    ["home", "clipboard", "الطلبات"],
    ["cashier", "receipt", "إدخال الكاشير"],
    ["menu", "list", "قائمة الأصناف"],
    ["design", "sliders", "تصميم المتجر"],
  ];
  const nav = admin
    ? [
        ["home", "store", "المتاجر"],
        ["settings", "settings", "إعدادات النظام"],
        ["commerce", "package", "الباقات والاشتراكات"],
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
    "أدخل رقم الفاتورة من الكاشير. رقم طلب STEP ينشأ تلقائيًا ويظهر للعميل.":
      "Enter the POS invoice number. STEP generates an order number and shows it to the customer.",
    "إنشاء الطلب": "Create order",
    "شاشة QR": "QR screen",
    الطلبات: "Orders",
    "رقم الطلب": "Order number",
    الحالة: "Status",
    "وقت الإنشاء": "Created",
    "تحديث الحالة": "Update status",
    "تم الاستلام": "Received",
    "بدء التحضير": "Start preparing",
    "جاهز للاستلام": "Ready for pickup",
    "تأكيد التسليم": "Confirm delivery",
    مكتمل: "Completed",
    "لا توجد طلبات في هذه القائمة.": "No orders in this list.",
    "الطلبات المكتملة": "Completed orders",
    "تصفير المكتمل": "Clear completed",
    "إدخال طلب من الكاشير": "Enter a cashier order",
    "أدخل الاسم أو الرقم الظاهر في الكاشير. رقم طلب STEP ينشأ تلقائيًا.":
      "Enter the name or reference shown by the POS. STEP creates its order number automatically.",
    "اسم أو رقم مرجع الكاشير": "Cashier name or reference number",
    "طلب عبر الكاشير": "Cashier order",
    المرجع: "Reference",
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
  app.innerHTML = `<div class="shell"${shopScope}><aside class="rail">${brand(admin)}<div class="rail-label">${esc(brandCopy.workspaceLabel)}</div><nav class="rail-nav">${nav.map(([id, ico, label]) => `<button class="nav-item ${id === active ? "active" : ""}" ${id === "chat" ? 'id="shopChatLaunch" type="button" aria-label="التواصل مع الأدمن" title="التواصل مع الأدمن"' : 'data-page="' + id + '"'}><span class="nav-ico">${window.StepIcons.svg(ico, 20)}${id === "chat" ? '<span class="t-badge" data-open="false"><span class="t-badge-dot"></span></span>' : ""}</span><span class="nav-text">${label}</span></button>`).join("")}</nav><div class="rail-bottom"><strong>${esc(displayName)}</strong>${esc(admin ? brandCopy.adminFooter : brandCopy.shopFooter)}<br>${esc(siteName)} · ${esc(brandCopy.workLabel)}</div></aside><main class="work"><header class="topline"><div><div class="eyebrow">${admin ? "مساحة الأدمن" : "مساحة المتجر"}</div><h1 class="page-title" id="pageTitle">${admin ? "المتاجر" : "إدارة الطلبات"}</h1></div><div class="top-actions">${!admin && active === "cashier" ? `<button class="button soft cashier-home-button" type="button" data-page="home">${window.StepIcons.svg("arrow-right", 18)} الشاشة الرئيسية</button>` : ""}<button class="icon-button" type="button" id="appearanceBtn" aria-label="تغيير وضع العرض"></button>${admin ? `<div class="profile"><div><strong>${esc(displayName)}</strong><small>سوبر أدمن</small></div></div>` : ""}<button class="button soft" id="logoutBtn"><span>${window.StepIcons.svg("logout", 16)}</span> خروج</button></div></header><section id="view">${body}</section></main></div>`;
  document.getElementById("logoutBtn").onclick = async () => {
    await api("/api/auth/logout", { method: "POST" });
    location.href = "/";
  };
  const appearanceButton = document.getElementById("appearanceBtn");
  syncAppearanceButton(document.documentElement.dataset.themeMode);
  appearanceButton.onclick = toggleWorkspaceAppearance;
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

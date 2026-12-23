/** نقطة تشغيل واجهة STEP وتوجيه المستخدم إلى مساحة العمل المناسبة. */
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
  if (Object.keys(textOverrides).length && !window.__stepCopyObserver) {
    const options = {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["aria-label", "title", "placeholder", "alt"],
    };
    window.__stepCopyObserver = new MutationObserver((records) => {
      const changedElements = new Set();
      for (const record of records) {
        if (record.type === "attributes") changedElements.add(record.target);
        else if (record.type === "characterData") {
          if (record.target.parentElement) changedElements.add(record.target.parentElement);
        } else {
          for (const node of record.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) changedElements.add(node);
            else if (node.nodeType === Node.TEXT_NODE && node.parentElement)
              changedElements.add(node.parentElement);
          }
        }
      }
      // لا نراقب التعديلات التي يجريها هذا المحول بنفسه.
      window.__stepCopyObserver.disconnect();
      try {
        for (const element of changedElements) {
          if (element.isConnected) applyTextOverrides(element);
        }
      } finally {
        window.__stepCopyObserver.observe(document.body, options);
      }
    });
    window.__stepCopyObserver.observe(document.body, options);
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
  syncPlatformLogoContrast,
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

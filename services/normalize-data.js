/** تهيئة مخطط البيانات القديم مع الحفاظ على سلوك التوافق الحالي. */
const crypto = require("node:crypto");
const { hashPassword } = require("./credentials.js");
const ThemeSystem = require("../public/scripts/theme-system.js");

function normalizeAndSeedDb({
  db,
  config,
  allShopSections,
  catalogImages,
  cleanText,
  customerCardStyles,
  fixedThemeById,
  makeThemeSystem,
  productImage,
  renameLegacyBrand,
  resolveFixedThemeId,
  safeCustomFont,
  safeThemeConfig,
  sanitizeShopThemeState,
  sanitizeThemeOverride,
  validThemeId,
}) {
  let changed = false;
  if (!db.settings || typeof db.settings !== "object") {
    db.settings = { appName: "STEP" };
    changed = true;
  }
  if (typeof db.settings.appName !== "string" || !db.settings.appName.trim()) {
    db.settings.appName = "STEP";
    changed = true;
  }
  if (db.settings.cashierWorkspaceMigrated !== true) {
    for (const shop of db.shops)
      if (Array.isArray(shop.visibleSections) && !shop.visibleSections.includes("cashier"))
        shop.visibleSections.push("cashier");
    db.settings.cashierWorkspaceMigrated = true;
    changed = true;
  }
  const savedThemes = (Array.isArray(db.settings.savedThemes) ? db.settings.savedThemes : [])
    .slice(0, 40)
    .map((entry) => {
      const name = cleanText(entry?.name, 50),
        baseTheme = resolveFixedThemeId(entry?.baseTheme),
        themeOverrides = sanitizeThemeOverride(entry?.themeOverrides || {}),
        customerCardStyle = customerCardStyles.includes(entry?.customerCardStyle)
          ? entry.customerCardStyle
          : "split";
      return /^saved-[a-f0-9]{12}$/.test(String(entry?.id || "")) &&
        name.length >= 2 &&
        themeOverrides
        ? {
            id: entry.id,
            name,
            baseTheme,
            themeOverrides,
            customerCardStyle,
            createdAt: Number(entry.createdAt) || Date.now(),
          }
        : null;
    })
    .filter(Boolean);
  if (JSON.stringify(savedThemes) !== JSON.stringify(db.settings.savedThemes || [])) {
    db.settings.savedThemes = savedThemes;
    changed = true;
  }
  if (/nawa|نوى/i.test(db.settings.appName)) {
    db.settings.appName = "STEP";
    changed = true;
  }
  if (!db.settings.branding || typeof db.settings.branding !== "object") {
    db.settings.branding = {};
    changed = true;
  }
  const oldLoginTag = db.settings.branding.loginBrandTag;
  if (typeof oldLoginTag === "string" && /nawa|نوى/i.test(oldLoginTag)) {
    db.settings.branding.loginBrandTag = "STEP · ORDER MANAGEMENT";
    changed = true;
  }
  for (const [key, value] of Object.entries(db.settings.branding)) {
    if (["appIcon", "appLogoLight", "appLogoDark", "bannerImage"].includes(key)) continue;
    const renamedValue = renameLegacyBrand(value);
    if (renamedValue !== value) {
      db.settings.branding[key] = renamedValue;
      changed = true;
    }
  }
  if (db.settings.branding.brandMark === "ن") {
    db.settings.branding.brandMark = "S";
    changed = true;
  }
  if (!Array.isArray(db.settings.stylePresets)) {
    db.settings.stylePresets = [];
    changed = true;
  }
  if (db.settings.textOverrides && typeof db.settings.textOverrides === "object") {
    const renamedOverrides = {};
    for (const [source, replacement] of Object.entries(db.settings.textOverrides)) {
      renamedOverrides[renameLegacyBrand(source)] = renameLegacyBrand(replacement);
    }
    if (JSON.stringify(renamedOverrides) !== JSON.stringify(db.settings.textOverrides)) {
      db.settings.textOverrides = renamedOverrides;
      changed = true;
    }
  }
  const rawFonts = Array.isArray(db.settings.customFonts) ? db.settings.customFonts : [];
  const normalizedFonts = rawFonts
    .map((font) => safeCustomFont(font))
    .filter(Boolean)
    .slice(0, 4);
  if (
    !Array.isArray(db.settings.customFonts) ||
    JSON.stringify(normalizedFonts) !== JSON.stringify(rawFonts)
  ) {
    db.settings.customFonts = normalizedFonts;
    changed = true;
  }
  const rawCustomThemes = Array.isArray(db.settings.customThemes) ? db.settings.customThemes : [];
  if (rawCustomThemes.length || !Array.isArray(db.settings.customThemes)) {
    db.settings.customThemes = [];
    changed = true;
  }
  if (!db.settings.themeSystem || db.settings.themeSystem.version !== 1) {
    db.settings.themeSystem = makeThemeSystem();
    db.settings.customThemes = [];
    db.settings.stylePresets = [];
    db.settings.activeStyleId = "";
    changed = true;
  } else {
    const system = db.settings.themeSystem;
    const sanitizeRecord = (record, fallback) => {
      const published = safeThemeConfig(record?.published) || ThemeSystem.clone(fallback);
      const draft = safeThemeConfig(record?.draft) || ThemeSystem.clone(published);
      const versions = Array.isArray(record?.versions)
        ? record.versions
            .slice(-20)
            .map((item) => ({
              config: safeThemeConfig(item?.config),
              createdAt: Number(item?.createdAt) || Date.now(),
            }))
            .filter((item) => item.config)
        : [];
      return { published, draft, versions };
    };
    const fallbackPlatform = {
      ...ThemeSystem.clone(ThemeSystem.DEFAULT_THEME),
      name: "Stap Platform Theme",
    };
    const themes = (Array.isArray(system.themes) ? system.themes : [])
      .slice(0, 40)
      .map((theme) => ({
        id:
          validThemeId(theme?.id) && theme.id !== "stap-default"
            ? theme.id
            : `theme-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
        name: cleanText(theme?.name, 60),
        config: safeThemeConfig(theme?.config),
        draft: safeThemeConfig(theme?.draft) || safeThemeConfig(theme?.config),
        createdAt: Number(theme?.createdAt) || Date.now(),
        updatedAt: Number(theme?.updatedAt) || Date.now(),
        versions: Array.isArray(theme?.versions)
          ? theme.versions
              .slice(-20)
              .map((item) => ({
                config: safeThemeConfig(item?.config),
                createdAt: Number(item?.createdAt) || Date.now(),
              }))
              .filter((item) => item.config)
          : [],
      }))
      .filter((theme) => theme.name.length >= 2 && theme.config);
    db.settings.themeSystem = {
      version: 1,
      defaultThemeId:
        typeof system.defaultThemeId === "string" &&
        (system.defaultThemeId === "stap-default" ||
          themes.some((theme) => theme.id === system.defaultThemeId))
          ? system.defaultThemeId
          : "stap-default",
      storeDefault: sanitizeRecord(system.storeDefault, ThemeSystem.DEFAULT_THEME),
      platform: sanitizeRecord(system.platform, fallbackPlatform),
      themes,
    };
    if (db.settings.customThemes.length) {
      db.settings.customThemes = [];
      changed = true;
    }
    if ((db.settings.stylePresets || []).length || db.settings.activeStyleId) {
      db.settings.stylePresets = [];
      db.settings.activeStyleId = "";
      changed = true;
    }
    if (JSON.stringify(db.settings.themeSystem) !== JSON.stringify(system)) changed = true;
  }
  if (typeof db.settings.activeStyleId !== "string") {
    db.settings.activeStyleId = "";
    changed = true;
  }
  if (typeof db.settings.adminDisplayName !== "string") {
    db.settings.adminDisplayName = "";
    changed = true;
  }
  if (!fixedThemeById(db.settings.adminTheme)) {
    db.settings.adminTheme = "stap-default";
    changed = true;
  }
  const adminThemeOverrides = sanitizeThemeOverride(db.settings.adminThemeOverrides || {});
  if (
    !adminThemeOverrides ||
    JSON.stringify(adminThemeOverrides) !== JSON.stringify(db.settings.adminThemeOverrides || {})
  ) {
    db.settings.adminThemeOverrides = adminThemeOverrides || {};
    changed = true;
  }
  const savedAdminTheme = (db.settings.savedThemes || []).find(
    (theme) =>
      theme.id === db.settings.adminSavedThemeId && theme.baseTheme === db.settings.adminTheme,
  );
  const normalizedAdminSavedThemeId = savedAdminTheme?.id || "";
  if (db.settings.adminSavedThemeId !== normalizedAdminSavedThemeId) {
    db.settings.adminSavedThemeId = normalizedAdminSavedThemeId;
    changed = true;
  }
  if (
    !db.settings.textOverrides ||
    typeof db.settings.textOverrides !== "object" ||
    Array.isArray(db.settings.textOverrides)
  ) {
    db.settings.textOverrides = {};
    changed = true;
  }
  for (const shop of db.shops) {
    const savedThemeExists = (db.settings.savedThemes || []).some(
      (theme) => theme.id === shop.savedThemeId && theme.baseTheme === shop.theme,
    );
    const normalizedSavedThemeId = savedThemeExists ? shop.savedThemeId : "";
    if (shop.savedThemeId !== normalizedSavedThemeId) {
      shop.savedThemeId = normalizedSavedThemeId;
      changed = true;
    }
    if (!Array.isArray(shop.visibleSections)) {
      shop.visibleSections = [...allShopSections];
      changed = true;
    }
    if (typeof shop.chatEnabled !== "boolean") {
      shop.chatEnabled = true;
      changed = true;
    }
    if (Object.hasOwn(shop, "customCssEnabled")) {
      delete shop.customCssEnabled;
      changed = true;
    }
    if (Object.hasOwn(shop, "customCss")) {
      delete shop.customCss;
      changed = true;
    }
    const oldTheme = shop.theme;
    const migratedThemeId = fixedThemeById(oldTheme) ? oldTheme : "stap-default";
    if (shop.theme !== migratedThemeId) {
      shop.theme = migratedThemeId;
      changed = true;
    }
    const normalizedThemeState = sanitizeShopThemeState(shop.themeSystem, migratedThemeId);
    if (JSON.stringify(normalizedThemeState) !== JSON.stringify(shop.themeSystem || null))
      changed = true;
    shop.themeSystem = normalizedThemeState;
    if (typeof shop.bannerImage !== "string") {
      shop.bannerImage = "";
      changed = true;
    }
    if (typeof shop.iconImage !== "string") {
      shop.iconImage = "";
      changed = true;
    }
    for (const key of ["logoLight", "logoDark", "cardBackgroundImage"])
      if (typeof shop[key] !== "string") {
        shop[key] = "";
        changed = true;
      }
    if (!customerCardStyles.includes(shop.customerCardStyle)) {
      shop.customerCardStyle = "split";
      changed = true;
    }
    if (!["catalog", "custom"].includes(shop.orderMode)) {
      shop.orderMode = "catalog";
      changed = true;
    }
    if (!Array.isArray(shop.items)) {
      shop.items = [
        {
          id: crypto.randomUUID(),
          name: "لاتيه بارد",
          category: "قهوة",
          prepMinutes: 4,
          active: true,
        },
        {
          id: crypto.randomUUID(),
          name: "كابتشينو",
          category: "قهوة",
          prepMinutes: 5,
          active: true,
        },
        {
          id: crypto.randomUUID(),
          name: "فلات وايت",
          category: "قهوة",
          prepMinutes: 4,
          active: true,
        },
        {
          id: crypto.randomUUID(),
          name: "كرواسون زبدة",
          category: "مخبوزات",
          prepMinutes: 3,
          active: true,
        },
        {
          id: crypto.randomUUID(),
          name: "تشيزكيك",
          category: "حلويات",
          prepMinutes: 2,
          active: true,
        },
        {
          id: crypto.randomUUID(),
          name: "ماتشا لاتيه",
          category: "مشروبات باردة",
          prepMinutes: 6,
          active: true,
        },
      ];
      changed = true;
    }
    for (const entry of shop.items)
      if (!catalogImages.includes(entry.image)) {
        entry.image = productImage(entry.name, entry.category);
        changed = true;
      }
  }
  for (const order of db.orders)
    if (Array.isArray(order.items))
      for (const entry of order.items)
        if (entry.image && !catalogImages.includes(entry.image)) {
          entry.image = productImage();
          changed = true;
        }
  if (!db.users.some((user) => user.role === "admin")) {
    // لا ننشئ حسابًا افتراضيًا دون بيانات تهيئة صالحة.
    if (!config.bootstrapAdminUsername || !config.bootstrapAdminPassword)
      throw new Error("Set BOOTSTRAP_ADMIN_USERNAME and BOOTSTRAP_ADMIN_PASSWORD to create the first admin.");
    db.users.push({
      id: crypto.randomUUID(),
      username: config.bootstrapAdminUsername,
      passwordHash: hashPassword(config.bootstrapAdminPassword),
      role: "admin",
    });
    changed = true;
  }
  return changed;
}

module.exports = { normalizeAndSeedDb };

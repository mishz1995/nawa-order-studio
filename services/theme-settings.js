/** التحقق من إعدادات الثيم والخطوط وربطها ببيانات المتاجر. */
module.exports = function createThemeSettings({ ThemeSystem, cleanText, safeImage, getDb }) {
  const maxFontBytes = 256 * 1024;
  const safeCustomFont = (raw) => {
    if (
      !raw ||
      typeof raw !== "object" ||
      !/^font-[a-f0-9]{12}$/.test(String(raw.id || "")) ||
      typeof raw.data !== "string" ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(raw.data)
    )
      return null;
    const bytes = Buffer.from(raw.data, "base64");
    if (
      !bytes.length ||
      bytes.length > maxFontBytes ||
      bytes.subarray(0, 4).toString("ascii") !== "wOF2"
    )
      return null;
    const name = cleanText(raw.name, 50);
    return name.length >= 2
      ? { id: raw.id, name, format: "woff2", bytes: bytes.length, data: raw.data }
      : null;
  };
  const customFontById = (id) =>
    getDb().settings?.customFonts?.find((font) => font.id === id) || null;
  const makeThemeRecord = (config) => ({
    draft: ThemeSystem.clone(config),
    published: ThemeSystem.clone(config),
    versions: [],
  });
  const makeThemeSystem = (themes = []) => ({
    version: 1,
    defaultThemeId: "stap-default",
    storeDefault: makeThemeRecord(ThemeSystem.DEFAULT_THEME),
    platform: makeThemeRecord({
      ...ThemeSystem.clone(ThemeSystem.DEFAULT_THEME),
      name: "Stap Platform Theme",
    }),
    themes,
  });
  const validThemeId = (id) =>
    id === "stap-default" ||
    id === "step-cream-wine" ||
    id === "step-midnight-blue" ||
    id === "step-sage-green" ||
    /^custom-[a-f0-9]{12}$/.test(String(id || "")) ||
    /^theme-[a-f0-9]{12}$/.test(String(id || ""));
  const fixedThemeById = (id) => ThemeSystem.FIXED_THEMES.find((theme) => theme.id === id) || null;
  const resolveFixedThemeId = (id) => (fixedThemeById(id) ? id : "stap-default");
  const publicThemeCatalog = () =>
    ThemeSystem.FIXED_THEMES.filter(({ id }) =>
      id !== "stap-default" || !getDb().settings.classicThemeRemoved,
    ).map(({ id, name, config }) => ({
      id,
      name,
      protected: true,
      isDefault: id === "stap-default",
      previewColors: themePreviewColors(config),
      assignedShops: getDb().shops.filter((shop) => resolveFixedThemeId(shop.theme) === id).length,
    }));
  function themePreviewColors(config) {
    const colors = config?.modes?.light?.colors || {};
    return [colors.background, colors.accent, colors.panel, colors.text]
      .filter((color) => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color))
      .slice(0, 4);
  }
  function safeThemeConfig(raw, partial = false) {
    return ThemeSystem.sanitizeConfig(
      raw,
      {
        cleanText,
        safeImage,
        fontExists: (id) => Boolean(customFontById(id)),
      },
      partial,
    );
  }
  function sanitizeThemeOverride(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const shaped = { ...raw, schemaVersion: 1 };
    const cleaned = safeThemeConfig(shaped, true);
    if (!cleaned) return null;
    delete cleaned.schemaVersion;
    delete cleaned.name;
    return cleaned;
  }
  function sanitizeShopThemeState(raw, previousTheme = "stap-default") {
    const value = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const cleanRevision = (revision) => {
      if (!revision || typeof revision !== "object" || !validThemeId(revision.themeId)) return null;
      const overrides = sanitizeThemeOverride(revision.overrides || {});
      return overrides ? { themeId: revision.themeId, overrides } : null;
    };
    const published = cleanRevision(value.published) || {
      themeId: validThemeId(previousTheme) ? previousTheme : "stap-default",
      overrides: {},
    };
    const draft = value.draft ? cleanRevision(value.draft) : null;
    const versions = Array.isArray(value.versions)
      ? value.versions
          .slice(-20)
          .map((item) => {
            const revision = cleanRevision(item?.revision);
            return revision && Number.isFinite(item?.createdAt)
              ? { revision, createdAt: item.createdAt }
              : null;
          })
          .filter(Boolean)
      : [];
    return { published, draft, versions };
  }
  function resolveThemeData(shop, target = "store") {
    const theme = fixedThemeById(resolveFixedThemeId(shop?.theme));
    return {
      defaultTheme: ThemeSystem.DEFAULT_THEME,
      assignedTheme: theme.config,
      overrides: sanitizeThemeOverride(shop?.themeOverrides || {}) || {},
      fonts: [],
      target,
    };
  }
  // المصادقة العامة ونقاط فحص صحة الخدمة
  // -----------------------------------------------------------------------------
  const isKnownTheme = (id) => Boolean(fixedThemeById(id));

  return {
    safeCustomFont,
    customFontById,
    makeThemeRecord,
    makeThemeSystem,
    validThemeId,
    fixedThemeById,
    resolveFixedThemeId,
    publicThemeCatalog,
    safeThemeConfig,
    sanitizeThemeOverride,
    sanitizeShopThemeState,
    resolveThemeData,
    isKnownTheme,
  };
};

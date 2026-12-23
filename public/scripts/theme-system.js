/**
 * نظام الثيمات المشترك بين الخادم والمتصفح.
 * يصدر الدوال عبر CommonJS للخادم، ويضعها على window/globalThis للواجهة.
 * هذا الملف هو المصدر المركزي للقيم الافتراضية والتحقق وتحويل الثيم إلى CSS.
 */
(function (root, factory) {
  const system = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = system;
  if (root) root.ThemeSystem = system;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const colors = {
    background: "#F5F2E9",
    backgroundSubtle: "#E0D2AF",
    text: "#321D20",
    textSecondary: "#42252B",
    muted: "#656064",
    accent: "#63363D",
    accentText: "#F5F2E9",
    card: "#F5F2E9",
    panel: "#42252B",
    panelText: "#F5F2E9",
    sidebar: "#191416",
    sidebarText: "#F5F2E9",
    sidebarActive: "#63363D",
    sidebarActiveText: "#F5F2E9",
    border: "#E0D2AF",
    success: "#237A45",
    warning: "#A65300",
    error: "#B42335",
    info: "#245DA8",
  };
  const darkColors = {
    background: "#191416",
    backgroundSubtle: "#321D20",
    text: "#F5F2E9",
    textSecondary: "#E0D2AF",
    muted: "#E0D2AF",
    accent: "#63363D",
    accentText: "#F5F2E9",
    card: "#42252B",
    panel: "#191416",
    panelText: "#F5F2E9",
    sidebar: "#191416",
    sidebarText: "#F5F2E9",
    sidebarActive: "#63363D",
    sidebarActiveText: "#F5F2E9",
    border: "#656064",
    success: "#75D99B",
    warning: "#FFB454",
    error: "#FF8290",
    info: "#8EC5FF",
  };
  // إعداد أساسي لكل عنصر في بطاقة العميل؛ القيم الجديدة لا تغيّر شكل النموذج 09 حتى يخصصها الأدمن.
  const customerCardElement = (zone, order, xPercent, yPercent) => ({
    visible: true,
    zone,
    order,
    widthPercent: 0,
    fontSize: 0,
    align: "start",
    marginTop: 0,
    padding: 0,
    radius: 0,
    textColor: "inherit",
    backgroundColor: "transparent",
    // مواضع نسبية من مركز العنصر، وتُستخدم فقط عند تفعيل صورة القالب.
    xPercent: xPercent ?? (zone === "status" ? 35 : 82),
    yPercent: yPercent ?? Math.min(92, 10 + (Number(order) - 1) * 14),
  });
  // يحفظ إعدادات كل عنصر في شاشة الطلبات بشكل مستقل عن بقية صفحات المتجر.
  const screenOrderElement = (order, textColor) => ({
    visible: true,
    order,
    widthPercent: 0,
    fontSize: 0,
    marginTop: 0,
    padding: 0,
    radius: 0,
    textColor,
    backgroundColor: "transparent",
  });
  const mode = (palette) => ({
    colors: {
      ...palette,
      selection: palette.accent,
      selectionText: palette.accentText,
      selectionShadow: palette.accent,
      borderShadow: "#000000",
    },
    typography: {
      bodyFont: "thmanyah-sans",
      headingFont: "thmanyah-serif-display",
      numberFont: "thmanyah-sans",
      bodySize: 16,
      headingSize: 28,
      bodyWeight: 400,
      headingWeight: 700,
      lineHeight: 1.55,
      letterSpacing: 0,
      textAlign: "start",
    },
    layout: {
      sidebarPosition: "right",
      sidebarWidth: 250,
      contentWidth: 1440,
      columns: 2,
      headerHeight: 68,
      sectionGap: 20,
      cardGap: 16,
      responsive: {
        tabletColumns: 2,
        mobileColumns: 1,
        tabletContentWidth: 1024,
        mobileContentWidth: 760,
      },
      showLogo: true,
      showStoreName: true,
      showPoweredBy: true,
      showSidebar: true,
      showSidebar: true,
    },
    components: {
      button: {
        radius: 10,
        height: 44,
        paddingX: 16,
        borderWidth: 1,
        fontSize: 14,
      },
      card: {
        radius: 14,
        padding: 18,
        borderWidth: 1,
        shadow: "soft",
        customerCardRadius: 24,
        customerCardPadding: 16,
        templateEnabled: false,
        templateImage: "",
        elements: {
          brand: customerCardElement("status", "1"),
          status: customerCardElement("status", "2"),
          progress: customerCardElement("status", "3"),
          notifications: customerCardElement("status", "4"),
          sound: customerCardElement("status", "5"),
          completion: customerCardElement("status", "6"),
          notificationButton: customerCardElement("status", "7", 35, 75),
          notificationHint: customerCardElement("status", "8", 35, 82),
          soundButton: customerCardElement("status", "9", 35, 88),
          soundHint: customerCardElement("status", "10", 35, 94),
          completionMark: customerCardElement("status", "11", 50, 38),
          completionTitle: customerCardElement("status", "12", 50, 54),
          reviewPrompt: customerCardElement("status", "13", 50, 68),
          reviewButton: customerCardElement("status", "14", 50, 82),
          orderNumber: customerCardElement("details", "1"),
          customerName: customerCardElement("details", "2"),
          logo: customerCardElement("details", "3"),
          divider: customerCardElement("details", "4"),
          item: customerCardElement("details", "5"),
          prepTime: customerCardElement("details", "6"),
        },
      },
      input: { radius: 9, height: 44, borderWidth: 1, fontSize: 14 },
      sidebar: {
        itemRadius: 9,
        itemHeight: 42,
        padding: 18,
        selectionShadowBlur: 0,
        selectionShadowOpacity: 25,
      },
      borders: {
        borderMode: "shadow",
        borderOpacity: 100,
        borderShadowBlur: 10,
        borderShadowOpacity: 10,
      },
      table: { rowHeight: 48, borderWidth: 1, density: "normal" },
      modal: {
        radius: 18,
        width: 640,
        surfaceOpacity: 88,
        backdropOpacity: 68,
        surfaceBlur: 18,
        backdropBlur: 14,
      },
      notification: { radius: 12, padding: 14 },
      orderStatus: { radius: 12, fontSize: 22, paddingX: 14, paddingY: 12 },
      screenOrder: {
        radius: 20,
        padding: 0,
        backgroundColor: palette.text,
        textColor: palette.card,
        elements: {
          label: screenOrderElement(1, palette.muted),
          number: screenOrderElement(2, palette.card),
          customer: screenOrderElement(3, palette.card),
          status: screenOrderElement(4, palette.card),
          qr: screenOrderElement(5, palette.card),
        },
      },
      progress: { markSize: 24, rowGap: 8, lineWidth: 2 },
      banner: { height: 420, radius: 24, overlay: 20, textAlign: "start" },
      qr: { size: 240, padding: 10, radius: 12, background: "#ffffff" },
    },
    visibility: {
      banner: true,
      bannerTitle: true,
      bannerCopy: true,
      screenBannerImage: true,
      screenBrand: true,
      screenFooter: true,
      screenOrderNumber: true,
      screenOrderCustomer: true,
      screenOrderLabel: true,
      screenOrderStatus: true,
      screenQr: true,
      storeCurrentOrders: true,
      storeCompletedOrders: true,
      storeQuickLinks: true,
      storeSubscription: true,
      adminStats: true,
      adminStoreList: true,
      adminHeaderDescription: true,
    },
    motion: {
      enabled: true,
      durationMs: 180,
      entry: "fade-up",
      status: "fade",
      qr: "fade",
    },
    assets: {
      logoLight: "/assets/stap/logo-light.svg",
      logoDark: "/assets/stap/logo-dark.svg",
      storeIcon: "",
      favicon: "/assets/stap/app-icon-light.svg",
      background: "",
      banner: "",
      cardBackground: "",
    },
  });
  const base = {
    schemaVersion: 1,
    name: "stap Default Theme",
    appearance: "system",
    modes: { light: mode(colors), dark: mode(darkColors) },
    surfaces: {},
    components: {},
  };
  // ثيم جاهز بألوان الكريمي والنبيذي، مع تباين أعلى للحقول والأزرار والبطاقات.
  const creamWineTheme = JSON.parse(JSON.stringify(base));
  creamWineTheme.name = "كريمي ونبيذي · Cream & Wine";
  creamWineTheme.modes.light.colors = {
    background: "#F2E8DA",
    backgroundSubtle: "#F2E8DA",
    text: "#191416",
    textSecondary: "#191416",
    muted: "#656064",
    accent: "#321D20",
    accentText: "#8EC5FF",
    card: "#F2E8DA",
    panel: "#42252B",
    panelText: "#F5F2E9",
    sidebar: "#321D20",
    sidebarText: "#F5F2E9",
    sidebarActive: "#42252B",
    sidebarActiveText: "#8EC5FF",
    border: "#656064",
    success: "#8FFFA2",
    warning: "#8EC5FF",
    error: "#42252B",
    info: "#191416",
  };
  creamWineTheme.modes.dark.colors = {
    background: "#191416",
    backgroundSubtle: "#321D20",
    text: "#F2E8DA",
    textSecondary: "#F2E8DA",
    muted: "#E0D2AF",
    accent: "#8EC5FF",
    accentText: "#191416",
    card: "#321D20",
    panel: "#42252B",
    panelText: "#F2E8DA",
    sidebar: "#191416",
    sidebarText: "#F2E8DA",
    sidebarActive: "#42252B",
    sidebarActiveText: "#8EC5FF",
    border: "#656064",
    success: "#8FFFA2",
    warning: "#8EC5FF",
    error: "#F2E8DA",
    info: "#8EC5FF",
  };
  for (const palette of Object.values(creamWineTheme.modes)) {
    palette.components.button.height = 46;
    palette.components.button.radius = 12;
    palette.components.button.fontSize = 14;
    palette.components.card.radius = 16;
    palette.components.card.borderWidth = 1;
    palette.components.card.shadow = "soft";
    palette.components.input.height = 46;
    palette.components.input.radius = 10;
    palette.components.input.borderWidth = 1.5;
    palette.components.table.rowHeight = 52;
    palette.components.sidebar.itemHeight = 44;
  }
  // يصنع لوحة ثابتة لكل نموذج؛ جميع الواجهات تستهلك هذه القيم نفسها.
  const presetConfig = (name, lightColors, darkColors) => {
    const config = JSON.parse(JSON.stringify(base));
    config.name = name;
    config.modes.light.colors = lightColors;
    config.modes.dark.colors = darkColors;
    for (const appearance of Object.values(config.modes)) {
      appearance.components.button.height = 46;
      appearance.components.button.radius = 12;
      appearance.components.card.radius = 16;
      appearance.components.card.borderWidth = 1;
      appearance.components.card.shadow = "soft";
      appearance.components.input.height = 46;
      appearance.components.input.radius = 10;
      appearance.components.input.borderWidth = 1.5;
      appearance.components.table.rowHeight = 52;
      appearance.components.sidebar.itemHeight = 44;
    }
    return config;
  };
  const navyTheme = presetConfig(
    "أزرق ليلي · Midnight Blue",
    {
      background: "#F3F5FA",
      backgroundSubtle: "#E5EAF3",
      text: "#182238",
      textSecondary: "#263653",
      muted: "#62708A",
      accent: "#213B68",
      accentText: "#F4F6FB",
      card: "#FFFFFF",
      panel: "#DFE8F5",
      panelText: "#182238",
      sidebar: "#182238",
      sidebarText: "#F4F6FB",
      sidebarActive: "#315990",
      sidebarActiveText: "#FFFFFF",
      border: "#AFBDD2",
      success: "#246B4D",
      warning: "#315990",
      error: "#8C3040",
      info: "#213B68",
    },
    {
      background: "#111927",
      backgroundSubtle: "#182238",
      text: "#F4F6FB",
      textSecondary: "#D5E1F5",
      muted: "#AFBDD2",
      accent: "#8EC5FF",
      accentText: "#111927",
      card: "#182238",
      panel: "#213B68",
      panelText: "#F4F6FB",
      sidebar: "#111927",
      sidebarText: "#F4F6FB",
      sidebarActive: "#213B68",
      sidebarActiveText: "#8EC5FF",
      border: "#62708A",
      success: "#8FFFA2",
      warning: "#8EC5FF",
      error: "#F4F6FB",
      info: "#8EC5FF",
    },
  );
  const sageTheme = presetConfig(
    "أخضر هادئ · Sage Green",
    {
      background: "#F3F6F0",
      backgroundSubtle: "#E6EDE3",
      text: "#1C2B20",
      textSecondary: "#304534",
      muted: "#5E6C62",
      accent: "#315B3A",
      accentText: "#F5F7F2",
      card: "#FFFFFF",
      panel: "#DFE9DD",
      panelText: "#1C2B20",
      sidebar: "#1C2B20",
      sidebarText: "#F5F7F2",
      sidebarActive: "#315B3A",
      sidebarActiveText: "#FFFFFF",
      border: "#A6B3A2",
      success: "#2F6B49",
      warning: "#8EC5FF",
      error: "#8A3840",
      info: "#315B3A",
    },
    {
      background: "#101812",
      backgroundSubtle: "#1C2B20",
      text: "#F1F5EE",
      textSecondary: "#D7E2D4",
      muted: "#B7C6B5",
      accent: "#9BC59D",
      accentText: "#142019",
      card: "#1C2B20",
      panel: "#29402E",
      panelText: "#F1F5EE",
      sidebar: "#101812",
      sidebarText: "#F1F5EE",
      sidebarActive: "#29402E",
      sidebarActiveText: "#B7D9BB",
      border: "#667A68",
      success: "#8FFFA2",
      warning: "#8EC5FF",
      error: "#F1F5EE",
      info: "#9BC59D",
    },
  );
  // تضيف الثيمات الجاهزة ألوان التحديد الموافقة للونها الأساسي.
  for (const theme of [creamWineTheme, navyTheme, sageTheme]) {
    for (const [modeName, appearance] of Object.entries(theme.modes)) {
      const palette = appearance.colors;
      for (const key of ["success", "warning", "error", "info"])
        palette[key] = (modeName === "dark" ? darkColors : colors)[key];
      palette.selection ??= palette.accent;
      palette.selectionText ??= palette.accentText;
      palette.selectionShadow ??= palette.accent;
      palette.borderShadow ??= "#000000";
    }
  }
  // أزرار الإدارة الصغيرة لها ألوان مستقلة عن اختيار القائمة الجانبية.
  for (const theme of [base, creamWineTheme, navyTheme, sageTheme]) {
    for (const appearance of Object.values(theme.modes)) {
      const palette = appearance.colors;
      palette.actionBackground ??= palette.card;
      palette.actionText ??= palette.textSecondary;
      palette.actionBorder ??= palette.border;
      palette.actionHoverBackground ??= palette.backgroundSubtle;
      palette.actionHoverText ??= palette.text;
    }
  }
  const deepFreeze = (value) => {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
      Object.values(value).forEach(deepFreeze);
      Object.freeze(value);
    }
    return value;
  };
  const FIXED_THEMES = deepFreeze([
    { id: "stap-default", name: "ستيب كلاسيك · Stap Classic", config: base },
    { id: "step-cream-wine", name: creamWineTheme.name, config: creamWineTheme },
    { id: "step-midnight-blue", name: navyTheme.name, config: navyTheme },
    { id: "step-sage-green", name: sageTheme.name, config: sageTheme },
  ]);
  const SURFACES = [
    ["dashboard", "لوحة المتجر"],
    ["orders", "إدارة الطلبات"],
    ["menu", "قائمة الأصناف"],
    ["design", "تصميم المتجر"],
    ["chats", "المحادثات"],
    ["settings", "الإعدادات"],
    ["login", "تسجيل الدخول"],
    ["customerCard", "بطاقة العميل"],
    ["signage", "شاشة البانر وQR"],
  ];
  const COMPONENTS = [
    ["button", "الأزرار"],
    ["card", "البطاقات"],
    ["input", "حقول الإدخال"],
    ["sidebar", "القائمة الجانبية"],
    ["borders", "حدود العناصر وظلالها"],
    ["table", "الجداول"],
    ["modal", "النوافذ"],
    ["notification", "التنبيهات"],
    ["orderStatus", "حالة الطلب"],
    ["screenOrder", "عناصر شاشة الطلبات"],
    ["progress", "مؤشر التقدم"],
    ["banner", "البانر"],
    ["qr", "رمز QR"],
  ];
  const enumValues = {
    appearance: ["light", "dark", "system"],
    sidebarPosition: ["right", "left", "bottom"],
    textAlign: ["start", "center", "end"],
    zone: ["status", "details"],
    order: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14"],
    align: ["start", "center", "end"],
    shadow: ["none", "soft", "medium"],
    borderMode: ["line", "shadow", "both"],
    density: ["compact", "normal", "comfortable"],
    entry: ["none", "fade", "fade-up", "slide"],
    status: ["none", "fade", "slide"],
    qr: ["none", "fade", "scale"],
  };
  const numericLimits = {
    xPercent: [0, 100],
    yPercent: [0, 100],
    bodySize: [12, 24],
    headingSize: [16, 56],
    bodyWeight: [300, 900],
    headingWeight: [300, 900],
    lineHeight: [1, 2.2],
    letterSpacing: [-2, 4],
    sidebarWidth: [180, 360],
    contentWidth: [320, 1920],
    columns: [1, 4],
    tabletColumns: [1, 4],
    mobileColumns: [1, 2],
    tabletContentWidth: [320, 1400],
    mobileContentWidth: [320, 900],
    headerHeight: [44, 100],
    sectionGap: [8, 64],
    cardGap: [4, 48],
    radius: [0, 32],
    customerCardRadius: [0, 48],
    customerCardPadding: [0, 56],
    height: [28, 80],
    paddingX: [0, 40],
    paddingY: [0, 40],
    padding: [0, 56],
    borderWidth: [0, 4],
    fontSize: [10, 40],
    itemRadius: [0, 24],
    itemHeight: [28, 64],
    rowHeight: [30, 80],
    width: [280, 960],
    surfaceOpacity: [20, 100],
    backdropOpacity: [0, 95],
    surfaceBlur: [0, 36],
    backdropBlur: [0, 36],
    markSize: [12, 40],
    rowGap: [0, 28],
    lineWidth: [1, 6],
    overlay: [0, 90],
    size: [96, 512],
    durationMs: [0, 1500],
    paddingXDesktop: [0, 64],
    widthPercent: [0, 100],
    marginTop: [0, 64],
    selectionShadowBlur: [0, 40],
    selectionShadowOpacity: [0, 100],
    borderOpacity: [0, 100],
    borderShadowBlur: [0, 40],
    borderShadowOpacity: [0, 100],
  };
  const fonts = [
    "system",
    "sans",
    "serif",
    "rounded",
    "mono",
    "thmanyah-sans",
    "thmanyah-serif-display",
    "thmanyah-serif-text",
  ];
  const plainObject = (value) =>
    Boolean(value && typeof value === "object" && !Array.isArray(value));
  const clone = (value) => JSON.parse(JSON.stringify(value));

  function merge(...objects) {
    const result = {};
    for (const source of objects) {
      if (!plainObject(source)) continue;
      for (const [key, value] of Object.entries(source)) {
        result[key] =
          plainObject(value) && plainObject(result[key])
            ? merge(result[key], value)
            : plainObject(value)
              ? merge({}, value)
              : value;
      }
    }
    return result;
  }

  // يقبل القيم الآمنة فقط ويعيد القيم الخارجة عن النطاق إلى مرجع موثوق.
  function sanitizeNode(raw, reference, path, options, partial) {
    if (plainObject(reference)) {
      if (!plainObject(raw)) return partial ? {} : clone(reference);
      const out = {};
      for (const [key, value] of Object.entries(reference)) {
        if (!Object.hasOwn(raw, key)) {
          if (!partial) out[key] = clone(value);
          continue;
        }
        const clean = sanitizeNode(
          raw[key],
          value,
          path ? `${path}.${key}` : key,
          options,
          partial,
        );
        if (clean === null) return null;
        if (!(partial && plainObject(clean) && !Object.keys(clean).length)) out[key] = clean;
      }
      return out;
    }
    if (typeof reference === "boolean") return typeof raw === "boolean" ? raw : null;
    if (typeof reference === "number") {
      const value = Number(raw),
        field = path.split(".").at(-1),
        limits = /(?:^|\.)components\.(?:[^.]+\.)?banner\.(?:light\.|dark\.)?height$/.test(path)
          ? [120, 1200]
          : /(?:^|\.)components\.(?:[^.]+\.)?card\.(?:light\.|dark\.)?elements\.[^.]+\.fontSize$/.test(
                path,
              )
            ? [0, 48]
            : /(?:^|\.)components\.[^.]+\.screenOrder\.(?:light\.|dark\.)?elements\.[^.]+\.fontSize$/.test(
                  path,
                )
              ? [0, 96]
              : numericLimits[field] || [0, 100];
      return Number.isFinite(value) && value >= limits[0] && value <= limits[1] ? value : null;
    }
    if (typeof reference === "string") {
      const field = path.split(".").at(-1);
      if (
        path.includes(".colors.") ||
        /(?:^|\.)components\.(?:[^.]+\.)?qr\.(?:light\.|dark\.)?background$/.test(path) ||
        /(?:^|\.)components\.(?:[^.]+\.)?(?:card|screenOrder)\.(?:light\.|dark\.)?elements\.[^.]+\.(textColor|backgroundColor)$/.test(
          path,
        ) ||
        /(?:^|\.)components\.[^.]+\.screenOrder\.(?:light\.|dark\.)?(backgroundColor|textColor)$/.test(
          path,
        )
      )
        if (raw === "inherit" || raw === "transparent") return raw;
        else
          return typeof raw === "string" && /^#[0-9a-f]{6}$/i.test(raw) ? raw.toLowerCase() : null;
      if (/\.assets\./.test(`.${path}`))
        return raw === ""
          ? ""
          : /^\/assets\/stap\/[a-z0-9-]+\.svg$/.test(raw)
            ? raw
            : typeof options.safeImage === "function"
              ? options.safeImage(raw) || null
              : null;
      if (/\.components\.card\.templateImage$/.test(path))
        return raw === ""
          ? ""
          : typeof options.safeImage === "function"
            ? options.safeImage(raw) || null
            : null;
      if (field === "bodyFont" || field === "headingFont" || field === "numberFont") {
        if (typeof raw !== "string" || !(fonts.includes(raw) || options.fontExists?.(raw)))
          return null;
        return raw;
      }
      if (enumValues[field]) return enumValues[field].includes(raw) ? raw : null;
      const clean =
        typeof options.cleanText === "function"
          ? options.cleanText(raw, 60)
          : String(raw || "")
              .trim()
              .slice(0, 60);
      return clean;
    }
    return null;
  }

  /** ينظف إعداد ثيم كاملًا أو مسودة جزئية قبل حفظها. */
  function sanitizeConfig(raw, options = {}, partial = false) {
    if (!plainObject(raw)) return null;
    const reference = { ...base, surfaces: {}, components: {} };
    const input = { ...raw, surfaces: {}, components: {} };
    const result = sanitizeNode(input, reference, "", options, partial);
    if (!result) return null;
    result.surfaces = {};
    if (plainObject(raw.surfaces))
      for (const [surface, layer] of Object.entries(raw.surfaces)) {
        if (!SURFACES.some(([id]) => id === surface) || !plainObject(layer)) return null;
        const cleanLayer = {};
        for (const modeName of ["light", "dark"])
          if (Object.hasOwn(layer, modeName)) {
            const cleanMode = sanitizeNode(
              layer[modeName],
              base.modes[modeName],
              `surfaces.${surface}.${modeName}`,
              options,
              true,
            );
            if (!cleanMode) return null;
            cleanLayer[modeName] = cleanMode;
          }
        result.surfaces[surface] = cleanLayer;
      }
    result.components = {};
    if (plainObject(raw.components))
      for (const [surface, componentLayers] of Object.entries(raw.components)) {
        if (!SURFACES.some(([id]) => id === surface) || !plainObject(componentLayers)) return null;
        result.components[surface] = {};
        for (const [component, layer] of Object.entries(componentLayers)) {
          if (!COMPONENTS.some(([id]) => id === component) || !plainObject(layer)) return null;
          const cleanLayer = {};
          for (const modeName of ["light", "dark"])
            if (Object.hasOwn(layer, modeName)) {
              const cleanMode = sanitizeNode(
                layer[modeName],
                base.modes[modeName].components[component],
                `components.${component}.${modeName}`,
                options,
                true,
              );
              if (!cleanMode) return null;
              cleanLayer[modeName] = cleanMode;
            }
          result.components[surface][component] = cleanLayer;
        }
      }
    if (result.name !== undefined && result.name.length < 2) return null;
    if (!partial && result.schemaVersion !== 1) return null;
    const bytes = BufferSize(JSON.stringify(result));
    if (bytes > 4_000_000) return null;
    return result;
  }
  function BufferSize(text) {
    return typeof TextEncoder !== "undefined"
      ? new TextEncoder().encode(text).length
      : text.length * 2;
  }

  /** يجمع الافتراضي مع إعدادات السطح والمكونات ووضع الألوان المطلوب. */
  function resolve(
    defaultConfig,
    assignedConfig,
    storeOverrides,
    surface,
    component,
    modeName = "light",
  ) {
    const modeKey = modeName === "dark" ? "dark" : "light";
    const root = merge(
      defaultConfig?.modes?.[modeKey] || base.modes[modeKey],
      assignedConfig?.modes?.[modeKey] || {},
    );
    const global = storeOverrides?.modes?.[modeKey] || {};
    const presetSurface = assignedConfig?.surfaces?.[surface]?.[modeKey] || {};
    const shopSurface = storeOverrides?.surfaces?.[surface]?.[modeKey] || {};
    const presetComponent = assignedConfig?.components?.[surface]?.[component]?.[modeKey] || {};
    const shopComponent = storeOverrides?.components?.[surface]?.[component]?.[modeKey] || {};
    const resolved = merge(root, global, presetSurface, shopSurface);
    if (component)
      resolved.components[component] = merge(
        resolved.components?.[component] || {},
        presetComponent,
        shopComponent,
      );
    return resolved;
  }

  /** يحافظ على لون النص المختار ما دام مقروءًا فوق خلفية لوحة البطاقة. */
  function readablePanelText(background, foreground) {
    const luminance = (hex) => {
      if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return null;
      const channels = [1, 3, 5].map((index) => {
        const value = parseInt(hex.slice(index, index + 2), 16) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    };
    const bg = luminance(background), fg = luminance(foreground);
    if (bg === null || fg === null) return foreground;
    const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (contrast(bg, fg) >= 4.5) return foreground;
    return contrast(bg, 0) >= contrast(bg, 1) ? "#000000" : "#FFFFFF";
  }

  /** يطبق القيم الناتجة كمتغيرات CSS على العنصر المحدد فقط. */
  function setCssVariables(target, values, modeName) {
    const colors = values?.colors || {},
      type = values?.typography || {},
      layout = values?.layout || {},
      components = values?.components || {},
      motion = values?.motion || {},
      assets = values?.assets || {};
    const button = components.button || {},
      card = components.card || {},
      input = components.input || {},
      sidebar = components.sidebar || {},
      table = components.table || {},
      modal = components.modal || {},
      status = components.orderStatus || {},
      progress = components.progress || {},
      banner = components.banner || {},
      qr = components.qr || {},
      borders = components.borders || {};
    const fontStack = (id) => {
      if (id === "thmanyah-sans") return '"Thmanyah Sans", system-ui, sans-serif';
      if (id === "thmanyah-serif-display") return '"Thmanyah Serif Display", Georgia, serif';
      if (id === "thmanyah-serif-text") return '"Thmanyah Serif Text", Georgia, serif';
      if (/^font-[a-f0-9]{12}$/.test(id || "")) return `"${id}", system-ui, sans-serif`;
      return (
        {
          sans: 'Arial, "Segoe UI", sans-serif',
          serif: 'Georgia, "Times New Roman", serif',
          rounded: '"Trebuchet MS", Arial, sans-serif',
          mono: "ui-monospace, Consolas, monospace",
        }[id] || 'system-ui, "Segoe UI", Tahoma, sans-serif'
      );
    };
    const variables = {
      "--color-paper": colors.background,
      "--color-paper-2": colors.backgroundSubtle,
      "--color-paper-3": colors.card,
      "--color-ink": colors.text,
      "--color-ink-2": colors.textSecondary,
      "--color-text": colors.text,
      "--color-muted": colors.muted,
      "--color-rule": `color-mix(in srgb, ${colors.border} ${borders.borderMode === "shadow" ? 0 : (borders.borderOpacity ?? 100)}%, transparent)`,
      "--theme-border-shadow": `0 3px ${borders.borderShadowBlur ?? 10}px color-mix(in srgb, ${colors.borderShadow || "#000000"} ${borders.borderMode === "line" ? 0 : (borders.borderShadowOpacity ?? 10)}%, transparent)`,
      "--color-rule-2": colors.border,
      "--color-accent": colors.accent,
      "--color-sidebar-active": colors.sidebarActive || colors.accent,
      "--color-sidebar-active-text": colors.sidebarActiveText || colors.accentText,
      "--color-sidebar": colors.sidebar,
      "--color-sidebar-text": colors.sidebarText,
      "--color-action-bg": colors.actionBackground || colors.card,
      "--color-action-text": colors.actionText || colors.textSecondary,
      "--color-action-border": colors.actionBorder || colors.border,
      "--color-action-hover-bg": colors.actionHoverBackground || colors.backgroundSubtle,
      "--color-action-hover-text": colors.actionHoverText || colors.text,
      "--color-accent-ink": colors.accentText,
      "--color-accent-2": colors.accent,
      "--color-focus": colors.accent,
      "--color-selection": colors.selection || colors.accent,
      "--color-selection-text": colors.selectionText || colors.accentText,
      "--selection-shadow": `0 0 ${sidebar.selectionShadowBlur || 0}px color-mix(in srgb, ${colors.selectionShadow || colors.accent} ${sidebar.selectionShadowOpacity ?? 25}%, transparent)`,
      "--color-cotton": colors.card,
      "--color-desk": colors.backgroundSubtle,
      "--color-board": colors.panel,
      "--color-board-type": colors.panelText,
      "--color-ticket-wine": colors.panel,
      "--color-ticket-cream": colors.panelText,
      "--color-ticket-side": colors.backgroundSubtle,
      "--color-ticket-wine-type": colors.text,
      "--customer-card-surface": colors.card,
      "--customer-card-text": colors.text,
      "--customer-card-accent": colors.accent,
      "--customer-card-border": "var(--color-rule)",
      "--customer-card-panel": colors.panel,
      "--customer-card-panel-text": readablePanelText(colors.panel, colors.panelText),
      "--color-success": colors.success,
      "--color-warning": colors.warning,
      "--color-error": colors.error,
      "--color-info": colors.info,
      "--store-bg": colors.background,
      "--store-ink": colors.text,
      "--store-accent": colors.accent,
      "--store-card": colors.card,
      "--color-ref-171914": colors.sidebar,
      "--color-ref-161810": colors.accentText,
      "--color-ref-292b24": colors.sidebarActive || colors.accent,
      "--color-ref-2d3028": `color-mix(in srgb, ${colors.sidebarText} 20%, ${colors.sidebar})`,
      "--color-ref-fff": colors.card,
      "--color-ref-f6f6f3": colors.background,
      "--color-ref-f8f9f6": colors.backgroundSubtle,
      "--color-ref-e7eadf": colors.backgroundSubtle,
      "--color-ref-edf0e7": colors.backgroundSubtle,
      "--color-ref-eef4e8": colors.backgroundSubtle,
      "--color-ref-e4e6de": colors.border,
      "--color-ref-eff0eb": colors.border,
      "--color-ref-aaada4": colors.sidebarText,
      "--color-ref-96998f": colors.muted,
      "--color-ref-7f8278": colors.muted,
      "--color-ref-303229": colors.text,
      "--color-ref-33362d": colors.accent,
      "--color-ref-c7f36a": colors.accent,
      "--color-ref-fff1ee": `color-mix(in srgb, ${colors.error} 16%, ${colors.card})`,
      "--ink": colors.text,
      "--lime": colors.accent,
      "--line": colors.border,
      "--muted": colors.muted,
      "--color-ref-141414": colors.sidebar,
      "--color-ref-141511": colors.text,
      "--color-ref-151612": colors.text,
      "--color-ref-181a14": colors.text,
      "--color-ref-1b1c18": colors.textSecondary,
      "--color-ref-20221c": colors.backgroundSubtle,
      "--color-ref-222": colors.text,
      "--color-ref-263323": colors.text,
      "--color-ref-314c21": colors.accent,
      "--color-ref-354326": colors.accent,
      "--color-ref-48672d": colors.accent,
      "--color-ref-496431": colors.success,
      "--color-ref-536b3d": colors.accent,
      "--color-ref-55574f": colors.textSecondary,
      "--color-ref-58634b": colors.textSecondary,
      "--color-ref-59753c": colors.accent,
      "--color-ref-607347": colors.accent,
      "--color-ref-667d50": colors.accent,
      "--color-ref-697d51": colors.accent,
      "--color-ref-6c8552": colors.accent,
      "--color-ref-70736a": colors.muted,
      "--color-ref-777": colors.muted,
      "--color-ref-797b73": colors.muted,
      "--color-ref-7a7b75": colors.muted,
      "--color-ref-7e8177": colors.muted,
      "--color-ref-82847c": colors.muted,
      "--color-ref-82916d": colors.accent,
      "--color-ref-85877e": colors.muted,
      "--color-ref-85877f": colors.muted,
      "--color-ref-858980": colors.muted,
      "--color-ref-8a8c84": colors.muted,
      "--color-ref-8a8c85": colors.muted,
      "--color-ref-94bc5e": colors.accent,
      "--color-ref-95978e": colors.muted,
      "--color-ref-9a9c95": colors.muted,
      "--color-ref-9cb883": colors.success,
      "--color-ref-9d6b21": colors.warning,
      "--color-ref-9fa297": colors.muted,
      "--color-ref-a9cd91": colors.accent,
      "--color-ref-aeb3a6": colors.muted,
      "--color-ref-ac4132": colors.error,
      "--color-ref-ae3527": colors.error,
      "--color-ref-b3372b": colors.error,
      "--color-ref-c0c2bb": colors.border,
      "--color-ref-c5c7be": colors.border,
      "--color-ref-cbd3bf": colors.border,
      "--color-ref-e6e7e1": colors.border,
      "--color-ref-e7eadd": colors.backgroundSubtle,
      "--color-ref-e8e9e2": colors.backgroundSubtle,
      "--color-ref-ecede8": colors.backgroundSubtle,
      "--color-ref-eceee6": colors.backgroundSubtle,
      "--color-ref-eceee7": colors.backgroundSubtle,
      "--color-ref-edf5df": colors.backgroundSubtle,
      "--color-ref-f0f1ec": colors.backgroundSubtle,
      "--color-ref-f0f2eb": colors.backgroundSubtle,
      "--color-ref-f0f3eb": colors.backgroundSubtle,
      "--color-ref-f1f2ed": colors.backgroundSubtle,
      "--color-ref-f2f2ef": colors.backgroundSubtle,
      "--color-ref-f2f3ee": colors.backgroundSubtle,
      "--color-ref-f3f1ec": colors.backgroundSubtle,
      "--color-ref-f3f2ed": colors.backgroundSubtle,
      "--color-ref-f3f4ef": colors.backgroundSubtle,
      "--color-ref-f3f5ed": colors.backgroundSubtle,
      "--color-ref-f4f5ef": colors.backgroundSubtle,
      "--color-ref-f5f6f1": colors.backgroundSubtle,
      "--color-ref-f5f6f2": colors.backgroundSubtle,
      "--color-ref-f7f7f4": colors.backgroundSubtle,
      "--color-ref-f7f8f3": colors.backgroundSubtle,
      "--color-ref-f8faf4": colors.backgroundSubtle,
      "--color-ref-fff2df": `color-mix(in srgb, ${colors.warning} 18%, ${colors.card})`,
      "--color-ref-e74531": colors.error,
      "--color-ref-fff1ee": `color-mix(in srgb, ${colors.error} 15%, ${colors.card})`,
      "--color-ref-1719148c": `color-mix(in srgb, ${colors.sidebar} 80%, transparent)`,
      "--color-ref-1d21100a": `color-mix(in srgb, ${colors.text} 7%, transparent)`,
      "--color-ref-ffffff16": `color-mix(in srgb, ${colors.sidebarText} 9%, transparent)`,
      "--color-ref-ffffff17": `color-mix(in srgb, ${colors.sidebarText} 9%, transparent)`,
      "--color-ref-ffffff1c": `color-mix(in srgb, ${colors.sidebarText} 11%, transparent)`,
      "--color-ref-ffffff25": `color-mix(in srgb, ${colors.sidebarText} 15%, transparent)`,
      "--color-ref-ffffff6b": `color-mix(in srgb, ${colors.sidebarText} 42%, transparent)`,
      "--color-ref-ffffffaa": `color-mix(in srgb, ${colors.sidebarText} 67%, transparent)`,
      "--font-body": fontStack(type.bodyFont),
      "--font-display": fontStack(type.headingFont),
      "--font-numbers": fontStack(type.numberFont),
      "--theme-body-size": `${type.bodySize}px`,
      "--theme-heading-size": `${type.headingSize}px`,
      "--theme-body-weight": type.bodyWeight,
      "--theme-heading-weight": type.headingWeight,
      "--theme-line-height": type.lineHeight,
      "--theme-letter-spacing": `${type.letterSpacing}px`,
      "--layout-sidebar-width": `${layout.sidebarWidth}px`,
      "--layout-content-width": `${layout.contentWidth}px`,
      "--layout-header-height": `${layout.headerHeight}px`,
      "--layout-section-gap": `${layout.sectionGap}px`,
      "--layout-columns": layout.columns,
      "--layout-columns": layout.columns,
      "--layout-header-height": `${layout.headerHeight}px`,
      "--layout-section-gap": `${layout.sectionGap}px`,
      "--layout-card-gap": `${layout.cardGap}px`,
      "--layout-tablet-columns": layout.responsive?.tabletColumns,
      "--layout-mobile-columns": layout.responsive?.mobileColumns,
      "--layout-tablet-content-width": `${layout.responsive?.tabletContentWidth ?? layout.contentWidth}px`,
      "--layout-mobile-content-width": `${layout.responsive?.mobileContentWidth ?? layout.contentWidth}px`,
      "--component-button-radius": `${button.radius}px`,
      "--component-button-height": `${button.height}px`,
      "--component-button-padding-x": `${button.paddingX}px`,
      "--component-button-border": `${button.borderWidth}px`,
      "--component-button-font-size": `${button.fontSize}px`,
      "--component-card-radius": `${card.radius}px`,
      "--component-card-padding": `${card.padding}px`,
      "--component-card-border": `${card.borderWidth}px`,
      "--customer-card-radius": `${card.customerCardRadius ?? 24}px`,
      "--customer-card-content-padding": `${card.customerCardPadding ?? 16}px`,
      "--customer-card-shadow":
        card.shadow === "none" ? "0%" : card.shadow === "medium" ? "16%" : "10%",
      "--component-input-radius": `${input.radius}px`,
      "--component-input-height": `${input.height}px`,
      "--component-input-border": `${input.borderWidth}px`,
      "--component-input-font-size": `${input.fontSize}px`,
      "--component-sidebar-item-radius": `${sidebar.itemRadius}px`,
      "--component-sidebar-item-height": `${sidebar.itemHeight}px`,
      "--component-sidebar-padding": `${sidebar.padding}px`,
      "--component-table-row-height": `${table.rowHeight}px`,
      "--component-table-border": `${table.borderWidth}px`,
      "--component-table-density": table.density,
      "--component-modal-radius": `${modal.radius}px`,
      "--component-modal-width": `${modal.width}px`,
      "--component-modal-opacity": `${modal.surfaceOpacity}%`,
      "--component-modal-backdrop-opacity": `${modal.backdropOpacity}%`,
      "--component-modal-blur": `${modal.surfaceBlur}px`,
      "--component-modal-backdrop-blur": `${modal.backdropBlur}px`,
      "--component-notification-radius": `${(components.notification || {}).radius}px`,
      "--component-notification-padding": `${(components.notification || {}).padding}px`,
      "--component-status-radius": `${status.radius}px`,
      "--component-status-font-size": `${status.fontSize}px`,
      "--component-status-padding-x": `${status.paddingX}px`,
      "--component-status-padding-y": `${status.paddingY}px`,
      "--screen-order-radius": `${components.screenOrder?.radius ?? 20}px`,
      "--screen-order-padding": `${components.screenOrder?.padding ?? 0}px`,
      // شاشة العرض تتبع لوحة الثيم ونصها في الوجهة الحالية.
      "--screen-order-background": colors.panel,
      "--screen-order-text": readablePanelText(colors.panel, colors.panelText),
      "--component-progress-mark-size": `${progress.markSize}px`,
      "--component-progress-row-gap": `${progress.rowGap}px`,
      "--component-progress-line-width": `${progress.lineWidth}px`,
      "--component-banner-height": `${banner.height}px`,
      "--component-banner-radius": `${banner.radius}px`,
      "--component-banner-overlay": `${banner.overlay}%`,
      "--component-banner-text-align": banner.textAlign,
      "--component-qr-size": `${qr.size}px`,
      "--component-qr-padding": `${qr.padding}px`,
      "--component-qr-radius": `${qr.radius}px`,
      "--component-qr-background": qr.background,
      "--color-cotton": colors.card,
      "--color-desk": colors.backgroundSubtle,
      "--color-board": colors.panel,
      "--color-board-type": colors.panelText,
      "--color-ticket-wine": colors.panel,
      "--color-ticket-cream": colors.panelText,
      "--color-ticket-side": colors.backgroundSubtle,
      "--color-ticket-wine-type": colors.text,
      "--customer-card-surface": colors.card,
      "--customer-card-text": colors.text,
      "--customer-card-accent": colors.accent,
      "--customer-card-border": colors.border,
      "--customer-card-panel": colors.panel,
      "--theme-motion-duration": `${motion.enabled ? motion.durationMs : 0}ms`,
      "--theme-shadow":
        card.shadow === "none"
          ? "none"
          : card.shadow === "medium"
            ? "0 12px 28px rgb(20 24 18 / .12)"
            : "0 4px 14px rgb(20 24 18 / .07)",
      "--theme-card-shadow-layer":
        card.shadow === "none"
          ? "0 0 0 transparent"
          : card.shadow === "medium"
            ? "0 12px 28px rgb(20 24 18 / .12)"
            : "0 4px 14px rgb(20 24 18 / .07)",
      "--theme-background-image": assets.background ? `url("${assets.background}")` : "none",
      "--theme-banner-image": assets.banner ? `url("${assets.banner}")` : "none",
      "--theme-card-background": assets.cardBackground ? `url("${assets.cardBackground}")` : "none",
    };
    variables["--theme-logo-light"] = assets.logoLight ? `url("${assets.logoLight}")` : "none";
    variables["--theme-logo-dark"] = assets.logoDark ? `url("${assets.logoDark}")` : "none";
    variables["--theme-store-icon"] = assets.storeIcon ? `url("${assets.storeIcon}")` : "none";
    target.dataset.themeMode = modeName;
    target.dataset.borderMode = borders.borderMode || "line";
    target.dataset.sidebarPosition = layout.sidebarPosition;
    target.dataset.showLogo = String(layout.showLogo);
    target.dataset.showStoreName = String(layout.showStoreName);
    target.dataset.showPoweredBy = String(layout.showPoweredBy);
    target.dataset.showSidebar = String(layout.showSidebar !== false);
    for (const [key, value] of Object.entries(values.visibility || {}))
      target.dataset[`show${key[0].toUpperCase()}${key.slice(1)}`] = String(value !== false);
    target.dataset.showSidebar = String(layout.showSidebar !== false);
    target.dataset.themeMotion = String(Boolean(motion.enabled));
    target.style.setProperty("--theme-text-align", type.textAlign || "start");
    for (const [key, value] of Object.entries(variables))
      if (value !== undefined && value !== null) target.style.setProperty(key, value);
    target.style.colorScheme = modeName;
    applyCustomerCardLayout(target, card);
    applyScreenOrderLayout(target, components.screenOrder || {});
  }

  /** يطبّق ترتيب وإظهار وأبعاد عناصر بطاقة الطلب المعروضة على شاشة المتجر. */
  function applyScreenOrderLayout(target, config = {}) {
    if (!target?.querySelector) return;
    const panel = target.querySelector("#screenOrder");
    if (!panel) return;
    panel.style.borderRadius = `${config.radius ?? 20}px`;
    panel.style.padding = `${config.padding ?? 0}px`;
    const elements = config.elements || {};
    let firstContentOrder = Number.POSITIVE_INFINITY;
    for (const node of panel.querySelectorAll("[data-screen-order-element]")) {
      const id = node.dataset.screenOrderElement;
      const settings = elements[id];
      if (!settings) continue;
      node.style.display = settings.visible === false ? "none" : "";
      node.style.order = String(settings.order ?? 1);
      node.style.width = settings.widthPercent ? `${settings.widthPercent}%` : "";
      node.style.fontSize = settings.fontSize ? `${settings.fontSize}px` : "";
      node.style.marginTop = settings.marginTop ? `${settings.marginTop}px` : "";
      node.style.padding = settings.padding ? `${settings.padding}px` : "";
      node.style.borderRadius = settings.radius ? `${settings.radius}px` : "";
      // الألوان ترث لوحة الثيم حتى لا تحجب القيم القديمة ألوان المتجر.
      node.style.color = "";
      node.style.backgroundColor = "";
      if (id !== "qr") firstContentOrder = Math.min(firstContentOrder, Number(settings.order ?? 1));
    }
    const content = panel.querySelector(".screen-order-content"),
      qr = panel.querySelector('[data-screen-order-element="qr"]');
    if (content && Number.isFinite(firstContentOrder))
      content.style.order = String(firstContentOrder);
    if (qr) qr.style.order = String(elements.qr?.order ?? 5);
  }

  /** يرتب عناصر بطاقة العميل حسب إعدادات المتجر دون تغيير بيانات الطلب. */
  function applyCustomerCardLayout(target, cardConfig = {}) {
    if (!target?.querySelector) return;
    const layoutRoot = target.matches?.("[data-card-layout-root]")
      ? target
      : target.querySelector("[data-card-layout-root]");
    if (!layoutRoot) return;
    const elements = cardConfig.elements || {};
    layoutRoot.classList.toggle(
      "customer-ticket--template",
      cardConfig.templateEnabled === true && Boolean(cardConfig.templateImage),
    );
    layoutRoot.style.backgroundImage =
      cardConfig.templateEnabled && cardConfig.templateImage
        ? `url("${cardConfig.templateImage}")`
        : "";
    layoutRoot.dataset.cardCompletionZone =
      elements.completion?.zone === "details" ? "details" : "status";
    const independentButtonElements = new Set([
      "notificationButton",
      "notificationHint",
      "soundButton",
      "soundHint",
      "completionMark",
      "completionTitle",
      "reviewPrompt",
      "reviewButton",
    ]);
    for (const node of layoutRoot.querySelectorAll("[data-card-element]")) {
      const elementId = node.dataset.cardElement,
        settings = elements[elementId];
      if (!settings) continue;
      node.classList.toggle("card-element-hidden", settings.visible === false);
      node.style.width = settings.widthPercent ? `${settings.widthPercent}%` : "";
      node.style.fontSize = settings.fontSize ? `${settings.fontSize}px` : "";
      node.style.textAlign = settings.align || "";
      node.style.marginTop = settings.marginTop ? `${settings.marginTop}px` : "";
      node.style.padding = settings.padding ? `${settings.padding}px` : "";
      node.style.borderRadius = settings.radius ? `${settings.radius}px` : "";
      node.style.color =
        settings.textColor && settings.textColor !== "inherit" ? settings.textColor : "";
      node.style.backgroundColor =
        settings.backgroundColor && settings.backgroundColor !== "transparent"
          ? settings.backgroundColor
          : "";
      if (
        independentButtonElements.has(elementId) &&
        !(cardConfig.templateEnabled && cardConfig.templateImage)
      )
        continue;
      const zone = settings.zone === "status" ? "status" : "details";
      const zoneNode = layoutRoot.querySelector(`[data-card-zone="${zone}"]`);
      if (
        !(cardConfig.templateEnabled && cardConfig.templateImage) &&
        zoneNode &&
        node.parentElement !== zoneNode
      )
        zoneNode.append(node);
      node.style.order = String(settings.order || "1");
      if (
        cardConfig.templateEnabled &&
        cardConfig.templateImage &&
        !["notifications", "sound", "completion"].includes(elementId)
      ) {
        node.style.left = `${settings.xPercent ?? 50}%`;
        node.style.top = `${settings.yPercent ?? 50}%`;
        node.style.transform = "translate(-50%, -50%)";
      } else {
        node.style.left = "";
        node.style.top = "";
        node.style.transform = "";
      }
    }
  }

  return {
    DEFAULT_THEME: clone(base),
    CREAM_WINE_THEME: clone(creamWineTheme),
    FIXED_THEMES,
    DEFAULT_MODE: clone(base.modes.light),
    SURFACES,
    COMPONENTS,
    enumValues,
    numericLimits,
    clone,
    merge,
    sanitizeConfig,
    resolve,
    setCssVariables,
    applyCustomerCardLayout,
  };
});

/**
 * مسارات إدارة المنصة والمتاجر في STEP.
 * تسجل المسارات على Express وتستخدم الخدمات المشتركة الممررة من نقطة التشغيل.
 */
module.exports = function registerAdminRoutes({
  QRCode,
  allShopSections,
  app,
  base32Encode,
  chatForShop,
  cleanText,
  createOrderForShop,
  crypto,
  customerCardStyles,
  defaultBranding,
  fixedThemeById,
  googleUrl,
  hashPassword,
  isKnownTheme,
  manageShopItems,
  publicBranding,
  publicThemeCatalog,
  requireAdmin,
  requireLogin,
  resolveFixedThemeId,
  safeImage,
  safeOrder,
  safeShop,
  sanitizeItem,
  sanitizeShopThemeState,
  sanitizeThemeOverride,
  saveDb,
  subscriptionExpired,
  updateOrderStatus,
  validPassword,
  validSubscriptionDate,
  verifyPassword,
  verifyTotp,
  getDb,
}) {
  app.get("/api/admin/shops", requireLogin, requireAdmin, (req, res) =>
    res.json({ shops: getDb().shops.map(safeShop) }),
  );

  app.get("/api/admin/store-themes", requireLogin, requireAdmin, (req, res) =>
    res.json({ themes: publicThemeCatalog() }),
  );

  app.use("/api/admin/theme-builder", requireLogin, requireAdmin, (req, res) =>
    res.status(410).json({ error: "محرر الثيمات أُزيل. اختر أحد الثيمات الأربعة للمتجر." }),
  );

  app.get("/api/admin/themes", requireLogin, requireAdmin, (req, res) =>
    res.json({ themes: getDb().settings.savedThemes || [] }),
  );

  app.post("/api/admin/themes", requireLogin, requireAdmin, async (req, res) => {
    const name = cleanText(req.body?.name, 50),
      baseTheme = req.body?.baseTheme,
      themeOverrides = sanitizeThemeOverride(req.body?.themeOverrides || {}),
      customerCardStyle = req.body?.customerCardStyle;
    if (name.length < 2)
      return res.status(400).json({ error: "اسم الثيم يجب أن يتكون من حرفين على الأقل" });
    if (!fixedThemeById(baseTheme))
      return res.status(400).json({ error: "اختر ثيمًا أساسيًا صالحًا" });
    if (!themeOverrides) return res.status(400).json({ error: "إعدادات الثيم غير صالحة" });
    if (!customerCardStyles.includes(customerCardStyle))
      return res.status(400).json({ error: "تصميم البطاقة غير صالح" });
    const themes = getDb().settings.savedThemes || (getDb().settings.savedThemes = []);
    if (themes.length >= 40)
      return res.status(409).json({ error: "وصلت إلى الحد الأقصى، احذف ثيمًا قبل إضافة آخر" });
    if (themes.some((theme) => theme.name.toLocaleLowerCase() === name.toLocaleLowerCase()))
      return res.status(409).json({ error: "يوجد ثيم محفوظ بهذا الاسم" });
    const theme = {
      id: `saved-${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
      name,
      baseTheme,
      themeOverrides,
      customerCardStyle,
      createdAt: Date.now(),
    };
    themes.push(theme);
    await saveDb();
    res.status(201).json({ theme, themes });
  });

  app.patch("/api/admin/themes/:id", requireLogin, requireAdmin, async (req, res) => {
    const themes = getDb().settings.savedThemes || [];
    const theme = themes.find((entry) => entry.id === req.params.id);
    if (!theme) return res.status(404).json({ error: "الثيم المحفوظ غير موجود" });
    const overrides = sanitizeThemeOverride(req.body?.themeOverrides);
    if (!overrides) return res.status(400).json({ error: "إعدادات الثيم غير صالحة" });
    theme.themeOverrides = overrides;
    await saveDb();
    res.json({ theme });
  });

  app.delete("/api/admin/themes/:id", requireLogin, requireAdmin, async (req, res) => {
    const settings = getDb().settings;
    if (req.params.id === "stap-default") {
      const themes = settings.savedThemes || [];
      if (settings.classicThemeRemoved) return res.status(404).json({ error: "الثيم غير موجود في القائمة" });
      const fallback = themes.find((theme) => theme.id === settings.defaultSavedThemeId) || themes[0];
      if (!fallback) return res.status(409).json({ error: "أنشئ ثيمًا بديلًا أولًا" });
      settings.classicThemeRemoved = true;
      if (!settings.defaultSavedThemeId || settings.defaultSavedThemeId === "stap-default")
        settings.defaultSavedThemeId = fallback.id;
      if (!settings.adminSavedThemeId && settings.adminTheme === "stap-default") {
        settings.adminTheme = fallback.baseTheme;
        settings.adminSavedThemeId = fallback.id;
        settings.adminThemeOverrides = structuredClone(fallback.themeOverrides || {});
      }
      // يبقى الأساس الداخلي لتوافق الثيمات والمتاجر القديمة مع إعداداتها.
      await saveDb();
      return res.json({ ok: true, deletedId: "stap-default", themes });
    }
    const themes = getDb().settings.savedThemes || [],
      index = themes.findIndex((theme) => theme.id === req.params.id);
    if (index < 0) return res.status(404).json({ error: "الثيم المحفوظ غير موجود" });
    if (settings.classicThemeRemoved && themes.length <= 1)
      return res.status(409).json({ error: "احتفظ بثيم واحد على الأقل أو أنشئ بديلًا أولًا" });
    const [deleted] = themes.splice(index, 1);
    // المتاجر تحتفظ بنسخة من إعداداتها؛ نحذف فقط ارتباطها بالقالب المحفوظ.
    for (const shop of getDb().shops) if (shop.savedThemeId === deleted.id) shop.savedThemeId = "";
    if (getDb().settings.adminSavedThemeId === deleted.id) {
      const replacement = settings.classicThemeRemoved ? themes[0] : null;
      settings.adminSavedThemeId = replacement?.id || "";
      settings.adminTheme = replacement?.baseTheme || "stap-default";
      settings.adminThemeOverrides = structuredClone(replacement?.themeOverrides || {});
    }
    if (getDb().settings.defaultSavedThemeId === deleted.id)
      getDb().settings.defaultSavedThemeId = settings.classicThemeRemoved ? themes[0].id : "stap-default";
    await saveDb();
    res.json({ ok: true, deletedId: deleted.id, themes });
  });

  app.use("/api/admin/themes", requireLogin, requireAdmin, (req, res) =>
    res.status(404).json({ error: "واجهة الثيم غير موجودة" }),
  );

  app.use("/api/admin/fonts", requireLogin, requireAdmin, (req, res) =>
    res.status(410).json({ error: "إضافة الخطوط المخصصة غير متاحة مع الثيمات الثابتة." }),
  );

  app.get("/api/admin/settings", requireLogin, requireAdmin, (req, res) => {
    const admin = getDb().users.find(
      (user) => user.id === req.session.user.id && user.role === "admin",
    );
    res.json({
      settings: {
        appName: getDb().settings.appName || "STEP",
        adminDisplayName: getDb().settings.adminDisplayName || "",
        adminTheme: resolveFixedThemeId(getDb().settings.adminTheme),
        defaultSavedThemeId: getDb().settings.defaultSavedThemeId || "stap-default",
        adminSavedThemeId: (getDb().settings.savedThemes || []).some(
          (theme) =>
            theme.id === getDb().settings.adminSavedThemeId &&
            theme.baseTheme === getDb().settings.adminTheme,
        )
          ? getDb().settings.adminSavedThemeId
          : "",
        adminThemeOverrides:
          sanitizeThemeOverride(getDb().settings.adminThemeOverrides || {}) || {},
        customThemes: [],
        customFonts: [],
        branding: publicBranding(),
        textOverrides: getDb().settings.textOverrides || {},
        stylePresets: [],
        activeStyleId: "",
        twoFactorEnabled: Boolean(admin?.totpSecret),
      },
    });
  });

  app.post("/api/admin/password", requireLogin, requireAdmin, async (req, res) => {
    const admin = getDb().users.find(
      (user) => user.id === req.session.user.id && user.role === "admin",
    );
    if (
      !admin ||
      !verifyPassword(String(req.body?.currentPassword || "").slice(0, 128), admin.passwordHash)
    )
      return res.status(401).json({ error: "كلمة المرور الحالية غير صحيحة" });
    if (admin.totpSecret && !verifyTotp(admin.totpSecret, req.body?.code))
      return res.status(401).json({ error: "أدخل رمز التحقق بخطوتين" });
    if (!validPassword(req.body?.newPassword))
      return res.status(400).json({ error: "كلمة المرور الجديدة يجب أن تكون من 8 إلى 128 خانة" });
    admin.passwordHash = hashPassword(req.body.newPassword);
    admin.authVersion = (admin.authVersion || 0) + 1;
    await saveDb();
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: "تم تغيير كلمة المرور، سجّل الدخول مجددًا" });
      req.session.authVersion = admin.authVersion;
      req.session.user = {
        id: admin.id,
        username: admin.username,
        role: "admin",
      };
      res.json({ ok: true });
    });
  });

  app.post("/api/admin/2fa/setup", requireLogin, requireAdmin, async (req, res) => {
    const admin = getDb().users.find(
      (user) => user.id === req.session.user.id && user.role === "admin",
    );
    if (
      !admin ||
      !verifyPassword(String(req.body?.currentPassword || "").slice(0, 128), admin.passwordHash)
    )
      return res.status(401).json({ error: "كلمة المرور الحالية غير صحيحة" });
    if (admin.totpSecret) return res.status(409).json({ error: "التحقق بخطوتين مفعّل بالفعل" });
    const secret = base32Encode(crypto.randomBytes(20));
    req.session.pendingTotpSecret = secret;
    req.session.pendingTotpUntil = Date.now() + 10 * 60_000;
    const label = encodeURIComponent(`${getDb().settings.appName || "STEP"}:${admin.username}`);
    const issuer = encodeURIComponent(getDb().settings.appName || "STEP");
    const uri = `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
    res.json({
      secret,
      qr: await QRCode.toDataURL(uri, { width: 220, margin: 1 }),
    });
  });

  app.post("/api/admin/2fa/enable", requireLogin, requireAdmin, async (req, res) => {
    const admin = getDb().users.find(
      (user) => user.id === req.session.user.id && user.role === "admin",
    );
    const secret = req.session.pendingTotpSecret;
    if (
      !admin ||
      !secret ||
      !req.session.pendingTotpUntil ||
      Date.now() >= req.session.pendingTotpUntil ||
      !verifyTotp(secret, req.body?.code)
    )
      return res.status(400).json({ error: "تحقق من الرمز وحاول مجددًا" });
    admin.totpSecret = secret;
    admin.authVersion = (admin.authVersion || 0) + 1;
    delete req.session.pendingTotpSecret;
    delete req.session.pendingTotpUntil;
    await saveDb();
    req.session.authVersion = admin.authVersion;
    res.json({ ok: true });
  });

  app.post("/api/admin/2fa/disable", requireLogin, requireAdmin, async (req, res) => {
    const admin = getDb().users.find(
      (user) => user.id === req.session.user.id && user.role === "admin",
    );
    if (
      !admin?.totpSecret ||
      !verifyPassword(String(req.body?.currentPassword || "").slice(0, 128), admin.passwordHash) ||
      !verifyTotp(admin.totpSecret, req.body?.code)
    )
      return res.status(401).json({ error: "تحقق من كلمة المرور ورمز المصادقة" });
    delete admin.totpSecret;
    admin.authVersion = (admin.authVersion || 0) + 1;
    await saveDb();
    req.session.authVersion = admin.authVersion;
    res.json({ ok: true });
  });

  app.patch("/api/admin/settings", requireLogin, requireAdmin, async (req, res) => {
    const settings = structuredClone(getDb().settings);
    if (req.body?.defaultSavedThemeId !== undefined) {
      const id = req.body.defaultSavedThemeId;
      if (id !== "stap-default" && !(settings.savedThemes || []).some((theme) => theme.id === id))
        return res.status(400).json({ error: "الثيم الافتراضي غير موجود" });
      settings.defaultSavedThemeId = id;
    }
    if (req.body?.adminTheme !== undefined && !isKnownTheme(req.body.adminTheme))
      return res.status(400).json({ error: "اختر ستيب كلاسيك أو ثيمًا محفوظًا صالحًا." });
    const adminSavedThemeId =
      req.body?.adminSavedThemeId === undefined
        ? undefined
        : typeof req.body.adminSavedThemeId === "string"
          ? req.body.adminSavedThemeId
          : null;
    const selectedAdminSavedTheme = adminSavedThemeId
      ? (settings.savedThemes || []).find((theme) => theme.id === adminSavedThemeId)
      : null;
    const nextAdminTheme = req.body?.adminTheme ?? settings.adminTheme;
    if (
      adminSavedThemeId === null ||
      (adminSavedThemeId &&
        (!selectedAdminSavedTheme || selectedAdminSavedTheme.baseTheme !== nextAdminTheme))
    )
      return res.status(400).json({ error: "الثيم المحفوظ لا يطابق الثيم الأساسي المحدد" });
    const adminThemeOverrides =
      req.body?.adminThemeOverrides === undefined
        ? undefined
        : sanitizeThemeOverride(req.body.adminThemeOverrides);
    if (req.body?.adminThemeOverrides !== undefined && !adminThemeOverrides)
      return res.status(400).json({ error: "إعدادات تخصيص لوحة الأدمن غير صالحة" });
    const appName =
      req.body?.appName === undefined ? settings.appName : cleanText(req.body.appName, 40);
    if (typeof appName !== "string" || appName.length < 2)
      return res.status(400).json({ error: "اسم الموقع يجب أن يكون حرفين على الأقل" });
    settings.appName = appName;
    if (req.body?.adminTheme !== undefined) settings.adminTheme = req.body.adminTheme;
    if (adminSavedThemeId !== undefined)
      settings.adminSavedThemeId = selectedAdminSavedTheme?.id || "";
    else if (req.body?.adminTheme !== undefined) settings.adminSavedThemeId = "";
    if (adminThemeOverrides !== undefined) settings.adminThemeOverrides = adminThemeOverrides;
    if (req.body?.adminDisplayName !== undefined)
      settings.adminDisplayName = cleanText(req.body.adminDisplayName, 60);
    if (req.body?.textOverrides !== undefined) {
      const overrides = req.body.textOverrides;
      if (
        !overrides ||
        typeof overrides !== "object" ||
        Array.isArray(overrides) ||
        Object.keys(overrides).length > 200
      )
        return res.status(400).json({ error: "تحقق من تعديلات النصوص؛ الحد الأقصى 200 عبارة" });
      const safeOverrides = {};
      for (const [source, replacement] of Object.entries(overrides)) {
        const key = cleanText(source, 120),
          value = cleanText(replacement, 120);
        if (!key || !value)
          return res.status(400).json({ error: "النص الأصلي والبديل مطلوبان وبحد أقصى 120 حرفًا" });
        safeOverrides[key] = value;
      }
      settings.textOverrides = safeOverrides;
    }
    if (
      req.body?.branding &&
      typeof req.body.branding === "object" &&
      !Array.isArray(req.body.branding)
    ) {
      const next = { ...publicBranding() };
      for (const key of Object.keys(defaultBranding))
        if (req.body.branding[key] !== undefined) {
          if (key === "bannerImage") {
            const image = req.body.branding[key] === "" ? "" : safeImage(req.body.branding[key]);
            if (req.body.branding[key] !== "" && !image)
              return res.status(400).json({ error: "صورة البنر غير صالحة" });
            next[key] = image;
          } else if (key === "appIcon") {
            const icon = req.body.branding[key] === "" ? "" : safeImage(req.body.branding[key]);
            if (req.body.branding[key] && !icon)
              return res.status(400).json({
                error: "أيقونة التطبيق غير صالحة أو تتجاوز الحجم المسموح",
              });
            next[key] = icon;
          } else if (key === "appLogoLight" || key === "appLogoDark") {
            const logo = req.body.branding[key] === "" ? "" : safeImage(req.body.branding[key]);
            if (req.body.branding[key] && !logo)
              return res.status(400).json({ error: "ملف الشعار غير صالح أو يتجاوز الحجم المسموح" });
            next[key] = logo;
          } else if (key === "brandMark") {
            const mark = cleanText(req.body.branding[key], 3);
            if (!mark) return res.status(400).json({ error: "رمز الشعار لا يمكن أن يكون فارغًا" });
            next[key] = mark;
          } else next[key] = cleanText(req.body.branding[key], 60);
        }
      settings.branding = next;
    }
    if (req.body?.stylePresets !== undefined || req.body?.activeStyleId !== undefined)
      return res.status(410).json({
        error: "تم إيقاف ستايلات CSS القديمة. استخدم محرر الثيمات الآمن.",
      });
    getDb().settings = settings;
    await saveDb();
    res.json({
      settings: {
        appName,
        adminDisplayName: settings.adminDisplayName || "",
        adminTheme: resolveFixedThemeId(settings.adminTheme),
        defaultSavedThemeId: settings.defaultSavedThemeId || "stap-default",
        adminSavedThemeId: settings.adminSavedThemeId || "",
        adminThemeOverrides: sanitizeThemeOverride(settings.adminThemeOverrides || {}) || {},
        customThemes: [],
        customFonts: [],
        branding: publicBranding(),
        textOverrides: settings.textOverrides || {},
        stylePresets: [],
        activeStyleId: "",
      },
    });
  });

  app.post("/api/admin/shops", requireLogin, requireAdmin, async (req, res) => {
    const name = cleanText(req.body?.name, 70);
    const username = cleanText(req.body?.username, 40);
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const reviewUrl = req.body?.reviewUrl ? googleUrl(req.body.reviewUrl) : "";
    const defaultSavedTheme = req.body?.theme === undefined
      ? (getDb().settings.savedThemes || []).find((entry) => entry.id === getDb().settings.defaultSavedThemeId)
      : null;
    const theme =
      req.body?.theme === undefined
        ? defaultSavedTheme?.baseTheme || "stap-default"
        : isKnownTheme(req.body.theme)
          ? req.body.theme
          : null;
    const themeOverrides =
      req.body?.themeOverrides === undefined ? defaultSavedTheme?.themeOverrides || {} : sanitizeThemeOverride(req.body.themeOverrides);
    const savedThemeId = typeof req.body?.savedThemeId === "string" ? req.body.savedThemeId : defaultSavedTheme?.id || "";
    const selectedSavedTheme = savedThemeId
      ? (getDb().settings.savedThemes || []).find((entry) => entry.id === savedThemeId)
      : null;
    const orderMode = ["catalog", "custom"].includes(req.body?.orderMode)
      ? req.body.orderMode
      : "catalog";
    const subscriptionEndDate = req.body?.subscriptionEndDate;
    if (
      name.length < 2 ||
      !/^[A-Za-z0-9_.-]{3,40}$/.test(username) ||
      !validPassword(password) ||
      !validSubscriptionDate(subscriptionEndDate) ||
      !theme ||
      !themeOverrides ||
      (savedThemeId && (!selectedSavedTheme || selectedSavedTheme.baseTheme !== theme))
    )
      return res.status(400).json({
        error: "تحقق من بيانات المتجر والثيم المحدد وتاريخ انتهاء الاشتراك",
      });
    if (
      getDb().shops.some((s) => s.username === username) ||
      getDb().users.some((u) => u.username === username)
    )
      return res.status(409).json({ error: "اسم المستخدم مستخدم من قبل" });
    if (req.body?.reviewUrl && !reviewUrl)
      return res.status(400).json({ error: "أدخل رابط Google Maps آمن يبدأ بـ HTTPS" });
    const slug = `${username.toLowerCase().replace(/[^a-z0-9-]/g, "-")}-${crypto.randomBytes(2).toString("hex")}`;
    const shop = {
      id: crypto.randomUUID(),
      slug,
      name,
      username,
      passwordHash: hashPassword(password),
      active: true,
      subscriptionEndDate,
      reviewUrl,
      theme,
      savedThemeId: selectedSavedTheme?.id || "",
      themeOverrides,
      themeSystem: sanitizeShopThemeState(null, theme),
      orderMode,
      items: [],
      bannerText: cleanText(req.body?.bannerText, 90) || "أهلاً بك — اطلب واستمتع",
      bannerImage: safeImage(req.body?.bannerImage),
      iconImage: safeImage(req.body?.iconImage),
      logoLight: safeImage(req.body?.logoLight),
      logoDark: safeImage(req.body?.logoDark),
      cardBackgroundImage: safeImage(req.body?.cardBackgroundImage),
      customerCardStyle: customerCardStyles.includes(req.body?.customerCardStyle)
        ? req.body.customerCardStyle
        : "split",
      visibleSections: Array.isArray(req.body?.visibleSections)
        ? req.body.visibleSections.filter((section) => allShopSections.includes(section))
        : [...allShopSections],
      chatEnabled: req.body?.chatEnabled !== false,
      createdAt: new Date().toISOString(),
    };
    if (
      ["bannerImage", "iconImage", "logoLight", "logoDark", "cardBackgroundImage"].some(
        (key) => req.body?.[key] && !shop[key],
      )
    )
      return res.status(400).json({ error: "الصورة غير صالحة أو أكبر من الحد المسموح" });
    getDb().shops.push(shop);
    await saveDb();
    res.status(201).json({ shop: safeShop(shop) });
  });

  app.patch("/api/admin/shops/:id", requireLogin, requireAdmin, async (req, res) => {
    const currentShop = getDb().shops.find((s) => s.id === req.params.id);
    if (!currentShop) return res.status(404).json({ error: "المتجر غير موجود" });
    // نراجع نسخة مستقلة حتى لا يترك الطلب المرفوض تغييرات جزئية.
    const shop = structuredClone(currentShop);
    if (
      req.body?.subscriptionEndDate !== undefined &&
      !validSubscriptionDate(req.body.subscriptionEndDate)
    )
      return res.status(400).json({ error: "حدد تاريخ انتهاء اشتراك صالحًا" });
    if (req.body?.username !== undefined) {
      const username = cleanText(req.body.username, 40);
      if (!/^[A-Za-z0-9_.-]{3,40}$/.test(username))
        return res.status(400).json({ error: "اسم مستخدم المتجر غير صالح" });
      if (
        getDb().shops.some((entry) => entry.id !== shop.id && entry.username === username) ||
        getDb().users.some((entry) => entry.username === username)
      )
        return res.status(409).json({ error: "اسم المستخدم مستخدم من قبل" });
      shop.username = username;
    }
    if (req.body?.password) {
      if (!validPassword(req.body.password))
        return res.status(400).json({ error: "كلمة المرور الجديدة يجب أن تكون من 8 إلى 128 خانة" });
      shop.passwordHash = hashPassword(req.body.password);
      shop.authVersion = (shop.authVersion || 0) + 1;
    }
    if (req.body?.name !== undefined) shop.name = cleanText(req.body.name, 70) || shop.name;
    if (req.body?.reviewUrl !== undefined) {
      const url = req.body.reviewUrl === "" ? "" : googleUrl(req.body.reviewUrl);
      if (req.body.reviewUrl && !url)
        return res.status(400).json({ error: "أدخل رابط Google Maps آمن يبدأ بـ HTTPS" });
      shop.reviewUrl = url;
    }
    if (req.body?.theme !== undefined) {
      if (!isKnownTheme(req.body.theme))
        return res.status(400).json({ error: "الثيم المحدد غير موجود في المكتبة" });
      shop.theme = req.body.theme;
    }
    if (req.body?.savedThemeId !== undefined) {
      const savedThemeId = typeof req.body.savedThemeId === "string" ? req.body.savedThemeId : "";
      const selectedSavedTheme = savedThemeId
        ? (getDb().settings.savedThemes || []).find((entry) => entry.id === savedThemeId)
        : null;
      if (savedThemeId && (!selectedSavedTheme || selectedSavedTheme.baseTheme !== shop.theme))
        return res.status(400).json({ error: "الثيم المحفوظ لا يطابق الثيم الأساسي المحدد" });
      shop.savedThemeId = selectedSavedTheme?.id || "";
    } else if (req.body?.theme !== undefined) {
      shop.savedThemeId = "";
    }
    if (req.body?.themeOverrides !== undefined) {
      const overrides = sanitizeThemeOverride(req.body.themeOverrides);
      if (!overrides) return res.status(400).json({ error: "إعدادات التخصيص غير صالحة" });
      shop.themeOverrides = overrides;
    }
    if (req.body?.orderMode !== undefined && ["catalog", "custom"].includes(req.body.orderMode))
      shop.orderMode = req.body.orderMode;
    if (req.body?.bannerText !== undefined) shop.bannerText = cleanText(req.body.bannerText, 90);
    for (const key of ["bannerImage", "iconImage", "logoLight", "logoDark", "cardBackgroundImage"])
      if (req.body?.[key] !== undefined) {
        const value = req.body[key] === "" ? "" : safeImage(req.body[key]);
        if (req.body[key] !== "" && !value)
          return res.status(400).json({
            error: "الصورة غير صالحة أو أكبر من الحد المسموح (1.1 ميغابايت)",
          });
        shop[key] = value;
      }
    if (req.body?.customerCardStyle !== undefined) {
      if (!customerCardStyles.includes(req.body.customerCardStyle))
        return res.status(400).json({ error: "تصميم البطاقة غير صالح" });
      shop.customerCardStyle = req.body.customerCardStyle;
    }
    if (req.body?.chatEnabled !== undefined) {
      if (typeof req.body.chatEnabled !== "boolean")
        return res.status(400).json({ error: "حالة تواصل المتجر غير صالحة" });
      shop.chatEnabled = req.body.chatEnabled;
    }
    if (req.body?.visibleSections !== undefined) {
      if (
        !Array.isArray(req.body.visibleSections) ||
        req.body.visibleSections.some((section) => !allShopSections.includes(section))
      )
        return res.status(400).json({ error: "قائمة أقسام المتجر غير صالحة" });
      shop.visibleSections = [...new Set(req.body.visibleSections)];
    }
    if (req.body?.subscriptionEndDate !== undefined)
      shop.subscriptionEndDate = req.body.subscriptionEndDate;
    if (req.body?.active !== undefined) shop.active = !!req.body.active;
    Object.assign(currentShop, shop);
    await saveDb();
    res.json({ shop: safeShop(currentShop) });
  });

  app.post("/api/admin/shops/:id/apply-theme", requireLogin, requireAdmin, async (req, res) => {
    const sourceShop = getDb().shops.find((shop) => shop.id === req.params.id);
    const targetShopId = cleanText(req.body?.targetShopId, 80);
    const targetShop = getDb().shops.find((shop) => shop.id === targetShopId);
    if (!sourceShop) return res.status(404).json({ error: "المتجر المصدر غير موجود" });
    if (!targetShop) return res.status(404).json({ error: "المتجر المستهدف غير موجود" });
    if (sourceShop.id === targetShop.id)
      return res.status(400).json({ error: "اختر متجرًا آخر غير المتجر الحالي" });
    if (!isKnownTheme(req.body?.theme))
      return res.status(400).json({ error: "الثيم المحدد غير موجود في المكتبة" });
    const overrides = sanitizeThemeOverride(req.body?.themeOverrides);
    if (!overrides) return res.status(400).json({ error: "إعدادات تخصيص الثيم غير صالحة" });
    if (!customerCardStyles.includes(req.body?.customerCardStyle))
      return res.status(400).json({ error: "تصميم البطاقة غير صالح" });

    const savedThemeId = typeof req.body?.savedThemeId === "string" ? req.body.savedThemeId : "";
    const selectedSavedTheme = savedThemeId
      ? (getDb().settings.savedThemes || []).find((entry) => entry.id === savedThemeId)
      : null;
    if (savedThemeId && (!selectedSavedTheme || selectedSavedTheme.baseTheme !== req.body.theme))
      return res.status(400).json({ error: "الثيم المحفوظ لا يطابق الثيم الأساسي المحدد" });

    // ننقل إعدادات المظهر فقط، مع إبقاء بيانات الهوية والحساب والروابط للمتجر المستهدف.
    targetShop.theme = req.body.theme;
    targetShop.savedThemeId = selectedSavedTheme?.id || "";
    targetShop.themeOverrides = overrides;
    targetShop.customerCardStyle = req.body.customerCardStyle;
    await saveDb();
    res.json({ shop: safeShop(targetShop), sourceShop: sourceShop.name });
  });

  app.delete("/api/admin/shops/:id", requireLogin, requireAdmin, async (req, res) => {
    getDb().shops = getDb().shops.filter((s) => s.id !== req.params.id);
    getDb().orders = getDb().orders.filter((o) => o.shopId !== req.params.id);
    await saveDb();
    res.json({ ok: true });
  });

  app.get("/api/admin/shops/:id/items", requireLogin, requireAdmin, (req, res) => {
    const shop = getDb().shops.find((s) => s.id === req.params.id);
    return shop
      ? res.json({ items: (shop.items || []).map(sanitizeItem) })
      : res.status(404).json({ error: "المتجر غير موجود" });
  });

  app.get("/api/admin/chat/inbox", requireLogin, requireAdmin, (req, res) =>
    res.json({
      chats: getDb().shops.map((shop) => ({
        id: shop.id,
        name: shop.name,
        unread: (shop.messages || []).filter(
          (message) => message.sender === "shop" && !message.readAt,
        ).length,
        latest: shop.messages?.at(-1) || null,
      })),
    }),
  );

  app.get("/api/admin/shops/:id/chat", requireLogin, requireAdmin, (req, res) => {
    const shop = getDb().shops.find((entry) => entry.id === req.params.id);
    return shop ? chatForShop(shop, req, res) : res.status(404).json({ error: "المتجر غير موجود" });
  });

  app.post("/api/admin/shops/:id/chat", requireLogin, requireAdmin, (req, res) => {
    const shop = getDb().shops.find((entry) => entry.id === req.params.id);
    return shop ? chatForShop(shop, req, res) : res.status(404).json({ error: "المتجر غير موجود" });
  });

  app.post("/api/admin/shops/:id/items", requireLogin, requireAdmin, (req, res) => {
    const shop = getDb().shops.find((s) => s.id === req.params.id);
    return shop
      ? manageShopItems(shop, req, res)
      : res.status(404).json({ error: "المتجر غير موجود" });
  });

  app.patch("/api/admin/shops/:id/items/:itemId", requireLogin, requireAdmin, (req, res) => {
    const shop = getDb().shops.find((s) => s.id === req.params.id);
    return shop
      ? manageShopItems(shop, req, res)
      : res.status(404).json({ error: "المتجر غير موجود" });
  });

  app.delete("/api/admin/shops/:id/items/:itemId", requireLogin, requireAdmin, (req, res) => {
    const shop = getDb().shops.find((s) => s.id === req.params.id);
    return shop
      ? manageShopItems(shop, req, res)
      : res.status(404).json({ error: "المتجر غير موجود" });
  });

  app.post("/api/admin/shops/:id/orders", requireLogin, requireAdmin, async (req, res) => {
    const shop = getDb().shops.find(
      (entry) => entry.id === req.params.id && entry.active && !subscriptionExpired(entry),
    );
    return shop
      ? createOrderForShop(shop, req.body, res)
      : res.status(404).json({ error: "المتجر غير متاح" });
  });

  app.get("/api/admin/shops/:id/orders", requireLogin, requireAdmin, (req, res) => {
    const shop = getDb().shops.find((entry) => entry.id === req.params.id);
    return shop
      ? res.json({
          orders: getDb()
            .orders.filter((order) => order.shopId === shop.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map(safeOrder),
        })
      : res.status(404).json({ error: "المتجر غير موجود" });
  });

  app.patch(
    "/api/admin/shops/:id/orders/:orderId",
    requireLogin,
    requireAdmin,
    async (req, res) => {
      const shop = getDb().shops.find((entry) => entry.id === req.params.id);
      const order = getDb().orders.find(
        (entry) => entry.id === req.params.orderId && entry.shopId === req.params.id,
      );
      if (!shop || !order) return res.status(404).json({ error: "الطلب غير موجود" });
      return updateOrderStatus(order, req.body?.status, shop, res);
    },
  );

  app.delete(
    "/api/admin/shops/:id/orders/completed",
    requireLogin,
    requireAdmin,
    async (req, res) => {
      const shop = getDb().shops.find((entry) => entry.id === req.params.id);
      if (!shop) return res.status(404).json({ error: "المتجر غير موجود" });
      const before = getDb().orders.length;
      getDb().orders = getDb().orders.filter(
        (order) => order.shopId !== shop.id || order.status !== "completed",
      );
      const cleared = before - getDb().orders.length;
      if (cleared) await saveDb();
      res.json({ ok: true, cleared });
    },
  );
};

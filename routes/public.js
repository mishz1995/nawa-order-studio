/**
 * مسارات الواجهات العامة وبطاقة العميل في STEP.
 * تسجل المسارات على Express وتستخدم الخدمات المشتركة الممررة من نقطة التشغيل.
 */
module.exports = function registerPublicRoutes({
  validScreen,
  scanToken,
  validScan,
  QRCode,
  app,
  appBaseUrl,
  customFontById,
  customerCardStyles,
  publicBranding,
  publicScreenShop,
  pushReady,
  resolveFixedThemeId,
  resolveThemeData,
  safeImage,
  sanitizeThemeOverride,
  saveDb,
  statusLabels,
  subscriptionExpired,
  vapidPublicKey,
  getDb,
}) {
  const screenQr = require("../services/screen-qr.js")({ QRCode, scanToken, appBaseUrl });
  app.get("/healthz", (req, res) => res.json({ ok: true }));

  // يعرض شعار الهوية قبل تحميل JavaScript، مع استخدام الشعار الآخر عند غياب المطلوب.
  app.get("/api/public/boot-logo", (req, res) => {
    const mode = req.query.mode === "dark" ? "dark" : "light";
    const branding = publicBranding();
    const image = mode === "dark"
      ? branding.appLogoDark || branding.appLogoLight
      : branding.appLogoLight || branding.appLogoDark;
    res.setHeader("Cache-Control", "no-store");
    if (!image) return res.redirect(302, `/assets/stap/logo-${mode}.svg`);
    const [header, data] = image.split(",");
    const mime = header.slice(5, header.indexOf(";"));
    return res.type(mime).send(Buffer.from(data, "base64"));
  });

  // مصدر أيقونة المتصفح والتطبيق وشاشة الصوت هو إعداد هوية المنصة فقط.
  app.get("/api/public/brand-icon", (req, res) => {
    const image = publicBranding().appIcon;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (!image) return res.sendFile(require("path").join(__dirname, "../public/assets/stap/app-icon-light.svg"));
    const [header, data] = image.split(",");
    return res.type(header.slice(5, header.indexOf(";"))).send(Buffer.from(data, "base64"));
  });

  app.get("/api/public/settings", (req, res) =>
    res.json({
      settings: {
        appName: getDb().settings.appName || "STEP",
        adminTheme: resolveFixedThemeId(getDb().settings.adminTheme),
        loginThemeOverrides: (() => {
          const overrides = sanitizeThemeOverride(getDb().settings.adminThemeOverrides || {}) || {};
          return {
            surfaces: { login: overrides.surfaces?.login || {} },
            components: { login: overrides.components?.login || {} },
          };
        })(),
        modalThemeOverrides: (() => {
          const overrides = sanitizeThemeOverride(getDb().settings.adminThemeOverrides || {}) || {};
          return overrides.components?.dashboard?.modal || {};
        })(),
        branding: publicBranding(),
        textOverrides: getDb().settings.textOverrides || {},
      },
    }),
  );

  app.get("/api/public/custom-style.css", (req, res) => {
    return res.status(410).type("text/plain").send("Legacy custom CSS is disabled");
  });

  app.get("/api/public/shop-style.css/:slug/:surface", (req, res) => {
    return res.status(410).type("text/plain").send("Legacy custom CSS is disabled");
  });

  app.get("/api/public/themes.css/:id", (req, res) =>
    res.status(410).type("text/plain").send("Legacy theme CSS is disabled"),
  );

  app.get("/api/public/fonts/:id", (req, res) => {
    const font = customFontById(req.params.id);
    if (!font) return res.status(404).type("text/plain").send("Font not found");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.type("font/woff2").send(Buffer.from(font.data, "base64"));
  });

  app.get("/api/public/manifest.webmanifest", (req, res) => {
    const appName = getDb().settings.appName || "STEP";
    const appIcon = publicBranding().appIcon;
    const icon = appIcon
      ? {
          src: appIcon,
          sizes: "512x512",
          type: appIcon.slice(5, appIcon.indexOf(";")),
          purpose: "any",
        }
      : {
          src: "/api/public/brand-icon",
          sizes: "any",
          type: "image/svg+xml",
          purpose: "any",
        };
    res.setHeader("Cache-Control", "no-store");
    res.type("application/manifest+json").json({
      id: "/",
      name: appName,
      short_name: appName.slice(0, 12),
      lang: "ar",
      dir: "rtl",
      start_url: "/",
      scope: "/",
      display: "standalone",
      background_color: "#f1f1e9",
      theme_color: "#252821",
      icons: [icon],
    });
  });

  app.get("/api/public/push-key", (req, res) => res.json({ key: pushReady ? vapidPublicKey : "" }));

  app.get("/api/public/orders/:id/artwork", (req, res) => {
    const order = getDb().orders.find((item) => item.id === req.params.id && item.scanned);
    if (!order) return res.sendStatus(404);
    const shop = getDb().shops.find((item) => item.id === order.shopId);
    const image = safeImage(shop?.iconImage) ||
      safeImage(shop?.[req.query.mode === "dark" ? "logoDark" : "logoLight"]) ||
      safeImage(shop?.[req.query.mode === "dark" ? "logoLight" : "logoDark"]);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (!image) return res.redirect(302, "/api/public/brand-icon");
    const [header, data] = image.split(",");
    return res.type(header.slice(5, header.indexOf(";"))).send(Buffer.from(data, "base64"));
  });

  app.get("/api/public/orders/:id", async (req, res) => {
    const order = getDb().orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: "الطلب غير موجود" });
    if (!order.scanned)
      return res.status(403).json({
        error: "امسح رمز الطلب المعروض على شاشة المتجر لعرض بطاقة الحالة",
      });
    const shop = getDb().shops.find((s) => s.id === order.shopId);
    const publicShop = {
      name: shop?.name || "",
      bannerText: shop?.bannerText || "",
      reviewUrl: order.status === "completed" ? shop?.reviewUrl || "" : "",
      theme: resolveFixedThemeId(shop?.theme),
      themeData: shop ? resolveThemeData(shop, "customerCard") : null,
    };
    if (req.query.design === "1")
      Object.assign(publicShop, {
        slug: shop?.slug || "",
        bannerImage: safeImage(shop?.bannerImage),
        iconImage: safeImage(shop?.iconImage),
        logoLight: safeImage(shop?.logoLight),
        logoDark: safeImage(shop?.logoDark),
        customerCardStyle: customerCardStyles.includes(shop?.customerCardStyle)
          ? shop.customerCardStyle
          : "split",
        cardBackgroundImage: safeImage(shop?.cardBackgroundImage),
      });
    res.json({
      order: {
        id: order.id,
        number: order.number,
        customerName: order.customerName || "",
        item: order.item,
        items: order.items || [],
        prepMinutes: order.prepMinutes || 0,
        status: order.status,
        statusLabel: statusLabels[order.status],
        updatedAt: order.updatedAt,
      },
      shop: publicShop,
    });
  });

  app.get("/scan/:id", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const order = getDb().orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).send("الطلب غير موجود");
    if (!validScan(order.id, req.query.access))
      return res.status(403).send("رمز المسح غير صالح أو منتهي");
    const shop = getDb().shops.find((s) => s.id === order.shopId);
    order.scanned = true;
    if (shop) shop.screenBannerUntil = Date.now() + 4500;
    await saveDb();
    res.redirect(302, `/order/${encodeURIComponent(order.id)}`);
  });

  app.post("/api/public/orders/:id/push", async (req, res) => {
    const order = getDb().orders.find((o) => o.id === req.params.id);
    if (!order || !order.scanned) return res.status(403).json({ error: "امسح رمز الطلب أولاً" });
    const sub = req.body?.subscription;
    if (!pushReady)
      return res.status(503).json({ error: "إشعارات الويب غير مهيأة على الخادم بعد" });
    let endpoint;
    try {
      endpoint = new URL(sub?.endpoint);
    } catch {}
    const pushHost = endpoint?.hostname.toLowerCase() || "";
    const trustedPushHost =
      pushHost === "fcm.googleapis.com" ||
      pushHost.endsWith(".push.services.mozilla.com") ||
      pushHost === "web.push.apple.com" ||
      pushHost.endsWith(".push.apple.com") ||
      pushHost.endsWith(".notify.windows.com");
    if (
      !order ||
      !endpoint ||
      endpoint.protocol !== "https:" ||
      endpoint.port ||
      !trustedPushHost ||
      typeof sub.keys?.p256dh !== "string" ||
      typeof sub.keys?.auth !== "string"
    )
      return res.status(400).json({ error: "بيانات اشتراك الإشعار غير صالحة" });
    order.pushSubscriptions ||= [];
    if (!order.pushSubscriptions.some((entry) => entry.endpoint === sub.endpoint)) {
      if (order.pushSubscriptions.length >= 5)
        return res.status(400).json({ error: "تم بلوغ حد الأجهزة لهذا الطلب" });
      order.pushSubscriptions.push({
        endpoint: sub.endpoint,
        keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
      });
      await saveDb();
    }
    res.json({ ok: true });
  });

  app.get("/api/public/screen/:slug", async (req, res) => {
    const shop = getDb().shops.find(
      (s) => s.slug === req.params.slug && s.active && !subscriptionExpired(s),
    );
    if (!shop) return res.status(404).json({ error: "المتجر غير متاح" });
    if (!validScreen(shop, req.query.access))
      return res.status(403).json({ error: "رابط الشاشة غير صالح" });
    const active =
      Date.now() < (shop.screenBannerUntil || 0)
        ? null
        : getDb().orders.find(
            (o) => o.shopId === shop.id && o.status !== "completed" && !o.scanned,
          );
    const screenShop = publicScreenShop(shop);
    if (req.query.design !== "1") {
      delete screenShop.bannerImage;
      delete screenShop.iconImage;
      delete screenShop.logoLight;
      delete screenShop.logoDark;
    }
    const qr = active ? screenQr(active.id, req.query.qrVersion) : null;
    res.json({
      shop: screenShop,
      activeOrder: active
        ? {
            number: active.number,
            status: active.status,
            statusLabel: statusLabels[active.status],
            qrVersion: qr.version,
            ...(qr.image ? { qr: qr.image } : {}),
          }
        : null,
    });
  });
};

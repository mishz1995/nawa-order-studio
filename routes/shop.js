/**
 * مسارات مساحة المتجر والطلبات في STEP.
 * تسجل المسارات على Express وتستخدم الخدمات المشتركة الممررة من نقطة التشغيل.
 */
module.exports = function registerShopRoutes({
  screenUrl,
  app,
  chatForShop,
  cleanText,
  createOrderForShop,
  customerCardStyles,
  manageShopItems,
  publicThemeCatalog,
  requireLogin,
  requireShop,
  resolveFixedThemeId,
  resolveThemeData,
  safeImage,
  safeOrder,
  safeShop,
  saveDb,
  shopSections,
  subscriptionDaysRemaining,
  updateOrderStatus,
  validSubscriptionDate,
  getDb,
}) {
  app.get("/api/shop/chat", requireLogin, requireShop, (req, res) =>
    req.shop.chatEnabled === false
      ? res.status(403).json({ error: "التواصل مع الأدمن غير متاح لهذا المتجر" })
      : chatForShop(req.shop, req, res),
  );

  app.post("/api/shop/chat", requireLogin, requireShop, (req, res) =>
    req.shop.chatEnabled === false
      ? res.status(403).json({ error: "التواصل مع الأدمن غير متاح لهذا المتجر" })
      : chatForShop(req.shop, req, res),
  );

  app.get("/api/shop/orders", requireLogin, requireShop, (req, res) =>
    res.json({
      orders: getDb()
        .orders.filter((o) => o.shopId === req.shop.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map(safeOrder),
    }),
  );

  app.get("/api/shop/config", requireLogin, requireShop, (req, res) =>
    res.json({
      shop: {
        slug: req.shop.slug,
        screenUrl: screenUrl(req.shop),
        name: req.shop.name,
        theme: resolveFixedThemeId(req.shop.theme),
        themeData: resolveThemeData(req.shop),
        customThemes: publicThemeCatalog(),
        customFonts: [],
        orderMode: req.shop.orderMode || "catalog",
        bannerText: req.shop.bannerText,
        iconImage: safeImage(req.shop.iconImage),
        logoLight: safeImage(req.shop.logoLight),
        logoDark: safeImage(req.shop.logoDark),
        customerCardStyle: req.shop.customerCardStyle || "split",
        cardBackgroundImage: safeImage(req.shop.cardBackgroundImage),
        visibleSections: shopSections(req.shop),
        chatEnabled: req.shop.chatEnabled !== false,
        subscriptionEndDate: validSubscriptionDate(req.shop.subscriptionEndDate)
          ? req.shop.subscriptionEndDate
          : "",
        subscriptionDaysRemaining: subscriptionDaysRemaining(req.shop),
      },
    }),
  );

  app.post("/api/shop/orders", requireLogin, requireShop, async (req, res) =>
    createOrderForShop(req.shop, req.body, res),
  );

  app.delete("/api/shop/orders/completed", requireLogin, requireShop, async (req, res) => {
    const before = getDb().orders.length;
    getDb().orders = getDb().orders.filter(
      (order) => order.shopId !== req.shop.id || order.status !== "completed",
    );
    const cleared = before - getDb().orders.length;
    if (cleared) await saveDb();
    res.json({ ok: true, cleared });
  });

  app.patch("/api/shop/orders/:id", requireLogin, requireShop, async (req, res) => {
    const order = getDb().orders.find((o) => o.id === req.params.id && o.shopId === req.shop.id);
    return updateOrderStatus(order, req.body?.status, req.shop, res);
  });

  app.get("/api/shop/items", requireLogin, requireShop, (req, res) =>
    manageShopItems(req.shop, req, res),
  );

  app.post("/api/shop/items", requireLogin, requireShop, (req, res) =>
    manageShopItems(req.shop, req, res),
  );

  app.patch("/api/shop/items/:itemId", requireLogin, requireShop, (req, res) =>
    manageShopItems(req.shop, req, res),
  );

  app.delete("/api/shop/items/:itemId", requireLogin, requireShop, (req, res) =>
    manageShopItems(req.shop, req, res),
  );

  app.patch("/api/shop/settings", requireLogin, requireShop, async (req, res) => {
    if (req.body?.theme !== undefined)
      return res.status(403).json({ error: "تغيير ثيم المتجر من صلاحية الأدمن فقط" });
    const shop = structuredClone(req.shop);
    if (req.body?.bannerText !== undefined) shop.bannerText = cleanText(req.body.bannerText, 90);
    for (const key of ["logoLight", "logoDark", "cardBackgroundImage"])
      if (req.body?.[key] !== undefined) {
        const value = req.body[key] === "" ? "" : safeImage(req.body[key]);
        if (req.body[key] !== "" && !value)
          return res.status(400).json({ error: "الصورة غير صالحة أو أكبر من الحد المسموح" });
        shop[key] = value;
      }
    if (req.body?.customerCardStyle !== undefined) {
      if (!customerCardStyles.includes(req.body.customerCardStyle))
        return res.status(400).json({ error: "تصميم البطاقة غير صالح" });
      shop.customerCardStyle = req.body.customerCardStyle;
    }
    Object.assign(req.shop, shop);
    await saveDb();
    res.json({ shop: safeShop(req.shop) });
  });
};

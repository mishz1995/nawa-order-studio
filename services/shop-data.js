/** تشكيل بيانات المتجر والطلب وإدارة أصناف المتجر. */
const crypto = require("node:crypto");
module.exports = function createShopData({
  getDb,
  subscriptionDaysRemaining,
  validSubscriptionDate,
  resolveFixedThemeId,
  sanitizeThemeOverride,
  safeImage,
  customerCardStyles,
  shopSections,
  resolveThemeData,
  catalogImages,
  productImage,
  cleanText,
  saveDb,
  screenUrl,
}) {
  const safeShop = (shop) => {
    const remaining = subscriptionDaysRemaining(shop);
    const expired = remaining === 0;
    return {
      id: shop.id,
      slug: shop.slug,
      screenUrl: screenUrl(shop),
      name: shop.name,
      username: shop.username,
      active: shop.active && !expired,
      subscriptionEndDate: validSubscriptionDate(shop.subscriptionEndDate)
        ? shop.subscriptionEndDate
        : "",
      subscriptionDaysRemaining: remaining,
      subscriptionExpired: expired,
      reviewUrl: shop.reviewUrl,
      theme: resolveFixedThemeId(shop.theme),
      savedThemeId: (getDb().settings.savedThemes || []).some(
        (theme) => theme.id === shop.savedThemeId,
      )
        ? shop.savedThemeId
        : "",
      themeOverrides: sanitizeThemeOverride(shop.themeOverrides || {}) || {},
      orderMode: shop.orderMode || "catalog",
      bannerText: shop.bannerText,
      bannerImage: safeImage(shop.bannerImage),
      iconImage: safeImage(shop.iconImage),
      logoLight: safeImage(shop.logoLight),
      logoDark: safeImage(shop.logoDark),
      customerCardStyle: customerCardStyles.includes(shop.customerCardStyle)
        ? shop.customerCardStyle
        : "split",
      cardBackgroundImage: safeImage(shop.cardBackgroundImage),
      visibleSections: shopSections(shop),
      chatEnabled: shop.chatEnabled !== false,
      createdAt: shop.createdAt,
    };
  };
  const publicScreenShop = (shop) => ({
    slug: shop.slug,
    name: shop.name,
    theme: resolveFixedThemeId(shop.theme),
    themeData: resolveThemeData(shop, "signage"),
    bannerText: shop.bannerText,
    bannerImage: safeImage(shop.bannerImage),
    iconImage: safeImage(shop.iconImage),
    logoLight: safeImage(shop.logoLight),
    logoDark: safeImage(shop.logoDark),
  });
  const sanitizeItem = (item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    prepMinutes: item.prepMinutes,
    image: catalogImages.includes(item.image) ? item.image : productImage(item.name, item.category),
    active: item.active !== false,
  });
  const safeOrder = (order) => {
    const { pushSubscriptions, requestKey, requestHash, ...visible } = order;
    return visible;
  };
  /** ينشئ أو يعدّل أو يحذف صنفًا، مع قصر التغيير على أصناف المتجر المحدد. */
  async function manageShopItems(shop, req, res) {
    const items = shop.items || (shop.items = []);
    if (req.method === "GET") return res.json({ items: items.map(sanitizeItem) });
    if (req.method === "POST") {
      const name = cleanText(req.body?.name, 70);
      const category = cleanText(req.body?.category, 35) || "أخرى";
      const prepMinutes = Number(req.body?.prepMinutes);
      if (name.length < 2 || !Number.isInteger(prepMinutes) || prepMinutes < 1 || prepMinutes > 180)
        return res.status(400).json({ error: "أدخل اسم الصنف ومدة تحضير من 1 إلى 180 دقيقة" });
      const image = catalogImages.includes(req.body?.image)
        ? req.body.image
        : productImage(name, category);
      const item = {
        id: crypto.randomUUID(),
        name,
        category,
        prepMinutes,
        image,
        active: true,
      };
      items.push(item);
      await saveDb();
      return res.status(201).json({ item: sanitizeItem(item) });
    }
    const item = items.find((entry) => entry.id === req.params.itemId);
    if (!item) return res.status(404).json({ error: "الصنف غير موجود" });
    if (req.method === "PATCH") {
      const draft = { ...item };
      if (req.body?.name !== undefined) {
        const name = cleanText(req.body.name, 70);
        if (name.length < 2) return res.status(400).json({ error: "اسم الصنف قصير" });
        draft.name = name;
      }
      if (req.body?.category !== undefined)
        draft.category = cleanText(req.body.category, 35) || "أخرى";
      if (req.body?.prepMinutes !== undefined) {
        const time = Number(req.body.prepMinutes);
        if (!Number.isInteger(time) || time < 1 || time > 180)
          return res.status(400).json({ error: "مدة التحضير يجب أن تكون من 1 إلى 180 دقيقة" });
        draft.prepMinutes = time;
      }
      if (req.body?.image !== undefined) {
        if (!catalogImages.includes(req.body.image))
          return res.status(400).json({ error: "اختر صورة من الصور المتاحة" });
        draft.image = req.body.image;
      }
      if (req.body?.active !== undefined) draft.active = !!req.body.active;
      Object.assign(item, draft);
      await saveDb();
      return res.json({ item: sanitizeItem(item) });
    }
    shop.items = items.filter((entry) => entry.id !== item.id);
    await saveDb();
    return res.json({ ok: true });
  }

  return { safeShop, publicScreenShop, sanitizeItem, safeOrder, manageShopItems };
};

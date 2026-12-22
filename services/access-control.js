/** التحقق من جلسة المستخدم وصلاحيات المتجر. */
module.exports = function createAccessControl({ getDb, subscriptionExpired }) {
  const requireLogin = (req, res, next) => {
    const user = req.session.user;
    if (!user) return res.status(401).json({ error: "سجّل الدخول أولاً" });
    const record =
      user.role === "admin"
        ? getDb().users.find((entry) => entry.id === user.id)
        : getDb().shops.find((entry) => entry.id === user.shopId);
    if (!record || (record.authVersion || 0) !== (req.session.authVersion || 0))
      return req.session.destroy(() =>
        res.status(401).json({ error: "انتهت صلاحية الجلسة، سجّل الدخول مجددًا" }),
      );
    next();
  };

  const requireAdmin = (req, res, next) =>
    req.session.user?.role === "admin"
      ? next()
      : res.status(403).json({ error: "هذه الصلاحية للأدمن فقط" });

  const requireShop = (req, res, next) => {
    if (!req.session.user || req.session.user.role !== "shop")
      return res.status(403).json({ error: "هذه الصفحة خاصة بالمتجر" });
    const shop = getDb().shops.find(
      (item) =>
        item.id === req.session.user.shopId &&
        item.active &&
        (item.authVersion || 0) === (req.session.authVersion || 0),
    );
    if (!shop) return res.status(403).json({ error: "المتجر غير متاح" });
    if (subscriptionExpired(shop))
      return res.status(403).json({
        error: "انتهت صلاحية اشتراك المتجر. يرجى التواصل مع الإدارة لتجديده.",
      });
    req.shop = shop;
    next();
  };
  return { requireLogin, requireAdmin, requireShop };
};

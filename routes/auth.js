/**
 * مسارات المصادقة والجلسات في STEP.
 * تسجل المسارات على Express وتستخدم الخدمات المشتركة الممررة من نقطة التشغيل.
 */
module.exports = function registerAuthRoutes({
  app,
  cleanText,
  requireLogin,
  subscriptionExpired,
  verifyPassword,
  verifyTotp,
  getDb,
}) {
  app.post("/api/auth/login", (req, res) => {
    const username = cleanText(req.body?.username, 40);
    const password = typeof req.body?.password === "string" ? req.body.password.slice(0, 128) : "";
    const admin = getDb().users.find((user) => user.role === "admin" && user.username === username);
    const shop = getDb().shops.find((item) => item.username === username);
    if (!admin && shop && verifyPassword(password, shop.passwordHash) && subscriptionExpired(shop))
      return res.status(403).json({
        error: "انتهت صلاحية اشتراك المتجر. يرجى التواصل مع الإدارة لتجديده.",
      });
    const account = admin || (shop?.active ? { ...shop, role: "shop", shopId: shop.id } : null);
    if (!account || !verifyPassword(password, account.passwordHash))
      return res.status(401).json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة" });
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: "تعذر بدء الجلسة" });
      if (account.role === "admin" && account.totpSecret) {
        req.session.pendingAdminId = account.id;
        req.session.pendingAdminUntil = Date.now() + 5 * 60_000;
        return res.json({ requiresTwoFactor: true });
      }
      req.session.authVersion = account.authVersion || 0;
      req.session.user =
        account.role === "admin"
          ? { id: account.id, username: account.username, role: "admin" }
          : {
              id: account.id,
              username: account.username,
              role: "shop",
              shopId: account.shopId,
              name: account.name,
              slug: account.slug,
              theme: account.theme,
              bannerText: account.bannerText,
            };
      res.json({
        user:
          account.role === "admin"
            ? {
                ...req.session.user,
                displayName: getDb().settings.adminDisplayName || "",
              }
            : req.session.user,
      });
    });
  });

  app.post("/api/auth/verify-2fa", (req, res) => {
    if (!req.session.pendingAdminUntil || Date.now() >= req.session.pendingAdminUntil)
      return res.status(401).json({ error: "انتهت مهلة التحقق، سجّل الدخول مجددًا" });
    const admin = getDb().users.find(
      (user) => user.id === req.session.pendingAdminId && user.role === "admin" && user.totpSecret,
    );
    if (!admin || !verifyTotp(admin.totpSecret, req.body?.code))
      return res.status(401).json({ error: "رمز التحقق غير صحيح" });
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: "تعذر بدء الجلسة" });
      req.session.authVersion = admin.authVersion || 0;
      req.session.user = {
        id: admin.id,
        username: admin.username,
        role: "admin",
      };
      res.json({
        user: {
          ...req.session.user,
          displayName: getDb().settings.adminDisplayName || "",
        },
      });
    });
  });

  app.post("/api/auth/logout", requireLogin, (req, res) =>
    req.session.destroy(() => res.json({ ok: true })),
  );

  app.get("/api/auth/me", (req, res) => {
    const user = req.session.user;
    res.json({
      user: user
        ? user.role === "admin"
          ? { ...user, displayName: getDb().settings.adminDisplayName || "" }
          : user
        : null,
    });
  });
};

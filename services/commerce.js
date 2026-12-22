/** إدارة الباقات والفواتير اليدوية دون تشغيل بوابة دفع. */
const crypto = require("node:crypto");
const { validSubscriptionDate, subscriptionExpired } = require("./validation.js");

module.exports = function registerCommerce({ app, requireLogin, requireAdmin, getDb, saveDb }) {
  const guard = [requireLogin, requireAdmin];
  const ledger = () => getDb().settings.commerce || { plans: [], invoices: [] };
  const persist = async (value) => {
    getDb().settings.commerce = value;
    await saveDb();
  };
  const validName = (name) =>
    typeof name === "string" && name.trim().length >= 2 && name.length <= 80;
  const validAmount = (amount) =>
    Number.isSafeInteger(amount) && amount >= 0 && amount <= 100000000;

  app.get("/api/admin/commerce", ...guard, (req, res) => {
    const data = ledger();
    res.json({
      plans: data.plans,
      invoices: data.invoices,
      paymentsEnabled: false,
      shops: getDb().shops.map((shop) => ({
        id: shop.id,
        name: shop.name,
        subscriptionEndDate: shop.subscriptionEndDate,
        subscription: shop.subscription || null,
        expired: subscriptionExpired(shop),
      })),
      report: {
        shops: getDb().shops.length,
        expired: getDb().shops.filter((shop) => subscriptionExpired(shop)).length,
        issuedHalalas: data.invoices
          .filter((invoice) => invoice.status === "issued")
          .reduce((sum, invoice) => sum + invoice.amountHalalas, 0),
      },
    });
  });
  app.post("/api/admin/commerce/plans", ...guard, async (req, res) => {
    const { name, amountHalalas, durationDays, trialDays = 0 } = req.body || {};
    if (
      !validName(name) ||
      !validAmount(amountHalalas) ||
      !Number.isInteger(durationDays) ||
      durationDays < 1 ||
      durationDays > 366 ||
      !Number.isInteger(trialDays) ||
      trialDays < 0 ||
      trialDays > 90
    )
      return res.status(400).json({ error: "بيانات الباقة غير صالحة" });
    const data = structuredClone(ledger());
    const plan = {
      id: crypto.randomUUID(),
      name: name.trim(),
      amountHalalas,
      durationDays,
      trialDays,
      active: true,
      currency: "SAR",
    };
    data.plans.push(plan);
    await persist(data);
    res.status(201).json({ plan });
  });
  app.patch("/api/admin/commerce/plans/:id", ...guard, async (req, res) => {
    const data = structuredClone(ledger());
    const plan = data.plans.find((entry) => entry.id === req.params.id);
    if (!plan) return res.status(404).json({ error: "الباقة غير موجودة" });
    if (typeof req.body?.active !== "boolean")
      return res.status(400).json({ error: "حدد حالة الباقة" });
    plan.active = req.body.active;
    await persist(data);
    res.json({ plan });
  });
  app.post("/api/admin/commerce/subscriptions", ...guard, async (req, res) => {
    const { shopId, planId, endDate, trial = false } = req.body || {};
    const shop = getDb().shops.find((entry) => entry.id === shopId);
    const plan = ledger().plans.find((entry) => entry.id === planId && entry.active);
    if (!shop || !plan) return res.status(404).json({ error: "المتجر أو الباقة غير متاح" });
    if (!validSubscriptionDate(endDate) || typeof trial !== "boolean" || (trial && !plan.trialDays))
      return res.status(400).json({ error: "تاريخ أو نوع الاشتراك غير صالح" });
    const today = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
    if (endDate < today) return res.status(400).json({ error: "تاريخ الانتهاء في الماضي" });
    const days = Math.round((Date.parse(endDate) - Date.parse(today)) / 86400000) + 1;
    if (days > (trial ? plan.trialDays : plan.durationDays))
      return res.status(400).json({ error: "المدة تتجاوز مدة الباقة" });
    // إعادة إرسال التعيين نفسه لا تنشئ فترة جديدة يمكن إصدار فاتورة مكررة لها.
    const previous = shop.subscription;
    const samePeriod =
      previous?.planId === planId &&
      previous.trial === trial &&
      shop.subscriptionEndDate === endDate;
    if (!samePeriod) {
      shop.subscriptionEndDate = endDate;
      shop.subscription = {
        planId,
        planName: plan.name,
        trial,
        assignedAt: new Date().toISOString(),
      };
    }
    await saveDb();
    res.json({ subscription: shop.subscription, endDate });
  });
  app.post("/api/admin/commerce/invoices", ...guard, async (req, res) => {
    const { shopId } = req.body || {};
    const shop = getDb().shops.find((entry) => entry.id === shopId);
    const plan = ledger().plans.find((entry) => entry.id === shop?.subscription?.planId);
    if (!shop || !plan || shop.subscription.trial)
      return res.status(400).json({ error: "يلزم اشتراك مدفوع محدد" });
    const data = structuredClone(ledger());
    if (
      data.invoices.some(
        (entry) =>
          entry.shopId === shopId &&
          entry.assignment === shop.subscription.assignedAt &&
          entry.status === "issued",
      )
    )
      return res.status(409).json({ error: "توجد فاتورة لهذه الفترة" });
    const invoice = {
      id: crypto.randomUUID(),
      shopId,
      shopName: shop.name,
      planName: plan.name,
      assignment: shop.subscription.assignedAt,
      amountHalalas: plan.amountHalalas,
      currency: "SAR",
      status: "issued",
      createdAt: new Date().toISOString(),
    };
    data.invoices.push(invoice);
    await persist(data);
    res.status(201).json({ invoice });
  });
};

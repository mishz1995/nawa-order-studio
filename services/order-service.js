/** إنشاء الطلبات وتحديث حالاتها وإرسال إشعارات الجاهزية. */
const crypto = require("node:crypto");
module.exports = function createOrderService({
  getDb,
  saveDb,
  cleanText,
  catalogImages,
  productImage,
  statuses,
  safeOrder,
  pushReady,
  webPush,
  appBaseUrl,
}) {
  /** ينشئ طلبًا للمتجر، ويثبّت تفاصيل الأصناف ورقم الطلب قبل الحفظ. */
  async function createOrderForShop(shop, body, res) {
    const customerName = cleanText(body?.customerName, 60);
    let item = "",
      items = [],
      prepMinutes = 0;
    const cashierEntry = body?.cashierEntry === true,
      externalReference = cashierEntry ? cleanText(body?.externalReference, 60) : "";
    // يعيد الطلب نفسه عند إعادة إرسال العملية بعد انقطاع الاتصال.
    const requestKey = body?.requestKey === undefined ? "" : body.requestKey;
    if (
      typeof requestKey !== "string" ||
      (requestKey && !/^[a-zA-Z0-9_-]{16,128}$/.test(requestKey))
    )
      return res.status(400).json({ error: "معرّف إعادة المحاولة غير صالح" });
    if (!cashierEntry && Array.isArray(body?.items) && body.items.length > 20)
      return res.status(400).json({ error: "الحد الأقصى 20 صنفًا" });
    const requestHash = requestKey
      ? crypto
          .createHash("sha256")
          .update(
            JSON.stringify({
              cashierEntry,
              externalReference,
              customerName,
              item: cashierEntry ? "" : cleanText(body?.item, 180),
              items:
                cashierEntry || !Array.isArray(body?.items)
                  ? []
                  : body.items.map((entry) => ({
                      id: typeof entry?.id === "string" ? entry.id : "",
                      quantity: Number(entry?.quantity),
                    })),
            }),
          )
          .digest("hex")
      : "";
    if (requestKey) {
      const previous = getDb().orders.find(
        (order) => order.shopId === shop.id && order.requestKey === requestKey,
      );
      if (previous) {
        if (previous.requestHash !== requestHash)
          return res.status(409).json({ error: "معرّف الطلب مستخدم لبيانات مختلفة" });
        await saveDb();
        return res.json({ order: safeOrder(previous), repeated: true });
      }
    }
    if (cashierEntry) {
      if (!/^[0-9٠-٩]{1,20}$/.test(externalReference))
        return res.status(400).json({ error: "أدخل رقم فاتورة صحيحًا من 1 إلى 20 رقمًا" });
      if (
        getDb().orders.some(
          (order) =>
            order.shopId === shop.id &&
            order.source === "cashier" &&
            order.externalReference === externalReference &&
            order.status !== "completed",
        )
      )
        return res.status(409).json({ error: "توجد فاتورة بهذا الرقم قيد المتابعة" });
      item = "طلب عبر الكاشير";
    } else if (shop.orderMode === "custom") {
      item = cleanText(body?.item, 180);
      if (customerName.length < 2 || item.length < 2)
        return res.status(400).json({ error: "أدخل اسم العميل وتفاصيل الطلب" });
    } else {
      const selections = Array.isArray(body?.items) ? body.items : [];
      if (
        !customerName ||
        customerName.length < 2 ||
        selections.length < 1 ||
        selections.length > 20
      )
        return res.status(400).json({ error: "أدخل اسم العميل واختر صنفًا واحدًا على الأقل" });
      const quantities = new Map();
      for (const selection of selections) {
        if (
          typeof selection?.id !== "string" ||
          !Number.isInteger(Number(selection.quantity)) ||
          Number(selection.quantity) < 1 ||
          Number(selection.quantity) > 20
        )
          return res.status(400).json({ error: "تحقق من الأصناف والكميات" });
        quantities.set(
          selection.id,
          (quantities.get(selection.id) || 0) + Number(selection.quantity),
        );
        if (quantities.get(selection.id) > 20)
          return res.status(400).json({ error: "الحد الأقصى للصنف 20" });
      }
      items = [...quantities].map(([id, quantity]) => {
        const entry = (shop.items || []).find(
          (candidate) => candidate.id === id && candidate.active !== false,
        );
        return entry
          ? {
              id: entry.id,
              name: entry.name,
              category: entry.category,
              prepMinutes: entry.prepMinutes,
              image: catalogImages.includes(entry.image)
                ? entry.image
                : productImage(entry.name, entry.category),
              quantity,
            }
          : null;
      });
      if (items.some((entry) => !entry))
        return res.status(400).json({ error: "أحد الأصناف لم يعد متاحًا، حدّث القائمة وحاول مجددًا" });
      prepMinutes = Math.min(
        180,
        items.reduce((sum, entry) => sum + entry.prepMinutes * entry.quantity, 0),
      );
      item = items.map((entry) => `${entry.name} × ${entry.quantity}`).join("، ");
    }
    const order = {
      id: crypto.randomBytes(12).toString("hex"),
      shopId: shop.id,
      number: cashierEntry ? externalReference : String(1000 + crypto.randomInt(9000)),
      customerName: cashierEntry ? "" : customerName,
      externalReference,
      source: cashierEntry ? "cashier" : "workspace",
      ...(requestKey ? { requestKey, requestHash } : {}),
      item,
      items,
      prepMinutes,
      pushSubscriptions: [],
      status: "queued",
      scanned: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    getDb().orders.push(order);
    await saveDb();
    res.status(201).json({ order: safeOrder(order) });
  }

  /** يحاول إرسال تنبيه الجاهزية للاشتراكات المحفوظة ويحذف الاشتراك المنتهي. */
  async function sendReadyPush(order, shop) {
    if (!pushReady || !order.pushSubscriptions?.length) return;
    const message = JSON.stringify({
      title: `${shop.name} — طلبك جاهز`,
      body: `الطلب #${order.number} جاهز للاستلام`,
      url: `${appBaseUrl()}/order/${order.id}`,
      tag: `order-${order.id}`,
    });
    const results = await Promise.allSettled(
      order.pushSubscriptions.map((subscription) =>
        webPush.sendNotification(subscription, message, {
          TTL: 300,
          urgency: "high",
          timeout: 8000,
        }),
      ),
    );
    const expired = new Set(
      results.flatMap((result, i) =>
        result.status === "rejected" && [404, 410].includes(result.reason?.statusCode)
          ? [order.pushSubscriptions[i].endpoint]
          : [],
      ),
    );
    if (expired.size) {
      order.pushSubscriptions = order.pushSubscriptions.filter((sub) => !expired.has(sub.endpoint));
      await saveDb();
    }
  }
  /** يتحقق من انتقال الحالة، ويحفظ التغيير، ويرسل إشعارًا عند حالة الجاهزية. */
  async function updateOrderStatus(order, status, shop, res) {
    if (!order || !statuses.includes(status))
      return res.status(400).json({ error: "تعذر تحديث الطلب" });
    if (statuses.indexOf(status) < statuses.indexOf(order.status))
      return res.status(409).json({ error: "لا يمكن إرجاع الطلب إلى حالة سابقة" });
    const wasReady = order.status === "ready";
    order.status = status;
    order.updatedAt = new Date().toISOString();
    await saveDb();
    if (order.status === "ready" && !wasReady)
      return sendReadyPush(order, shop).then(() =>
        res.json({ order: safeOrder(order), pushConfigured: pushReady }),
      );
    return res.json({ order: safeOrder(order), pushConfigured: pushReady });
  }

  return { createOrderForShop, updateOrderStatus };
};

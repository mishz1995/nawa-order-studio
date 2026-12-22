/** لوحة الأدمن للباقات والاشتراكات وسجل الفواتير الداخلي. */
async function commerceView(user) {
  let data;
  try {
    data = await api("/api/admin/commerce");
  } catch (error) {
    toast(error.message);
    return;
  }
  const money = (halalas) =>
    (halalas / 100).toLocaleString("ar-SA", {
      style: "currency",
      currency: "SAR",
    });
  const today = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
  const activePlans = data.plans.filter((plan) => plan.active);
  const paidShops = data.shops.filter((shop) => shop.subscription && !shop.subscription.trial);
  const options = (entries, label) =>
    entries
      .map((entry) => `<option value="${esc(entry.id)}">${esc(label(entry))}</option>`)
      .join("");
  const body = `
    ${stats([
      ["المتاجر", data.report.shops, "إجمالي الحسابات"],
      ["اشتراكات منتهية", data.report.expired, "حسب تاريخ الانتهاء"],
      ["قيمة السجلات الصادرة", money(data.report.issuedHalalas), "إجمالي الفواتير الداخلية"],
    ])}
    <div class="inline-alert">الدفع الإلكتروني غير مفعّل. السجلات هنا داخلية وتتطلب نظام فوترة معتمدًا قبل الاستخدام التجاري.</div>
    <section class="panel" style="margin-top:16px;padding:20px">
      <h2>إنشاء باقة</h2>
      <form id="commercePlanForm" class="form-stack">
        <div class="field"><label>اسم الباقة<input class="input" name="name" required minlength="2" maxlength="80"></label></div>
        <div class="field"><label>السعر بالريال<input class="input" name="price" type="number" min="0" max="1000000" step="0.01" required></label></div>
        <div class="field"><label>مدة الاشتراك بالأيام<input class="input" name="duration" type="number" min="1" max="366" value="30" required></label></div>
        <div class="field"><label>مدة التجربة بالأيام<input class="input" name="trial" type="number" min="0" max="90" value="0" required></label></div>
        <button class="button primary" type="submit">حفظ الباقة</button>
      </form>
      <h2>الباقات</h2>
      ${
        data.plans.length
          ? data.plans
              .map(
                (plan) => `<div class="row-actions" style="padding:10px 0">
        <strong>${esc(plan.name)}</strong><span>${esc(money(plan.amountHalalas))} · ${plan.durationDays} يوم</span>
        <span>تجربة ${plan.trialDays} يوم</span><button class="mini-button" data-plan="${esc(plan.id)}">${plan.active ? "إيقاف" : "تفعيل"}</button>
      </div>`,
              )
              .join("")
          : "<p>لا توجد باقات بعد.</p>"
      }
    </section>
    <section class="panel" style="margin-top:16px;padding:20px">
      <h2>تعيين اشتراك لمتجر</h2>
      <form id="commerceSubscriptionForm" class="form-stack">
        <div class="field"><label>المتجر<select class="input" name="shop" required><option value="">اختر متجرًا</option>${options(data.shops, (s) => s.name)}</select></label></div>
        <div class="field"><label>الباقة<select class="input" name="plan" required><option value="">اختر باقة</option>${options(activePlans, (p) => p.name)}</select></label></div>
        <div class="field"><label>تاريخ الانتهاء<input class="input" name="endDate" type="date" min="${today}" required></label></div>
        <label><input type="checkbox" name="trial"> فترة تجريبية</label>
        <button class="button primary" type="submit">تعيين الاشتراك</button>
      </form>
      ${data.shops.map((shop) => `<p>${esc(shop.name)} · ${esc(shop.subscription?.planName || "دون باقة معينة")} · ${esc(shop.subscriptionEndDate || "غير محدد")}${shop.expired ? " · منتهي" : ""}</p>`).join("")}
    </section>
    <section class="panel" style="margin-top:16px;padding:20px">
      <h2>سجل الفواتير الداخلي</h2>
      <form id="commerceInvoiceForm" class="form-stack">
        <div class="field"><label>المتجر<select class="input" name="shop" required><option value="">اختر اشتراكًا مدفوعًا</option>${options(paidShops, (s) => s.name)}</select></label></div>
        <button class="button primary" type="submit">إصدار سجل فاتورة</button>
      </form>
      ${data.invoices.length ? data.invoices.map((invoice) => `<p>${esc(invoice.shopName)} · ${esc(invoice.planName)} · ${esc(money(invoice.amountHalalas))} · <small>${esc(invoice.id)}</small></p>`).join("") : "<p>لا توجد سجلات فواتير.</p>"}
    </section>`;
  shell(user, "commerce", body);
  document.getElementById("pageTitle").textContent = "الباقات والاشتراكات";
  const run = async (url, payload, method = "POST") => {
    try {
      await api(url, { method, body: json(payload) });
      await commerceView(user);
    } catch (error) {
      toast(error.message);
    }
  };
  document.getElementById("commercePlanForm").onsubmit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run("/api/admin/commerce/plans", {
      name: form.get("name"),
      amountHalalas: Math.round(Number(form.get("price")) * 100),
      durationDays: Number(form.get("duration")),
      trialDays: Number(form.get("trial")),
    });
  };
  document.getElementById("commerceSubscriptionForm").onsubmit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run("/api/admin/commerce/subscriptions", {
      shopId: form.get("shop"),
      planId: form.get("plan"),
      endDate: form.get("endDate"),
      trial: form.has("trial"),
    });
  };
  document.getElementById("commerceInvoiceForm").onsubmit = (event) => {
    event.preventDefault();
    run("/api/admin/commerce/invoices", { shopId: new FormData(event.currentTarget).get("shop") });
  };
  document.querySelectorAll("[data-plan]").forEach((button) => {
    button.onclick = () => {
      const plan = data.plans.find((entry) => entry.id === button.dataset.plan);
      run(
        `/api/admin/commerce/plans/${encodeURIComponent(plan.id)}`,
        { active: !plan.active },
        "PATCH",
      );
    };
  });
}

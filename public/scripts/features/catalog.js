/** إدارة الأصناف. يُحمّل قبل ملف التشغيل app.js. */
/** يتيح تعديل قائمة أصناف المتجر حسب الصلاحيات التي يفرضها الخادم. */
async function catalogDialog(shop, admin) {
  if (!shop) return;
  const base = admin ? `/api/admin/shops/${encodeURIComponent(shop.id)}/items` : "/api/shop/items";
  const host = document.createElement("div");
  host.className = "modal-backdrop";
  host.innerHTML = `<section class="modal form-stack catalog-modal"><div class="modal-head"><div><h2>أصناف ${esc(shop.name)}</h2><p>أضف المنتجات وحدد مدة تحضير كل صنف.</p></div><button class="close" type="button" data-close aria-label="إغلاق">${window.StepIcons.svg("close", 18)}</button></div><form id="itemForm" class="item-form"><input type="hidden" name="id"><div class="form-grid"><div class="field"><label>اسم الصنف</label><input class="input" name="name" placeholder="مثال: لاتيه بارد" required minlength="2"></div><div class="field"><label>التصنيف</label><input class="input" name="category" placeholder="قهوة" maxlength="35"></div></div><div class="form-grid"><div class="field"><label>مدة التحضير (دقائق)</label><input class="input" name="prepMinutes" type="number" min="1" max="180" value="4" required></div><button class="button primary" type="submit" id="itemSave">${window.StepIcons.svg("plus", 18)} إضافة الصنف</button></div></form><div class="eyebrow">الأصناف المتاحة</div><div class="catalog-list" id="catalogList"><div class="loading-row">جاري تحميل القائمة…</div></div></section>`;
  document.body.append(host);
  host.querySelector("[data-close]").onclick = () => host.remove();
  host.onclick = (e) => {
    if (e.target === host) host.remove();
  };
  const form = host.querySelector("#itemForm"),
    list = host.querySelector("#catalogList");
  const photoLabels = ["صورة محايدة"],
    field = (name) => form.elements.namedItem(name),
    imagePicker = document.createElement("div");
  imagePicker.className = "field catalog-image-field";
  imagePicker.innerHTML = `<label for="itemImage">صورة الصنف</label><select class="input" name="image" id="itemImage">${catalogPhotos.map((src, index) => `<option value="${src}">${photoLabels[index]}</option>`).join("")}</select><img class="catalog-image-preview" src="${catalogPhotos[0]}" alt="معاينة صورة الصنف">`;
  form.querySelector(".form-grid").insertAdjacentElement("afterend", imagePicker);
  field("image").onchange = () => (imagePicker.querySelector("img").src = field("image").value);
  const refresh = async () => {
    const { items } = await api(base);
    list.innerHTML = items.length
      ? items
          .map(
            (i) =>
              `<div class="catalog-row"><div><strong>${esc(i.name)}</strong><small>${esc(i.category)} · ${i.prepMinutes} د</small></div><span class="pill ${i.active ? "" : "off"}">${i.active ? "متاح" : "مخفي"}</span><div class="row-actions"><button class="mini-button" data-item-edit="${esc(i.id)}">تعديل</button><button class="mini-button" data-item-toggle="${esc(i.id)}" data-active="${i.active}">${i.active ? "إخفاء" : "إظهار"}</button><button class="mini-button del" data-item-delete="${esc(i.id)}">حذف</button></div></div>`,
          )
          .join("")
      : `<div class="empty">القائمة فارغة. أضف أول صنف.</div>`;
    list.querySelectorAll(".catalog-row").forEach((row, index) => {
      const img = document.createElement("img");
      img.className = "catalog-row-thumb";
      img.src = items[index].image;
      img.alt = items[index].name;
      img.loading = "lazy";
      row.prepend(img);
    });
    list.querySelectorAll("[data-item-edit]").forEach(
      (b) =>
        (b.onclick = () => {
          const item = items.find((i) => i.id === b.dataset.itemEdit);
          field("id").value = item.id;
          field("name").value = item.name;
          field("category").value = item.category;
          field("prepMinutes").value = item.prepMinutes;
          field("image").value = item.image;
          imagePicker.querySelector("img").src = item.image;
          host.querySelector("#itemSave").textContent = "حفظ التعديل";
          field("name").focus();
        }),
    );
    list.querySelectorAll("[data-item-toggle]").forEach(
      (b) =>
        (b.onclick = async () => {
          await api(`${base}/${b.dataset.itemToggle}`, {
            method: "PATCH",
            body: json({ active: b.dataset.active !== "true" }),
          });
          refresh();
        }),
    );
    list.querySelectorAll("[data-item-delete]").forEach(
      (b) =>
        (b.onclick = async () => {
          if (!confirm("حذف هذا الصنف من قائمة الطلب؟")) return;
          await api(`${base}/${b.dataset.itemDelete}`, { method: "DELETE" });
          refresh();
        }),
    );
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const body = {
      name: field("name").value.trim(),
      category: field("category").value.trim(),
      prepMinutes: Number(field("prepMinutes").value),
      image: field("image").value,
    };
    const id = field("id").value;
    try {
      await api(id ? `${base}/${id}` : base, {
        method: id ? "PATCH" : "POST",
        body: json(body),
      });
      form.reset();
      field("id").value = "";
      field("prepMinutes").value = 4;
      field("image").value = catalogPhotos[0];
      imagePicker.querySelector("img").src = field("image").value;
      host.querySelector("#itemSave").innerHTML = `${window.StepIcons.svg("plus", 18)} إضافة الصنف`;
      refresh();
      toast(id ? "حُفظ الصنف" : "أُضيف الصنف");
    } catch (err) {
      toast(err.message);
    }
  };
  refresh();
}

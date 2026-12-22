/** حقول هوية المتجر ومعاينة البطاقة ومعالجة الصور في لوحة المتجر والأدمن. */
async function compressShopImage(file, maxSide) {
  if (!file) return "";
  if (file.size > 15 * 1024 * 1024) throw new Error("اختر صورة حجمها أقل من 15 ميغابايت");
  if (!file.type.startsWith("image/")) throw new Error("اختر ملف صورة صالحًا");
  const image = await createImageBitmap(file),
    scale = Math.min(1, maxSide / Math.max(image.width, image.height)),
    canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const data = canvas.toDataURL("image/webp", 0.82);
  if (data.length > 1_400_000) throw new Error("حجم الصورة بعد الضغط كبير؛ اختر صورة أصغر");
  return data;
}

/** يبني حقول شعارات المتجر وتخطيط البطاقة ومعاينتها داخل نموذج الإعدادات. */
function shopDesignFields(shop = {}) {
  const cardStyle = shop.customerCardStyle || "split";
  return `<div class="field"><strong>هوية المتجر وبطاقة العميل</strong><small>ارفع نسخة للشعار على الخلفية الفاتحة وأخرى للداكنة، واختر تخطيط البطاقة أو أضف صورة خلفية خاصة.</small></div><div class="form-grid"><div class="field"><label>شعار الوضع النهاري</label><input class="input" type="file" name="logoLightFile" accept="image/png,image/jpeg,image/webp"><img class="shop-image-preview" data-preview="logoLight" src="${esc(shop.logoLight || "")}" alt="شعار الوضع النهاري" ${shop.logoLight ? "" : "hidden"}><label class="check-option"><input type="checkbox" name="clearLogoLight"> إزالة شعار النهار</label></div><div class="field"><label>شعار الوضع الليلي</label><input class="input" type="file" name="logoDarkFile" accept="image/png,image/jpeg,image/webp"><img class="shop-image-preview dark-logo-preview" data-preview="logoDark" src="${esc(shop.logoDark || "")}" alt="شعار الوضع الليلي" ${shop.logoDark ? "" : "hidden"}><label class="check-option"><input type="checkbox" name="clearLogoDark"> إزالة شعار الليل</label></div></div><div class="field"><label>شكل بطاقة العميل</label><select class="input" name="customerCardStyle"><option value="split" ${cardStyle === "split" ? "selected" : ""}>نموذج 09 — مقسمة جانبيًا (الافتراضي)</option><option value="editorial" ${cardStyle === "editorial" ? "selected" : ""}>نموذج 11 — الحالة بالأعلى والتفاصيل بالأسفل</option><option value="vertical" ${cardStyle === "vertical" ? "selected" : ""}>عمودية</option><option value="compact" ${cardStyle === "compact" ? "selected" : ""}>مضغوطة</option></select><div class="card-layout-preview" id="cardStylePreview" data-style="${esc(cardStyle)}" role="img" aria-label="معاينة شكل بطاقة العميل"><div class="card-layout-preview-status"><strong>STEP</strong><b>جاري التحضير</b><ol><li>تم استلام الطلب</li><li>جاري التحضير</li><li>جاهز للاستلام</li></ol><span>تفعيل تنبيه الجاهزية</span></div><div class="card-layout-preview-details"><b>طلب #128</b><span>لاتيه بارد</span><span>زر التقييم يظهر عند التسليم</span></div></div><small>المعاينة تتغير عند اختيار النموذج. الأزرار في بطاقة العميل الفعلية تبقى تفاعلية.</small></div><div class="field"><label>صورة أو تصميم خلفية البطاقة</label><input class="input" type="file" name="cardBackgroundFile" accept="image/png,image/jpeg,image/webp"><small>تظهر كخلفية هادئة مع طبقة تحافظ على وضوح حالة الطلب ومعلوماته.</small><img class="shop-image-preview" data-preview="cardBackground" src="${esc(shop.cardBackgroundImage || "")}" alt="معاينة خلفية البطاقة" ${shop.cardBackgroundImage ? "" : "hidden"}><label class="check-option"><input type="checkbox" name="clearCardBackground"> إزالة خلفية البطاقة</label></div>`;
}
function bindShopDesignFields(host, shop = {}) {
  const form = host.matches("form") ? host : host.querySelector("form");
  for (const [field, key, side] of [
    ["logoLightFile", "logoLight", 700],
    ["logoDarkFile", "logoDark", 700],
    ["cardBackgroundFile", "cardBackground", 1440],
  ]) {
    const input = form.elements.namedItem(field),
      preview = form.querySelector(`[data-preview="${key}"]`);
    input.onchange = async () => {
      try {
        const value = await compressShopImage(input.files[0], side);
        if (value) {
          preview.src = value;
          preview.hidden = false;
        }
      } catch (error) {
        input.value = "";
        toast(error.message);
      }
    };
  }
}

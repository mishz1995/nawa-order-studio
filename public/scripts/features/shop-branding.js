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

/** ���� ��� ��� ���� ���� �� ������� ����� ������. */
function shopLogoField(shop, { label, file, key, clear, clearLabel, dark = false }) {
  return `
    <div class="field">
      <label>${label}</label>
      <input class="input" type="file" name="${file}" accept="image/png,image/jpeg,image/webp">
      <img class="shop-image-preview ${dark ? "dark-logo-preview" : ""}"
        data-preview="${key}" src="${esc(shop[key] || "")}" alt="${label}" ${shop[key] ? "" : "hidden"}>
      <label class="check-option"><input type="checkbox" name="${clear}"> ${clearLabel}</label>
    </div>`;
}

/** ���� ���� ������ ������ ������� ��������� �� ����� ������. */
function shopDesignFields(shop = {}) {
  const cardStyle = shop.customerCardStyle || "split";
  const logos = [
    {
      label: "���� ����� �������",
      file: "logoLightFile",
      key: "logoLight",
      clear: "clearLogoLight",
      clearLabel: "����� ���� ������",
    },
    {
      label: "���� ����� ������",
      file: "logoDarkFile",
      key: "logoDark",
      clear: "clearLogoDark",
      clearLabel: "����� ���� �����",
      dark: true,
    },
  ];
  const layouts = [
    ["split", "����� 09 � ����� ������� (���������)"],
    ["editorial", "����� 11 � ������ ������� ��������� �������"],
    ["vertical", "������"],
    ["compact", "������"],
  ];
  return `
    <div class="field">
      <strong>���� ������ ������ ������</strong>
      <small>���� ���� ������ ��� ������� ������� ����� ������ɡ ����� ����� ������� �� ��� ���� ����� ����.</small>
    </div>
    <div class="form-grid">${logos.map((logo) => shopLogoField(shop, logo)).join("")}</div>
    <div class="field">
      <label>��� ����� ������</label>
      <select class="input" name="customerCardStyle">
        ${layouts.map(([value, label]) => `<option value="${value}" ${cardStyle === value ? "selected" : ""}>${label}</option>`).join("")}
      </select>
      <div class="card-layout-preview" id="cardStylePreview" data-style="${esc(cardStyle)}"
        role="img" aria-label="������ ��� ����� ������">
        <div class="card-layout-preview-status">
          <strong>STEP</strong><b>���� �������</b>
          <ol><li>�� ������ �����</li><li>���� �������</li><li>���� ��������</li></ol>
          <span>����� ����� ��������</span>
        </div>
        <div class="card-layout-preview-details">
          <b>��� #128</b><span>����� ����</span><span>�� ������� ���� ��� �������</span>
        </div>
      </div>
      <small>�������� ����� ��� ������ �������. ������� �� ����� ������ ������� ���� �������.</small>
    </div>
    <div class="field">
      <label>���� �� ����� ����� �������</label>
      <input class="input" type="file" name="cardBackgroundFile" accept="image/png,image/jpeg,image/webp">
      <small>���� ������ ����� �� ���� ����� ��� ���� ���� ����� ���������.</small>
      <img class="shop-image-preview" data-preview="cardBackground"
        src="${esc(shop.cardBackgroundImage || "")}" alt="������ ����� �������"
        ${shop.cardBackgroundImage ? "" : "hidden"}>
      <label class="check-option"><input type="checkbox" name="clearCardBackground"> ����� ����� �������</label>
    </div>`;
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

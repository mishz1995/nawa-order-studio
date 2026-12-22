/** يتحقق من ربط مجموعات الألوان وحفظ القيم دون تغيير الثيمات غير المعدلة. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync("public/scripts/features/theme-settings-ui.js", "utf8");
const context = vm.createContext({ document: { addEventListener() {} } });
vm.runInContext(source, context);
function form(groups) {
  return {
    querySelectorAll(selector) {
      return selector === "[data-color-group]" ? groups : [];
    },
  };
}
function group(id, surface, mode, value, initial, touched = false) {
  return {
    value,
    dataset: {
      colorGroup: id,
      colorSurface: surface,
      colorMode: mode,
      colorInitial: initial,
      colorTouched: String(touched),
    },
  };
}
test("المجموعات الثلاث تكتب الحقول الصحيحة لكل وجهة ووضع", () => {
  const result = context.collectShopThemeOverrides(
    form([
      group("identity", "dashboard", "light", "#123456", "#aaaaaa"),
      group("surfaces", "signage", "dark", "#234567", "#aaaaaa"),
      group("contrast", "customerCard", "light", "#abcdef", "#aaaaaa"),
    ]),
  );
  for (const surface of ["dashboard", "orders", "menu", "design", "chats", "settings"])
    for (const key of ["text", "textSecondary", "muted", "accent", "sidebarText", "sidebarActive"])
      assert.equal(result.surfaces[surface].light.colors[key], "#123456");
  for (const key of ["backgroundSubtle", "card", "panel", "sidebar"])
    assert.equal(result.surfaces.signage.dark.colors[key], "#234567");
  for (const key of ["background", "accentText", "panelText", "sidebarActiveText"])
    assert.equal(result.surfaces.customerCard.light.colors[key], "#abcdef");
});
test("القيم القديمة تبقى عند عدم لمس المجموعة", () => {
  const previous = {
    surfaces: { dashboard: { light: { colors: { text: "#112233", accent: "#445566" } } } },
  };
  const result = context.collectShopThemeOverrides(
    form([group("identity", "dashboard", "light", "#445566", "#445566")]),
    previous,
    false,
  );
  assert.equal(result.surfaces.dashboard.light.colors.text, "#112233");
  assert.equal(result.surfaces.dashboard.light.colors.accent, "#445566");
  assert.equal(result.surfaces.dashboard.light.colors.muted, undefined);
});
test("تحذير التباين يميز الألوان المتطابقة والمتباعدة", () => {
  assert.equal(context.themeContrastRatio("#ffffff", "#ffffff"), 1);
  assert.equal(context.themeContrastRatio("#ffffff", "#000000"), 21);
});

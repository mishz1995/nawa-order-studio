/** اختيار نسخة الشعار حسب سطوع الخلفية المعروضة لكل موضع. */
(function (root, factory) {
  const contrast = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = contrast;
  if (root) root.StepLogoContrast = contrast;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function parseColor(value) {
    if (!value) return null;
    if (/^rgba?\(/.test(value)) {
      const parts = value.match(/[\d.]+/g)?.map(Number);
      if (parts?.length >= 3) return [...parts.slice(0, 3), parts[3] ?? 1];
    }
    if (value.startsWith("color(srgb ")) {
      const parts = value.slice(11).match(/[\d.]+/g)?.map(Number);
      if (parts?.length >= 3) return [...parts.slice(0, 3).map((v) => v * 255), parts[3] ?? 1];
    }
    return null;
  }

  function luminance(rgb) {
    const [r, g, b] = rgb.slice(0, 3).map((v) => {
      const c = Math.max(0, Math.min(255, v)) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function modeForColor(rgb) {
    const bg = luminance(rgb);
    const ratio = (ink) => (Math.max(bg, ink) + 0.05) / (Math.min(bg, ink) + 0.05);
    // ملف light مصمم بخط داكن للخلفية الفاتحة، وملف dark بخط فاتح.
    return ratio(luminance([37, 40, 33])) >= ratio(luminance([245, 242, 233])) ? "light" : "dark";
  }

  function backgroundForElement(element, getStyle) {
    const layers = [];
    for (let node = element; node; node = node.parentElement) {
      const color = parseColor(getStyle(node).backgroundColor);
      if (!color) continue;
      layers.push(color);
      if (color[3] >= 1) break;
    }
    let result = [255, 255, 255];
    for (const [r, g, b, alpha] of layers.reverse()) {
      result = [r, g, b].map((v, i) => v * alpha + result[i] * (1 - alpha));
    }
    return result;
  }

  return { parseColor, luminance, modeForColor, backgroundForElement };
});

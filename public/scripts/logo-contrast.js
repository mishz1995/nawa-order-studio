/** اختيار نسخة الشعار حسب سطوع الخلفية المعروضة لكل موضع. */
(function (root, factory) {
  const contrast = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = contrast;
  if (root) root.StepLogoContrast = contrast;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function parseColor(value) {
    if (!value) return null;
    const hex = value.trim().match(/^#([0-9a-f]{6})$/i);
    if (hex) return [0, 2, 4].map((offset) => parseInt(hex[1].slice(offset, offset + 2), 16)).concat(1);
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

  function contrastRatio(a, b) {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  // يختار لونًا من الثيم ويضيف خلفية خفيفة للنص فقط إذا احتاجت الصورة إلى تباين إضافي.
  function bannerTextStyle(samples, palette) {
    const colors = palette.filter((color) => color && color.length >= 3);
    if (!colors.length) colors.push([0, 0, 0], [255, 255, 255]);
    const backgrounds = samples.length ? samples : [[255, 255, 255]];
    const score = (ink, pixels) => {
      const ratios = pixels.map((pixel) => contrastRatio(ink, pixel)).sort((a, b) => a - b);
      return ratios[Math.floor((ratios.length - 1) * 0.1)];
    };
    let best = colors.map((color) => ({ color, ratio: score(color, backgrounds) }))
      .sort((a, b) => b.ratio - a.ratio)[0];
    if (best.ratio >= 4.5) return { color: best.color, scrim: null, opacity: 0 };
    const options = colors.map((color) => {
      const black = [0, 0, 0], white = [255, 255, 255];
      const scrim = contrastRatio(color, black) >= contrastRatio(color, white) ? black : white;
      for (let step = 1; step <= 20; step++) {
        const opacity = step / 20;
        const blended = backgrounds.map((pixel) => pixel.slice(0, 3).map((v, i) =>
          v * (1 - opacity) + scrim[i] * opacity));
        const ratio = score(color, blended);
        if (ratio >= 4.5 || step === 20) return { color, scrim, opacity, ratio };
      }
    }).sort((a, b) => Number(b.ratio >= 4.5) - Number(a.ratio >= 4.5) || a.opacity - b.opacity || b.ratio - a.ratio);
    return options[0];
  }

  return { parseColor, luminance, modeForColor, backgroundForElement, contrastRatio, bannerTextStyle };
});

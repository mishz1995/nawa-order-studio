/** ينشئ رمز شاشة مستديرًا ويحفظ صورته مؤقتًا لتجنب إعادة توليدها مع كل تحديث. */
module.exports = function createScreenQr({ QRCode, scanToken, appBaseUrl, now = Date.now }) {
  const cache = new Map();
  const interval = 240000;
  return function screenQr(orderId, knownVersion) {
    const time = now();
    // تتجدد الصلاحية كل أربع دقائق مع مهلة دقيقة للرموز المعروضة سابقًا.
    const expires = (Math.floor(time / interval) + 1) * interval + 60000;
    const version = `${orderId}:${expires}`;
    if (knownVersion === version) return { version };
    const url = `${appBaseUrl()}/scan/${encodeURIComponent(orderId)}?access=${scanToken(orderId, expires)}`;
    const cached = cache.get(orderId);
    if (cached?.url === url) return { version, image: cached.image };
    const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
    const margin = 4, size = modules.size + margin * 2;
    const squares = [];
    for (let row = 0; row < modules.size; row++) {
      for (let col = 0; col < modules.size; col++) {
        if (modules.get(row, col))
          squares.push(`<rect x="${col + margin}" y="${row + margin}" width="1" height="1" rx="0.2"/>`);
      }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="320" height="320"><rect width="${size}" height="${size}" fill="#fff"/><g fill="#111">${squares.join("")}</g></svg>`;
    const image = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
    if (cache.size >= 256) cache.delete(cache.keys().next().value);
    cache.set(orderId, { url, image });
    return { version, image };
  };
};

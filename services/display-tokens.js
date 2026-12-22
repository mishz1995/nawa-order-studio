/** رموز شاشة العرض والمسح موقعة دون تخزين أسرار إضافية في المتجر. */
const crypto = require("node:crypto");
module.exports = function createDisplayTokens(secret) {
  const sign = (value) => crypto.createHmac("sha256", secret).update(value).digest("hex");
  const matches = (actual, expected) =>
    typeof actual === "string" &&
    /^[a-f0-9]{64}$/.test(actual) &&
    crypto.timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
  const screenToken = (shop) => sign(`screen:v1:${shop.id}:${shop.slug}`);
  const screenUrl = (shop) =>
    `/screen/${encodeURIComponent(shop.slug)}?access=${screenToken(shop)}`;
  const scanToken = (id, expires = Date.now() + 300000) =>
    `${expires}.${sign(`scan:v1:${id}:${expires}`)}`;
  const validScan = (id, token) => {
    if (typeof token !== "string") return false;
    const [expires, signature, extra] = token.split(".");
    if (extra || !/^\d{13}$/.test(expires || "") || Number(expires) < Date.now()) return false;
    return matches(signature, sign(`scan:v1:${id}:${expires}`));
  };
  return {
    screenUrl,
    validScreen: (shop, token) => matches(token, screenToken(shop)),
    scanToken,
    validScan,
  };
};

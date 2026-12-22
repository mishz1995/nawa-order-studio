/** التحقق من المدخلات والصور وتواريخ الاشتراك. */
const allShopSections = ["home", "cashier", "menu", "design"];

const safeImage = (value) =>
  typeof value === "string" &&
  value.length <= 1_500_000 &&
  /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(value)
    ? value
    : "";

const shopSections = (shop) =>
  Array.isArray(shop.visibleSections)
    ? shop.visibleSections.filter((section) => allShopSections.includes(section))
    : [...allShopSections];

const validSubscriptionDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
};

const subscriptionExpiresAt = (value) => {
  if (!validSubscriptionDate(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year, month - 1, day + 1) - 3 * 60 * 60 * 1000;
};

const subscriptionDaysRemaining = (shop, now = Date.now()) => {
  const expiresAt = subscriptionExpiresAt(shop.subscriptionEndDate);
  return expiresAt === null ? null : Math.max(0, Math.ceil((expiresAt - now) / 86_400_000));
};

const subscriptionExpired = (shop, now = Date.now()) => subscriptionDaysRemaining(shop, now) === 0;

const cleanText = (value, max) =>
  String(value || "")
    .replace(/[<>\u0000-\u001f]/g, "")
    .trim()
    .slice(0, max);

const googleUrl = (value) => {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:" &&
      (host === "google.com" ||
        host.endsWith(".google.com") ||
        host === "g.page" ||
        host === "goo.gl" ||
        host.endsWith(".goo.gl"))
      ? url.toString()
      : null;
  } catch {
    return null;
  }
};

module.exports = {
  allShopSections,
  safeImage,
  shopSections,
  validSubscriptionDate,
  subscriptionExpiresAt,
  subscriptionDaysRemaining,
  subscriptionExpired,
  cleanText,
  googleUrl,
};

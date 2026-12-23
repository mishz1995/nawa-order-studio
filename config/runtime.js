/**
 * إعدادات تشغيل STEP.
 * يقرأ أسرار .env مرة واحدة ويتحقق من القيم المطلوبة قبل بدء الخادم.
 * لا يكتب هذا الملف بيانات ولا يتصل بخدمات خارجية.
 */
const path = require("node:path");
const projectRoot = path.resolve(__dirname, "..");

require("dotenv").config({ path: path.join(projectRoot, ".env") });

const env = process.env;
const nodeEnv = env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";
const port = Number(env.PORT || 3000);
const sessionSecret = env.SESSION_SECRET || "";
const bootstrapAdminUsername = env.BOOTSTRAP_ADMIN_USERNAME || "";
const bootstrapAdminPassword = env.BOOTSTRAP_ADMIN_PASSWORD || "";
const redisUrl = (env.UPSTASH_REDIS_REST_URL || "").replace(/\/$/, "");
const redisToken = env.UPSTASH_REDIS_REST_TOKEN || "";
const baseUrl = env.BASE_URL || env.RENDER_EXTERNAL_URL || "";

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a whole number between 1 and 65535.");
}
if (sessionSecret.length < 32) {
  throw new Error("Set SESSION_SECRET to at least 32 random characters.");
}
// بيانات التهيئة مطلوبة عند إنشاء أول أدمن فقط. يتحقق التخزين منها عند الحاجة.
if (
  (bootstrapAdminUsername || bootstrapAdminPassword) &&
  (!bootstrapAdminUsername || bootstrapAdminPassword.length < 8 || bootstrapAdminPassword.length > 128)
) {
  throw new Error("Set BOOTSTRAP_ADMIN_USERNAME and an 8–128 character BOOTSTRAP_ADMIN_PASSWORD.");
}
if (isProduction && !redisUrl) {
  throw new Error(
    "Production requires persistent encrypted storage. Configure Upstash REST credentials.",
  );
}
if (isProduction && baseUrl && new URL(baseUrl).protocol !== "https:") {
  throw new Error("BASE_URL must use HTTPS in production.");
}

module.exports = Object.freeze({
  projectRoot,
  dataDir: path.resolve(env.DATA_DIR || path.join(projectRoot, "data")),
  nodeEnv,
  isProduction,
  port,
  sessionSecret,
  bootstrapAdminUsername,
  bootstrapAdminPassword,
  redisUrl,
  redisToken,
  baseUrl,
  vapidPublicKey: env.VAPID_PUBLIC_KEY || "",
  vapidPrivateKey: env.VAPID_PRIVATE_KEY || "",
  vapidSubject: env.VAPID_SUBJECT || "",
});

/**
 * خادم STEP لإدارة الطلبات متعددة المتاجر.
 * يهيّئ Express والتخزين المشفّر والجلسات والصلاحيات، ثم يعرّف واجهات API
 * للأدمن والمتاجر والعملاء. تُحمّل واجهة المتصفح من public.
 */
const express = require("express"); // خادم HTTP وتعريف مسارات API.
const session = require("express-session"); // جلسات المستخدمين بعد تسجيل الدخول.
const QRCode = require("qrcode"); // تحويل رابط الطلب إلى QR لشاشة المتجر.
const webPush = require("web-push"); // إرسال إشعار جاهزية الطلب للمتصفح.
const crypto = require("node:crypto"); // التشفير، التجزئة، ومعرّفات عشوائية آمنة.
const path = require("node:path"); // بناء مسارات الملفات دون افتراض نظام تشغيل.
const config = require("./config/runtime.js"); // إعدادات البيئة والتحقق منها مركزيًا.
const ThemeSystem = require("./public/scripts/theme-system.js"); // التحقق من إعدادات الثيم وتطبيقها.

const app = express();
const { screenUrl, validScreen, scanToken, validScan } = require("./services/display-tokens.js")(
  config.sessionSecret,
);
let httpServer;
let db;
const storage = require("./services/encrypted-storage.js")({ config, getDb: () => db });
db = storage.readDb();
const { loadRemoteDb, saveDb, upstashCommand } = storage;
// سجلات تشغيل منظمة دون أسماء العملاء أو الرموز أو محتوى الطلبات.
const logEvent = (event, fields = {}) =>
  console.log(JSON.stringify({ time: new Date().toISOString(), event, ...fields }));
const redisUrl = config.redisUrl;
const { EncryptedUpstashSessionStore, EncryptedFileSessionStore } =
  require("./services/session-stores.js")({ config, upstashCommand });
const {
  hashPassword,
  validPassword,
  base32Encode,
  verifyTotp,
  verifyPassword,
} = require("./services/credentials.js");
// يستبدل اسم الهوية السابق داخل النصوص مع إبقاء القيم غير النصية كما هي.
const renameLegacyBrand = (value) =>
  typeof value === "string"
    ? value.replace(/نوى/g, "STEP").replace(/nawa(?:-order-studio)?/gi, "STEP")
    : value;
const { normalizeAndSeedDb } = require("./services/normalize-data.js");

const vapidPublicKey = config.vapidPublicKey;
const vapidPrivateKey = config.vapidPrivateKey;
const vapidSubject = config.vapidSubject;
const pushReady = Boolean(
  vapidPublicKey && vapidPrivateKey && /^(mailto:|https:\/\/)/.test(vapidSubject),
);
if (pushReady) webPush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
const appBaseUrl = () => (config.baseUrl || `http://localhost:${config.port}`).replace(/\/$/, "");

app.use((req, res, next) => {
  const requestId = crypto.randomUUID();
  const started = Date.now();
  res.setHeader("X-Request-Id", requestId);
  res.on("finish", () => {
    if (res.statusCode >= 500)
      logEvent("http_error", {
        requestId,
        status: res.statusCode,
        durationMs: Date.now() - started,
      });
  });
  next();
});

// بعد فشل الحفظ لا نخدم حالة ذاكرة قد تختلف عن التخزين المعتمد.
app.use((req, res, next) => {
  if (!storage.isHealthy()) return res.status(503).json({ error: "التخزين غير متاح مؤقتًا" });
  next();
});
// يشارك فحص التخزين بين طلبات المراقبة المتقاربة لتقليل استدعاءات Redis.
let readinessCheck;
let readinessUntil = 0;
let lastReadiness;
app.get("/readyz", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!readinessCheck || Date.now() >= readinessUntil) {
    readinessUntil = Date.now() + 15000;
    readinessCheck = storage.checkReady().catch(() => false);
  }
  const ready = await readinessCheck;
  if (ready !== lastReadiness) {
    logEvent("readiness", { ready });
    lastReadiness = ready;
  }
  res.status(ready && storage.isHealthy() ? 200 : 503).json({
    ready: ready && storage.isHealthy(),
    version: /^[a-f0-9]{40}$/i.test(process.env.RENDER_GIT_COMMIT || "")
      ? process.env.RENDER_GIT_COMMIT
      : "local",
  });
});
app.disable("x-powered-by");
app.set("trust proxy", config.isProduction ? 1 : false);
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self'; style-src-attr 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
  );
  if (config.isProduction) {
    if (req.secure || req.get("x-forwarded-proto") === "https")
      res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  }
  if (["POST", "PATCH", "DELETE"].includes(req.method)) {
    const origin = req.get("origin");
    if (!origin || origin !== `${req.protocol}://${req.get("host")}`)
      return res.status(403).json({ error: "مصدر الطلب غير صالح" });
  }
  next();
});
// يحد عدد عمليات API المعدلة الجارية قبل قراءة أجسامها الكبيرة أو تعديل البيانات.
// الطلب المرفوض هنا لم يبدأ تنفيذه، ويمكن للعميل إعادة المحاولة لاحقًا.
const maxConcurrentWrites = 32;
let activeWrites = 0;
app.use("/api", (req, res, next) => {
  if (!["POST", "PATCH", "DELETE", "PUT"].includes(req.method)) return next();
  if (activeWrites >= maxConcurrentWrites) {
    res.setHeader("Retry-After", "2");
    return res.status(503).json({ error: "الخادم مشغول مؤقتًا، حاول مرة أخرى بعد قليل" });
  }
  activeWrites++;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    activeWrites--;
  };
  res.once("finish", release);
  res.once("close", release);
  next();
});
app.use(express.json({ limit: "5mb" }));
const sessionOptions = {
  // اسم ملف تعريف الجلسة داخلي وموروث؛ إبقاؤه يمنع تسجيل خروج جميع المستخدمين.
  name: "nawa.sid",
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    maxAge: 8 * 60 * 60 * 1000,
  },
};
if (redisUrl) sessionOptions.store = new EncryptedUpstashSessionStore();
else if (!config.isProduction) sessionOptions.store = new EncryptedFileSessionStore();
app.use(session(sessionOptions));
// لون شاشة التحميل يأتي من الثيم المحفوظ قبل تشغيل JavaScript لمنع وميض اللون القديم.
app.get("/api/public/boot-theme.css", (req, res) => {
  const settings = db?.settings || {};
  const assigned = ThemeSystem.FIXED_THEMES.find((theme) => theme.id === settings.adminTheme)?.config || ThemeSystem.DEFAULT_THEME;
  const overrides = settings.adminThemeOverrides || {};
  const surface = req.session?.user?.role === "admin" ? "dashboard" : "login";
  const css = ["light", "dark"].map((mode) => {
    const colors = ThemeSystem.resolve(ThemeSystem.DEFAULT_THEME, assigned, overrides, surface, "", mode).colors;
    const valid = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || "") ? value : fallback;
    const background = valid(colors.background, "#F5F2E9"), text = valid(colors.text, "#321D20");
    return `:root{--color-paper:${background};--color-ink:${text}}.boot{background-color:${background};color:${text}}`;
  });
  const appearance = overrides.appearance || assigned.appearance || "system";
  res.setHeader("Cache-Control", "no-store");
  const logoMode = appearance === "dark"
    ? ".boot .boot-logo-light{display:none}.boot .boot-logo-dark{display:block}"
    : appearance === "light"
      ? ".boot .boot-logo-light{display:block}.boot .boot-logo-dark{display:none}"
      : "";
  const colors = appearance === "dark" ? css[1] : appearance === "light" ? css[0] : `${css[0]}\n@media(prefers-color-scheme:dark){${css[1]}}`;
  res.type("text/css").send(`${colors}\n${logoMode}`);
});
app.use(
  express.static(path.join(__dirname, "public"), {
    extensions: ["html"],
    setHeaders(res, filePath) {
      if (/\.(?:html|js|css)$/i.test(filePath)) res.setHeader("Cache-Control", "no-store");
    },
  }),
);

const attempts = new Map();
const pruneAttempts = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of attempts) if (bucket.until < now) attempts.delete(key);
}, 60_000);
pruneAttempts.unref();
app.use("/api", async (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  const segments = req.path.split("/").filter(Boolean),
    root = segments[0] || "other";
  const routeGroup = ["auth", "admin", "shop", "public"].includes(root)
    ? `${root}/${segments[1] || ""}`
    : "other";
  const key = `step:rate:${req.ip}:${routeGroup}`;
  const now = Date.now();
  const windowMs =
    req.path === "/auth/login" || req.path === "/auth/verify-2fa" ? 15 * 60_000 : 60_000;
  const limit = req.path === "/auth/login" || req.path === "/auth/verify-2fa" ? 10 : 180;
  if (redisUrl) {
    try {
      const count = await storage.incrementRateLimit(key, Math.ceil(windowMs / 1000));
      if (count > limit) return res.status(429).json({ error: "محاولات كثيرة، حاول لاحقاً" });
      return next();
    } catch {
      console.error("Rate limiter storage unavailable");
      return res.status(503).json({ error: "خدمة الحماية غير متاحة مؤقتًا" });
    }
  }
  let bucket = attempts.get(key);
  if (!bucket || bucket.until < now) {
    if (attempts.size >= 20_000)
      for (const [bucketKey, current] of attempts)
        if (current.until < now) attempts.delete(bucketKey);
    if (attempts.size >= 20_000)
      return res.status(429).json({ error: "خدمة الحماية مشغولة، حاول لاحقاً" });
    bucket = { count: 0, until: now + windowMs };
  }
  if (++bucket.count > limit) return res.status(429).json({ error: "محاولات كثيرة، حاول لاحقاً" });
  attempts.set(key, bucket);
  next();
});
const {
  allShopSections,
  safeImage,
  shopSections,
  validSubscriptionDate,
  subscriptionDaysRemaining,
  subscriptionExpired,
  cleanText,
  googleUrl,
} = require("./services/validation.js");

const { requireLogin, requireAdmin, requireShop } = require("./services/access-control.js")({
  getDb: () => db,
  subscriptionExpired,
});

const {
  safeCustomFont,
  customFontById,
  makeThemeSystem,
  validThemeId,
  fixedThemeById,
  resolveFixedThemeId,
  publicThemeCatalog,
  safeThemeConfig,
  sanitizeThemeOverride,
  sanitizeShopThemeState,
  resolveThemeData,
  isKnownTheme,
} = require("./services/theme-settings.js")({ ThemeSystem, cleanText, safeImage, getDb: () => db });
const statuses = ["queued", "preparing", "ready", "completed"];
const statusLabels = {
  queued: "استلمنا طلبك",
  preparing: "جاري التحضير",
  ready: "جاهز للاستلام",
  completed: "تم التسليم",
};

const customerCardStyles = ["split", "vertical", "compact", "editorial"];
const catalogImages = ["/assets/stap/product-placeholder.svg"];
const productImage = () => catalogImages[0];
const { safeShop, publicScreenShop, sanitizeItem, safeOrder, manageShopItems } =
  require("./services/shop-data.js")({
    getDb: () => db,
    subscriptionDaysRemaining,
    validSubscriptionDate,
    resolveFixedThemeId,
    sanitizeThemeOverride,
    safeImage,
    customerCardStyles,
    shopSections,
    resolveThemeData,
    catalogImages,
    productImage,
    cleanText,
    saveDb,
    screenUrl,
  });
const { defaultBranding, publicBranding } = require("./services/branding.js")({
  getDb: () => db,
  safeImage,
});

const { chatForShop } = require("./services/chat-service.js")({
  getDb: () => db,
  saveDb,
  cleanText,
});

// واجهات المتجر: المحادثة، الطلبات، الأصناف، والإعدادات الخاصة به

const { createOrderForShop, updateOrderStatus } = require("./services/order-service.js")({
  getDb: () => db,
  saveDb,
  cleanText,
  catalogImages,
  productImage,
  statuses,
  safeOrder,
  pushReady,
  webPush,
  appBaseUrl,
});

// تسجيل المسارات بعد تهيئة الخدمات، مع إبقاء ترتيبها داخل كل مجموعة.
require("./routes/auth.js")({
  app,
  cleanText,
  requireLogin,
  subscriptionExpired,
  verifyPassword,
  verifyTotp,
  getDb: () => db,
});

require("./routes/admin.js")({
  QRCode,
  allShopSections,
  app,
  base32Encode,
  chatForShop,
  cleanText,
  createOrderForShop,
  crypto,
  customerCardStyles,
  defaultBranding,
  fixedThemeById,
  googleUrl,
  hashPassword,
  isKnownTheme,
  manageShopItems,
  publicBranding,
  publicThemeCatalog,
  requireAdmin,
  requireLogin,
  resolveFixedThemeId,
  safeImage,
  safeOrder,
  safeShop,
  sanitizeItem,
  sanitizeShopThemeState,
  sanitizeThemeOverride,
  saveDb,
  subscriptionExpired,
  updateOrderStatus,
  validPassword,
  validSubscriptionDate,
  verifyPassword,
  verifyTotp,
  getDb: () => db,
});

require("./routes/shop.js")({
  screenUrl,
  app,
  chatForShop,
  cleanText,
  createOrderForShop,
  customerCardStyles,
  manageShopItems,
  publicThemeCatalog,
  requireLogin,
  requireShop,
  resolveFixedThemeId,
  resolveThemeData,
  safeImage,
  safeOrder,
  safeShop,
  saveDb,
  shopSections,
  subscriptionDaysRemaining,
  updateOrderStatus,
  validSubscriptionDate,
  getDb: () => db,
});

require("./routes/public.js")({
  validScreen,
  scanToken,
  validScan,
  QRCode,
  app,
  appBaseUrl,
  customFontById,
  customerCardStyles,
  publicBranding,
  publicScreenShop,
  pushReady,
  resolveFixedThemeId,
  resolveThemeData,
  safeImage,
  sanitizeThemeOverride,
  saveDb,
  statusLabels,
  subscriptionExpired,
  vapidPublicKey,
  getDb: () => db,
});

require("./services/commerce.js")({ app, requireLogin, requireAdmin, getDb: () => db, saveDb });
app.get("*all", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.use((err, req, res, next) => {
  logEvent("unhandled_error", { type: err.name || "Error" });
  if (!res.headersSent) res.status(500).json({ error: "حدث خطأ غير متوقع" });
});
// يبدأ الخادم بعد تحميل النسخة الأحدث من التخزين وتهيئة البيانات الافتراضية.
async function start() {
  const remote = await loadRemoteDb();
  if (remote) db = remote;
  const changed = normalizeAndSeedDb({
    db,
    config,
    allShopSections,
    catalogImages,
    cleanText,
    customerCardStyles,
    fixedThemeById,
    makeThemeSystem,
    productImage,
    renameLegacyBrand,
    resolveFixedThemeId,
    safeCustomFont,
    safeThemeConfig,
    sanitizeShopThemeState,
    sanitizeThemeOverride,
    validThemeId,
  });
  if (changed || (redisUrl && !remote)) await saveDb();
  const port = config.port;
  httpServer = app.listen(port, process.env.HOST || "0.0.0.0", () =>
    console.log(`STEP جاهز على http://localhost:${port}`),
  );
  httpServer.on("error", (error) => {
    console.error(`تعذر تشغيل خادم HTTP على المنفذ ${port}:`, error.message);
    process.exitCode = 1;
  });
  let stopping = false;
  const shutdown = (signal) => {
    if (stopping) return;
    stopping = true;
    logEvent("shutdown", { signal });
    const deadline = setTimeout(() => process.exit(1), 15000);
    deadline.unref();
    httpServer.close(async () => {
      try {
        await storage.flush();
        process.exitCode = 0;
      } catch {
        logEvent("shutdown_storage_error");
        process.exitCode = 1;
      } finally {
        clearTimeout(deadline);
      }
    });
    httpServer.closeIdleConnections?.();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}
start().catch((error) => {
  console.error("Startup failed:", error.message);
  process.exitCode = 1;
});

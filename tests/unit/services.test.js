/**
 * اختبارات خدمات مستقلة لكلمات المرور والتخزين والجلسات.
 * تعمل على مجلد مؤقت ولا تستخدم إعدادات الإنتاج.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  hashPassword,
  verifyPassword,
  validPassword,
  base32Encode,
  verifyTotp,
} = require("../../services/credentials.js");
const createEncryptedStorage = require("../../services/encrypted-storage.js");
const createSessionStores = require("../../services/session-stores.js");
const { verifyBackup } = require("../../scripts/encrypted-backup.js");
const { backup: backupUpstash } = require("../../scripts/backup-upstash.js");

test("اشتقاق كلمة المرور والتحقق من رمز المصادقة", () => {
  const hash = hashPassword("local-test-password");
  assert.ok(validPassword("local-test-password"));
  assert.ok(verifyPassword("local-test-password", hash));
  assert.ok(!verifyPassword("wrong-password", hash));
  const secret = Buffer.from("12345678901234567890");
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const digest = crypto.createHmac("sha1", secret).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  const code = String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, "0");
  assert.ok(verifyTotp(base32Encode(secret), code));
  assert.ok(!verifyTotp(base32Encode(secret), "invalid"));
});

test("حفظ الحالة المشفرة واستعادتها والجلسة المحلية", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "step-services-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const config = {
    dataDir: directory,
    sessionSecret: crypto.randomBytes(48).toString("hex"),
    redisUrl: "",
    redisToken: "",
  };
  let db = { users: [], shops: [{ id: "test-shop" }], orders: [] };
  const storage = createEncryptedStorage({ config, getDb: () => db });
  await storage.saveDb();
  assert.deepEqual(storage.readDb(), db);
  const backup = fs.readFileSync(path.join(directory, "nawa.enc"), "utf8");
  const { checkRestore } = require("../../scripts/restore-check.js");
  assert.deepEqual(checkRestore(backup, config.sessionSecret), {
    users: db.users.length,
    shops: db.shops.length,
    orders: db.orders.length,
  });
  assert.throws(() => checkRestore(backup, "incorrect-secret"));
  assert.ok(verifyBackup(backup, config.sessionSecret));
  assert.throws(() => verifyBackup(backup, "wrong-secret".repeat(4)));
  const backupFile = await backupUpstash(
    {
      url: "https://example.invalid",
      token: "test",
      secret: config.sessionSecret,
      directory: path.join(directory, "backups"),
    },
    async () => ({ ok: true, json: async () => ({ result: backup }) }),
  );
  assert.equal(fs.readFileSync(backupFile, "utf8"), backup);
  const restoreDir = path.join(directory, "restore-test");
  fs.mkdirSync(restoreDir);
  fs.copyFileSync(path.join(directory, "nawa.enc"), path.join(restoreDir, "nawa.enc"));
  const restoredStorage = createEncryptedStorage({
    config: { ...config, dataDir: restoreDir },
    getDb: () => db,
  });
  assert.deepEqual(restoredStorage.readDb(), db);
  assert.ok(!fs.readFileSync(path.join(directory, "nawa.enc"), "utf8").includes("test-shop"));
  db = { ...db, orders: [{ id: "test-order" }] };
  await storage.saveDb();
  assert.deepEqual(storage.readDb(), db);
  const wrongKey = createEncryptedStorage({
    config: { ...config, sessionSecret: crypto.randomBytes(48).toString("hex") },
    getDb: () => db,
  });
  assert.throws(() => wrongKey.readDb());
  const { EncryptedFileSessionStore } = createSessionStores({
    config,
    upstashCommand: () => {
      throw new Error("Unexpected remote access");
    },
  });
  const sessions = new EncryptedFileSessionStore();
  const session = { user: { id: "test-user" }, cookie: { expires: new Date(Date.now() + 60000) } };
  await new Promise((resolve, reject) =>
    sessions.set("test-session", session, (error) => (error ? reject(error) : resolve())),
  );
  const restored = await new Promise((resolve, reject) =>
    sessions.get("test-session", (error, value) => (error ? reject(error) : resolve(value))),
  );
  assert.equal(restored.user.id, "test-user");
});

test("مخزن جلسات Upstash يستخدم الإعدادات ويشفر المحتوى", async (t) => {
  let written;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    written = { url, options };
    return { ok: true, json: async () => ({ result: "OK" }) };
  });
  const config = {
    sessionSecret: crypto.randomBytes(48).toString("hex"),
    redisUrl: "https://example.invalid",
    redisToken: "local-test-token",
  };
  const { EncryptedUpstashSessionStore } = createSessionStores({
    config,
    upstashCommand: async () => written.options.body,
  });
  const store = new EncryptedUpstashSessionStore();
  await new Promise((resolve, reject) =>
    store.set("test", { user: { id: "test-user" } }, (error) =>
      error ? reject(error) : resolve(),
    ),
  );
  assert.ok(written.url.startsWith(config.redisUrl + "/set/"));
  assert.equal(written.options.headers.Authorization, "Bearer " + config.redisToken);
  assert.ok(!written.options.body.includes("test-user"));
  const value = await new Promise((resolve, reject) =>
    store.get("test", (error, result) => (error ? reject(error) : resolve(result))),
  );
  assert.equal(value.user.id, "test-user");
});

test("الكتابة المتزامنة ترفض النسخة القديمة وتوقف التخزين عند التعارض", async (t) => {
  let remote = null;
  let fail = false;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (fail) throw new Error("offline");
    if (options.method === "GET") return { ok: true, json: async () => ({ result: remote }) };
    const [command, , , , expected, value] = JSON.parse(options.body);
    assert.equal(command, "EVAL");
    const accepted = (remote || "") === expected;
    if (accepted) remote = value;
    return { ok: true, json: async () => ({ result: accepted ? 1 : 0 }) };
  });
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "step-cas-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const config = {
    sessionSecret: crypto.randomBytes(48).toString("hex"),
    redisUrl: "https://example.invalid",
    redisToken: "test",
  };
  let a = { users: [], shops: [], orders: [] },
    b;
  const first = createEncryptedStorage({
    config: { ...config, dataDir: path.join(root, "a") },
    getDb: () => a,
  });
  const second = createEncryptedStorage({
    config: { ...config, dataDir: path.join(root, "b") },
    getDb: () => b,
  });
  await first.loadRemoteDb();
  await first.saveDb();
  assert.equal(await first.checkReady(), true);
  b = await second.loadRemoteDb();
  a.orders.push({ id: "first" });
  await first.saveDb();
  assert.equal(await second.checkReady(), false);
  b.orders.push({ id: "stale" });
  await assert.rejects(second.saveDb());
  assert.equal(second.isHealthy(), false);
  assert.deepEqual((await second.loadRemoteDb()).orders, [{ id: "first" }]);
  fail = true;
  assert.equal(await first.checkReady(), false);
  await assert.rejects(first.saveDb());
  assert.equal(first.isHealthy(), false);
});

test("عداد الحماية يستخدم عملية ذرية ويرفض فشل التخزين", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "step-rate-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  let command;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    command = JSON.parse(options.body);
    return { ok: true, json: async () => ({ result: 2 }) };
  });
  const storage = createEncryptedStorage({
    config: {
      dataDir: root,
      sessionSecret: crypto.randomBytes(48).toString("hex"),
      redisUrl: "https://example.invalid",
      redisToken: "test",
    },
    getDb: () => ({}),
  });
  assert.equal(await storage.incrementRateLimit("test-key", 60), 2);
  assert.equal(command[0], "EVAL");
  assert.deepEqual(command.slice(2), [1, "test-key", "60"]);
});

test("فحص النشر يتحقق من الجاهزية والنسخة دون تعديل البيانات", async () => {
  const { checkDeployment } = require("../../scripts/check-deployment.js");
  const calls = [];
  const request = async (url) => {
    calls.push(url.pathname);
    return url.pathname === "/readyz"
      ? { ok: true, json: async () => ({ ready: true, version: "abc" }) }
      : { ok: true, text: async () => '<script src="/scripts/app.js"></script>' };
  };
  assert.equal(await checkDeployment("https://example.invalid", "abc", request), true);
  assert.deepEqual(calls, ["/readyz", "/"]);
  await assert.rejects(checkDeployment("http://example.invalid", "", request));
});
test("نسخة الشعار تتبع سطوع خلفية السطح", () => {
  const contrast = require("../../public/scripts/logo-contrast.js");
  assert.equal(contrast.modeForColor([245, 242, 233]), "light");
  assert.equal(contrast.modeForColor([25, 20, 22]), "dark");
  const parent = { parentElement: null, background: "rgb(240, 240, 240)" };
  const child = { parentElement: parent, background: "rgba(0, 0, 0, 0.5)" };
  assert.deepEqual(contrast.backgroundForElement(child, (el) => ({ backgroundColor: el.background })), [120, 120, 120]);
});

test("نص البانر يتبع سطوع الصورة ويحصل على خلفية داعمة عند الحاجة", () => {
  const contrast = require("../../public/scripts/logo-contrast.js");
  const palette = [[25, 20, 22], [245, 242, 233]];
  assert.deepEqual(contrast.bannerTextStyle([[15, 18, 20]], palette).color, palette[1]);
  assert.deepEqual(contrast.bannerTextStyle([[250, 248, 240]], palette).color, palette[0]);
  const mixed = contrast.bannerTextStyle([[0, 0, 0], [255, 255, 255]], palette);
  assert.ok(mixed.opacity > 0);
  assert.ok(mixed.scrim);
});

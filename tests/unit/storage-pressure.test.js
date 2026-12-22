/** اختبارات طابور الحفظ دون الاتصال بتخزين الإنتاج. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const createStorage = require("../../services/encrypted-storage.js");

test("250 حفظًا متزامنًا تُجمع دون إنشاء 250 لقطة وتستعاد جميع الطلبات", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "step-storage-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const config = {
    dataDir: directory,
    sessionSecret: crypto.randomBytes(48).toString("hex"),
    redisUrl: "https://example.invalid",
    redisToken: "test-only",
  };
  let remote = null,
    writes = 0,
    active = 0,
    peak = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (options.method === "GET") return { ok: true, json: async () => ({ result: remote }) };
    const command = JSON.parse(options.body);
    assert.equal(command[0], "EVAL");
    active++;
    peak = Math.max(peak, active);
    writes++;
    await new Promise((resolve) => setTimeout(resolve, 20));
    const matches = (remote || "") === command[4];
    if (matches) remote = command[5];
    active--;
    return { ok: true, json: async () => ({ result: matches ? 1 : 0 }) };
  });
  const db = { users: [], shops: [{ id: "shop", image: "x".repeat(1024 * 1024) }], orders: [] };
  const storage = createStorage({ config, getDb: () => db });
  await storage.loadRemoteDb();
  const saves = [];
  for (let i = 0; i < 250; i++) {
    db.orders.push({ id: String(i), item: "coffee" });
    saves.push(storage.saveDb());
  }
  await Promise.all(saves);
  await storage.flush();
  assert.equal(peak, 1);
  assert.ok(writes <= 2, `Expected at most two snapshots, got ${writes}`);
  assert.equal(storage.readDb().orders.length, 250);
  const restored = createStorage({ config, getDb: () => ({}) });
  assert.deepEqual((await restored.loadRemoteDb()).orders, db.orders);
});

test("فشل الحفظ البعيد يرفض جميع المنتظرين ويغلق التخزين عند الخطأ", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "step-storage-fail-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => ({ result: 0 }) }));
  const storage = createStorage({
    config: {
      dataDir: directory,
      sessionSecret: "a".repeat(48),
      redisUrl: "https://example.invalid",
      redisToken: "test-only",
    },
    getDb: () => ({ orders: [] }),
  });
  const results = await Promise.allSettled(Array.from({ length: 20 }, () => storage.saveDb()));
  assert.ok(results.every((result) => result.status === "rejected"));
  assert.equal(storage.isHealthy(), false);
  await assert.rejects(storage.saveDb());
});

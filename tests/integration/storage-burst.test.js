/** ذروة HTTP معزولة تتحقق من سلامة الطلبات بعد إعادة التشغيل. */
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const { spawn } = require("node:child_process");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test("ذروة 250 محاولة لا تسقط الخادم وتحفظ الطلبات المقبولة بعد إعادة التشغيل", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "step-burst-"));
  const listener = net.createServer();
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const base = `http://127.0.0.1:${port}`;
  const secret = crypto.randomBytes(48).toString("hex");
  const password = crypto.randomBytes(24).toString("hex");
  let child;
  async function stop() {
    if (!child || child.exitCode !== null) return;
    const exit = new Promise((resolve) => child.once("exit", resolve));
    child.kill();
    await exit;
  }
  t.after(async () => {
    await stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  async function start() {
    child = spawn(process.execPath, ["server.js"], {
      cwd: path.resolve(__dirname, "../.."),
      stdio: "ignore",
      env: {
        ...process.env,
        NODE_ENV: "development",
        PORT: String(port),
        BASE_URL: base,
        DATA_DIR: dir,
        SESSION_SECRET: secret,
        BOOTSTRAP_ADMIN_USERNAME: "burst-admin",
        BOOTSTRAP_ADMIN_PASSWORD: password,
        UPSTASH_REDIS_REST_URL: "",
        UPSTASH_REDIS_REST_TOKEN: "",
        VAPID_PUBLIC_KEY: "",
        VAPID_PRIVATE_KEY: "",
        VAPID_SUBJECT: "",
      },
    });
    for (let i = 0; i < 100; i++) {
      try {
        if ((await fetch(base + "/readyz")).ok) return;
      } catch {}
      if (child.exitCode !== null) break;
      await sleep(100);
    }
    throw new Error("Isolated server did not start");
  }
  async function request(route, method = "GET", body, cookie) {
    const res = await fetch(base + route, {
      method,
      headers: {
        Origin: base,
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return {
      status: res.status,
      data: await res.json().catch(() => null),
      cookie: res.headers.getSetCookie()[0]?.split(";")[0],
    };
  }
  await start();
  const admin = await request("/api/auth/login", "POST", { username: "burst-admin", password });
  assert.equal(admin.status, 200);
  const shops = [];
  for (let i = 0; i < 5; i++) {
    const username = `burst-shop-${i}`;
    const shop = await request(
      "/api/admin/shops",
      "POST",
      {
        name: `Burst shop ${i}`,
        username,
        password,
        orderMode: "custom",
        subscriptionEndDate: "2099-12-31",
      },
      admin.cookie,
    );
    assert.equal(shop.status, 201);
    const session = await request("/api/auth/login", "POST", { username, password });
    assert.equal(session.status, 200);
    shops.push({ id: shop.data.shop.id, cookie: session.cookie });
  }
  const results = await Promise.all(
    Array.from({ length: 250 }, (_, i) =>
      request(
        "/api/shop/orders",
        "POST",
        {
          cashierEntry: true,
          externalReference: String(3001 + i),
          requestKey: `burst-test-key-${String(i).padStart(5, "0")}`,
        },
        shops[Math.floor(i / 50)].cookie,
      ),
    ),
  );
  assert.ok(results.every((r) => [201, 429, 503].includes(r.status)));
  const accepted = results.filter((r) => r.status === 201).map((r) => r.data.order.id);
  assert.ok(accepted.length > 0);
  assert.equal(new Set(accepted).size, accepted.length);
  assert.equal((await request("/readyz")).status, 200);
  await stop();
  await start();
  const newAdmin = await request("/api/auth/login", "POST", { username: "burst-admin", password });
  assert.equal(newAdmin.status, 200);
  const orders = [];
  for (const shop of shops) {
    const stored = await request(
      `/api/admin/shops/${shop.id}/orders`,
      "GET",
      undefined,
      newAdmin.cookie,
    );
    assert.equal(stored.status, 200);
    orders.push(...stored.data.orders);
  }
  assert.ok(accepted.every((id) => orders.some((order) => order.id === id)));
  assert.equal(orders.length, accepted.length);
  assert.equal(new Set(orders.map((order) => order.number)).size, orders.length);
});

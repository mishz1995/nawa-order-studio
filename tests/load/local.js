/** اختبار حمل محدود على خادم مؤقت فقط، دون الاتصال بأي قاعدة خارجية. */
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { performance } = require("node:perf_hooks");

async function main() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "step-load-"));
  const listener = net.createServer();
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const base = `http://127.0.0.1:${port}`;
  const password = crypto.randomBytes(24).toString("hex");
  const server = spawn(process.execPath, ["server.js"], {
    cwd: path.resolve(__dirname, "../.."),
    stdio: "ignore",
    env: {
      ...process.env,
      NODE_ENV: "development",
      PORT: String(port),
      BASE_URL: base,
      DATA_DIR: directory,
      SESSION_SECRET: crypto.randomBytes(48).toString("hex"),
      BOOTSTRAP_ADMIN_USERNAME: "load-admin",
      BOOTSTRAP_ADMIN_PASSWORD: password,
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      VAPID_PUBLIC_KEY: "",
      VAPID_PRIVATE_KEY: "",
      VAPID_SUBJECT: "",
    },
  });
  let cookie;
  async function request(route, method = "GET", body, session = cookie) {
    return fetch(base + route, {
      method,
      signal: AbortSignal.timeout(20000),
      headers: {
        Origin: base,
        ...(session ? { Cookie: session } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try {
        if ((await request("/readyz")).ok) {
          ready = true;
          break;
        }
      } catch {}
      if (server.exitCode !== null) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.ok(ready, "Local server did not start");
    const login = await request("/api/auth/login", "POST", { username: "load-admin", password });
    assert.equal(login.status, 200);
    cookie = login.headers.get("set-cookie").split(";")[0];
    const shop = await request("/api/admin/shops", "POST", {
      name: "Load test",
      username: "load-shop",
      password,
      subscriptionEndDate: "2099-12-31",
      orderMode: "custom",
    });
    assert.equal(shop.status, 201);
    const shopLogin = await request(
      "/api/auth/login",
      "POST",
      { username: "load-shop", password },
      "",
    );
    assert.equal(shopLogin.status, 200);
    cookie = shopLogin.headers.get("set-cookie").split(";")[0];
    const times = [];
    let next = 0;
    await Promise.all(
      Array.from({ length: 16 }, async () => {
        while (next < 24) {
          const index = next++;
          const response = await request("/api/shop/orders", "POST", {
            cashierEntry: true,
            externalReference: String(1000 + index),
          });
          assert.equal(response.status, 201);
        }
      }),
    );
    next = 0;
    await Promise.all(
      Array.from({ length: 16 }, async () => {
        while (next++ < 120) {
          const start = performance.now();
          const response = await request("/api/shop/orders");
          assert.equal(response.status, 200);
          const data = await response.json();
          assert.equal(data.orders.length, 24);
          times.push(performance.now() - start);
        }
      }),
    );
    times.sort((a, b) => a - b);
    console.log(
      JSON.stringify({
        orders: 24,
        reads: times.length,
        concurrency: 16,
        p50Ms: Math.round(times[Math.floor(times.length * 0.5)]),
        p95Ms: Math.round(times[Math.floor(times.length * 0.95)]),
      }),
    );
  } finally {
    if (server.exitCode === null) {
      const exited = new Promise((resolve) => server.once("exit", resolve));
      server.kill();
      await exited;
    }
    fs.rmSync(directory, { recursive: true, force: true });
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

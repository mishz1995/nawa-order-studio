/**
 * اختبار تكامل محلي معزول. ينشئ مجلدًا مؤقتًا وأسرارًا عشوائية
 * ولا يتصل بتخزين الإنتاج أو خدمات الإشعارات.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

// يولّد رمز TOTP للاختبار من سر الإعداد المؤقت دون طباعته.
function totp(secret) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0,
    value = 0;
  const bytes = [];
  for (const char of secret) {
    value = (value << 5) | alphabet.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >>> bits) & 255);
    }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const digest = crypto.createHmac("sha1", Buffer.from(bytes)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, "0");
}

async function availablePort() {
  const listener = net.createServer();
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  return port;
}

test("رحلة الطلب وعزل المتاجر والثيمات في بيئة مستقلة", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "step-test-"));
  const port = await availablePort();
  const base = `http://127.0.0.1:${port}`;
  const password = crypto.randomBytes(24).toString("hex");
  const secret = crypto.randomBytes(48).toString("hex");
  const display = require("../../services/display-tokens.js")(secret);
  const child = spawn(process.execPath, ["server.js"], {
    cwd: path.resolve(__dirname, "../.."),
    env: {
      ...process.env,
      NODE_ENV: "development",
      PORT: String(port),
      DATA_DIR: directory,
      BASE_URL: base,
      SESSION_SECRET: secret,
      BOOTSTRAP_ADMIN_USERNAME: "test-admin",
      BOOTSTRAP_ADMIN_PASSWORD: password,
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      VAPID_PUBLIC_KEY: "",
      VAPID_PRIVATE_KEY: "",
      VAPID_SUBJECT: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr.on("data", (chunk) => {
    output += chunk;
  });
  t.after(async () => {
    if (child.exitCode === null) {
      const exited = new Promise((resolve) => child.once("exit", resolve));
      child.kill();
      await exited;
    }
    fs.rmSync(directory, { recursive: true, force: true });
  });
  async function request(route, method = "GET", body, cookie) {
    const response = await fetch(base + route, {
      method,
      redirect: "manual",
      headers: {
        Origin: base,
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => null);
    return {
      status: response.status,
      data,
      cookie: response.headers.get("set-cookie")?.split(";")[0],
    };
  }
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      if ((await request("/healthz")).status === 200) {
        ready = true;
        break;
      }
    } catch {}
    if (child.exitCode !== null) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(ready, `لم يبدأ الخادم المعزول: ${output}`);
  assert.equal((await request("/readyz")).status, 200);
  const admin = await request("/api/auth/login", "POST", { username: "test-admin", password });
  assert.equal(admin.status, 200);
  assert.ok(admin.cookie);
  // شعار التحميل موجود في HTML قبل تنفيذ JavaScript، ويعود للشعار الافتراضي عند غياب الرفع.
  const entryHtml = await (await fetch(base)).text();
  assert.match(entryHtml, /class="boot-logo boot-logo-light"/);
  assert.match(entryHtml, /class="boot-logo boot-logo-dark"/);
  const defaultLogo = await fetch(`${base}/api/public/boot-logo?mode=dark`, { redirect: "manual" });
  assert.equal(defaultLogo.status, 302);
  assert.equal(defaultLogo.headers.get("location"), "/assets/stap/logo-dark.svg");
  const logo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
  assert.equal((await request("/api/admin/settings", "PATCH", { branding: { appLogoLight: logo } }, admin.cookie)).status, 200);
  const uploadedLogo = await fetch(`${base}/api/public/boot-logo?mode=light`);
  assert.equal(uploadedLogo.headers.get("content-type").split(";")[0], "image/png");
  assert.deepEqual(Buffer.from(await uploadedLogo.arrayBuffer()), Buffer.from(logo.split(",")[1], "base64"));
  assert.equal((await request("/api/admin/settings", "PATCH", { branding: { appIcon: logo } }, admin.cookie)).status, 200);
  const icon = await fetch(`${base}/api/public/brand-icon`);
  assert.equal(icon.headers.get("content-type").split(";")[0], "image/png");
  assert.deepEqual(Buffer.from(await icon.arrayBuffer()), Buffer.from(logo.split(",")[1], "base64"));
  // يجب أن تبقى العبارات الأطول من 120 حرفًا مطابقة للنص المعروض.
  const longSource = "الأدمن سوبر أدمن: صلاحية كاملة لإدارة حسابات المتاجر وأصنافها وطلباتها وتصميمها. رابط تقييم Google Maps يحدده الأدمن فقط.";
  assert.ok(longSource.length > 120);
  const savedCopy = await request("/api/admin/settings", "PATCH", { textOverrides: { [longSource]: "123123" } }, admin.cookie);
  assert.equal(savedCopy.status, 200);
  const publicCopy = await request("/api/public/settings");
  assert.equal(publicCopy.data.settings.textOverrides[longSource], "123123");
  const createShop = (name, username) =>
    request(
      "/api/admin/shops",
      "POST",
      {
        name,
        username,
        password,
        subscriptionEndDate: "2099-12-31",
        orderMode: "custom",
      },
      admin.cookie,
    );
  const first = await createShop("متجر الاختبار الأول", "test-first");
  const second = await createShop("متجر الاختبار الثاني", "test-second");
  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  const login = (username) => request("/api/auth/login", "POST", { username, password });
  const firstSession = await login("test-first");
  const secondSession = await login("test-second");
  assert.equal(firstSession.status, 200);
  assert.equal(secondSession.status, 200);
  const shopLogoUpdate = await request("/api/shop/settings", "PATCH", { logoLight: logo }, firstSession.cookie);
  assert.equal(shopLogoUpdate.status, 200);
  const firstConfig = await request("/api/shop/config", "GET", undefined, firstSession.cookie);
  const secondConfig = await request("/api/shop/config", "GET", undefined, secondSession.cookie);
  assert.equal(firstConfig.data.shop.logoLight, logo);
  assert.equal(secondConfig.data.shop.logoLight, "");
  const createOrder = (cookie, externalReference) =>
    request(
      "/api/shop/orders",
      "POST",
      {
        cashierEntry: true,
        externalReference,
      },
      cookie,
    );
  const order = await createOrder(firstSession.cookie, "1001");
  const other = await createOrder(secondSession.cookie, "1002");
  assert.equal(order.status, 201);
  assert.equal(other.status, 201);
  assert.equal((await createOrder(firstSession.cookie, "1001")).status, 409);
  const simultaneous = await Promise.all([
    createOrder(firstSession.cookie, "1003"),
    createOrder(firstSession.cookie, "1003"),
  ]);
  assert.deepEqual(simultaneous.map((result) => result.status).sort(), [201, 409]);
  const retryBody = {
    cashierEntry: true,
    externalReference: "1004",
    requestKey: "test-request-key-1004",
  };
  const retried = await Promise.all(
    Array.from({ length: 10 }, () =>
      request("/api/shop/orders", "POST", retryBody, firstSession.cookie),
    ),
  );
  assert.equal(retried.filter((result) => result.status === 201).length, 1);
  assert.ok(retried.every((result) => [200, 201].includes(result.status)));
  assert.equal(new Set(retried.map((result) => result.data.order.id)).size, 1);
  assert.ok(
    retried.every(
      (result) => !("requestKey" in result.data.order) && !("requestHash" in result.data.order),
    ),
  );
  assert.equal(
    (
      await request(
        "/api/shop/orders",
        "POST",
        {
          ...retryBody,
          externalReference: "1005",
        },
        firstSession.cookie,
      )
    ).status,
    409,
  );
  const rejected = await request(
    `/api/admin/shops/${first.data.shop.id}`,
    "PATCH",
    {
      name: "اسم مرفوض",
      theme: "invalid-theme",
    },
    admin.cookie,
  );
  assert.equal(rejected.status, 400);
  const shops = await request("/api/admin/shops", "GET", undefined, admin.cookie);
  assert.equal(
    shops.data.shops.find((shop) => shop.id === first.data.shop.id).name,
    "متجر الاختبار الأول",
  );
  const list = await request("/api/shop/orders", "GET", undefined, firstSession.cookie);
  assert.ok(list.data.orders.some((entry) => entry.id === order.data.order.id));
  assert.ok(!list.data.orders.some((entry) => entry.id === other.data.order.id));
  assert.equal(
    (
      await request(
        `/api/shop/orders/${other.data.order.id}`,
        "PATCH",
        {
          status: "ready",
        },
        firstSession.cookie,
      )
    ).status,
    400,
  );
  assert.equal(
    (await request("/api/admin/shops", "GET", undefined, firstSession.cookie)).status,
    403,
  );
  assert.equal((await request("/api/admin/commerce")).status, 401);
  assert.equal(
    (await request("/api/admin/commerce", "GET", undefined, firstSession.cookie)).status,
    403,
  );
  const plan = await request(
    "/api/admin/commerce/plans",
    "POST",
    {
      name: "باقة اختبار",
      amountHalalas: 9900,
      durationDays: 30,
      trialDays: 7,
    },
    admin.cookie,
  );
  assert.equal(plan.status, 201);
  assert.equal(
    (
      await request(
        "/api/admin/commerce/plans",
        "POST",
        {
          name: "غير صالح",
          amountHalalas: -1,
          durationDays: 30,
        },
        admin.cookie,
      )
    ).status,
    400,
  );
  const endDate = new Date(Date.now() + 3 * 3600000 + 2 * 86400000).toISOString().slice(0, 10);
  const assignment = { shopId: first.data.shop.id, planId: plan.data.plan.id, endDate };
  assert.equal(
    (
      await request(
        "/api/admin/commerce/subscriptions",
        "POST",
        {
          ...assignment,
          trial: true,
        },
        admin.cookie,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        "/api/admin/commerce/invoices",
        "POST",
        {
          shopId: first.data.shop.id,
        },
        admin.cookie,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await request(
        "/api/admin/commerce/subscriptions",
        "POST",
        {
          ...assignment,
          trial: false,
        },
        admin.cookie,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        "/api/admin/commerce/invoices",
        "POST",
        {
          shopId: first.data.shop.id,
        },
        admin.cookie,
      )
    ).status,
    201,
  );
  assert.equal(
    (
      await request(
        "/api/admin/commerce/subscriptions",
        "POST",
        {
          ...assignment,
          trial: false,
        },
        admin.cookie,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        "/api/admin/commerce/invoices",
        "POST",
        {
          shopId: first.data.shop.id,
        },
        admin.cookie,
      )
    ).status,
    409,
  );
  const commerce = await request("/api/admin/commerce", "GET", undefined, admin.cookie);
  assert.equal(commerce.data.report.issuedHalalas, 9900);
  assert.equal(commerce.data.paymentsEnabled, false);
  assert.equal(
    commerce.data.shops.find((shop) => shop.id === second.data.shop.id).subscription,
    null,
  );
  assert.equal(
    (
      await request(
        `/api/admin/commerce/plans/${plan.data.plan.id}`,
        "PATCH",
        {
          active: false,
        },
        admin.cookie,
      )
    ).status,
    200,
  );
  assert.equal(
    (await request("/api/admin/commerce/subscriptions", "POST", assignment, admin.cookie)).status,
    404,
  );
  for (const status of ["preparing", "ready", "completed"]) {
    const updated = await request(
      `/api/shop/orders/${order.data.order.id}`,
      "PATCH",
      {
        status,
      },
      firstSession.cookie,
    );
    assert.equal(updated.status, 200);
    assert.equal(updated.data.order.status, status);
  }
  assert.equal(
    (
      await request(
        `/api/shop/orders/${order.data.order.id}`,
        "PATCH",
        {
          status: "queued",
        },
        firstSession.cookie,
      )
    ).status,
    409,
  );
  assert.equal((await request(`/api/public/screen/${second.data.shop.slug}`)).status, 403);
  const screenAccess = new URL(display.screenUrl(second.data.shop), base).search;
  assert.equal(
    (await request(`/api/public/screen/${second.data.shop.slug}${screenAccess}`)).status,
    200,
  );
  assert.equal((await request(`/scan/${order.data.order.id}`)).status, 403);
  assert.equal(
    (await request(`/scan/${order.data.order.id}?access=${display.scanToken(order.data.order.id)}`))
      .status,
    302,
  );
  const card = await request(`/api/public/orders/${order.data.order.id}`);
  assert.equal(card.status, 200);
  assert.equal(card.data.order.status, "completed");
  const themes = await request("/api/admin/store-themes", "GET", undefined, admin.cookie);
  assert.equal(themes.status, 200);
  assert.ok(themes.data.themes.length > 0);
  const settings = await request("/api/admin/settings", "GET", undefined, admin.cookie);
  assert.equal(settings.status, 200);
  const savedTheme = await request(
    "/api/admin/themes",
    "POST",
    {
      name: "ثيم اختبار",
      baseTheme: themes.data.themes[0].id,
      themeOverrides: {},
      customerCardStyle: "split",
    },
    admin.cookie,
  );
  assert.equal(savedTheme.status, 201);
  const themePath = `/api/admin/themes/${savedTheme.data.theme.id}`;
  const themeUpdate = { themeOverrides: { surfaces: { dashboard: { light: { colors: { text: "#203541" } } } } } };
  assert.notEqual((await request(themePath, "PATCH", themeUpdate, firstSession.cookie)).status, 200);
  assert.equal((await request(themePath, "PATCH", { themeOverrides: null }, admin.cookie)).status, 400);
  const updatedTheme = await request(themePath, "PATCH", themeUpdate, admin.cookie);
  assert.equal(updatedTheme.status, 200);
  assert.equal(updatedTheme.data.theme.themeOverrides.surfaces.dashboard.light.colors.text, "#203541");
  assert.notEqual((await request(themePath, "DELETE", undefined, firstSession.cookie)).status, 200);
  const deletedTheme = await request(themePath, "DELETE", undefined, admin.cookie);
  assert.equal(deletedTheme.status, 200);
  assert.ok(!deletedTheme.data.themes.some((theme) => theme.id === savedTheme.data.theme.id));
  assert.equal((await request(themePath, "DELETE", undefined, admin.cookie)).status, 404);
  const item = await request(
    "/api/shop/items",
    "POST",
    {
      name: "قهوة",
      category: "مشروبات",
      prepMinutes: 4,
    },
    firstSession.cookie,
  );
  assert.equal(item.status, 201);
  const items = await request("/api/shop/items", "GET", undefined, firstSession.cookie);
  assert.ok(items.data.items.some((entry) => entry.id === item.data.item.id));
  const otherItems = await request("/api/shop/items", "GET", undefined, secondSession.cookie);
  assert.ok(!otherItems.data.items.some((entry) => entry.id === item.data.item.id));
  const mode = await request(
    `/api/admin/shops/${first.data.shop.id}`,
    "PATCH",
    {
      orderMode: "catalog",
    },
    admin.cookie,
  );
  assert.equal(mode.status, 200);
  const catalogOrder = await request(
    "/api/shop/orders",
    "POST",
    {
      customerName: "عميل الاختبار",
      items: [{ id: item.data.item.id, quantity: 2 }],
    },
    firstSession.cookie,
  );
  assert.equal(catalogOrder.status, 201);
  assert.equal(catalogOrder.data.order.items[0].quantity, 2);
  const chat = await request(
    "/api/shop/chat",
    "POST",
    { text: "رسالة اختبار" },
    firstSession.cookie,
  );
  assert.equal(chat.status, 201);
  const otherChat = await request("/api/shop/chat", "GET", undefined, secondSession.cookie);
  assert.ok(!otherChat.data.messages.some((entry) => entry.text === "رسالة اختبار"));
  const foreign = await fetch(base + "/api/admin/commerce/plans", {
    method: "POST",
    headers: {
      Origin: "https://foreign.invalid",
      Cookie: admin.cookie,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name: "اختبار" }),
  });
  assert.equal(foreign.status, 403);
  const otherAdminSession = await request("/api/auth/login", "POST", {
    username: "test-admin",
    password,
  });
  const replacementTheme = await request("/api/admin/themes", "POST", {
    name: "ثيم بديل", baseTheme: "stap-default", themeOverrides: {}, customerCardStyle: "split",
  }, admin.cookie);
  assert.equal(replacementTheme.status, 201);
  const removeClassic = await request("/api/admin/themes/stap-default", "DELETE", undefined, admin.cookie);
  assert.equal(removeClassic.status, 200);
  const catalog = await request("/api/admin/store-themes", "GET", undefined, admin.cookie);
  assert.ok(!catalog.data.themes.some((theme) => theme.id === "stap-default"));
  const afterClassic = await request("/api/admin/settings", "GET", undefined, admin.cookie);
  assert.equal(afterClassic.data.settings.defaultSavedThemeId, replacementTheme.data.theme.id);
  assert.equal((await request(`/api/admin/themes/${replacementTheme.data.theme.id}`, "DELETE", undefined, admin.cookie)).status, 409);
  const setup = await request(
    "/api/admin/2fa/setup",
    "POST",
    { currentPassword: password },
    admin.cookie,
  );
  assert.equal(setup.status, 200);
  const code = totp(setup.data.secret);
  assert.equal(
    (await request("/api/admin/2fa/enable", "POST", { code }, admin.cookie)).status,
    200,
  );
  assert.equal(
    (await request("/api/admin/shops", "GET", undefined, otherAdminSession.cookie)).status,
    401,
  );
  const pending = await request("/api/auth/login", "POST", { username: "test-admin", password });
  assert.equal(pending.data.requiresTwoFactor, true);
  assert.equal(
    (await request("/api/auth/verify-2fa", "POST", { code: "invalid" }, pending.cookie)).status,
    401,
  );
  const verified = await request(
    "/api/auth/verify-2fa",
    "POST",
    { code: totp(setup.data.secret) },
    pending.cookie,
  );
  assert.equal(verified.status, 200);
  assert.equal(
    (
      await request(
        "/api/admin/2fa/disable",
        "POST",
        {
          currentPassword: password,
          code: totp(setup.data.secret),
        },
        verified.cookie,
      )
    ).status,
    200,
  );
  let rateLimited = false;
  for (let attempt = 0; attempt < 12; attempt++) {
    const response = await request("/api/auth/login", "POST", {
      username: "test-admin",
      password: "incorrect",
    });
    if (response.status === 429) {
      rateLimited = true;
      break;
    }
  }
  assert.equal(rateLimited, true);
});

test("إعادة التشغيل بحساب موجود لا تتطلب بيانات التهيئة", async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "step-bootstrap-"));
  const children = new Set();
  const secret = crypto.randomBytes(48).toString("hex");
  const password = crypto.randomBytes(24).toString("hex");
  t.after(async () => {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) {
        const exited = new Promise((resolve) => child.once("exit", resolve));
        child.kill();
        await exited;
      }
    }
    fs.rmSync(directory, { recursive: true, force: true });
  });
  async function start(bootstrap, dataDir = directory) {
    const port = await availablePort();
    const child = spawn(process.execPath, ["server.js"], {
      cwd: path.resolve(__dirname, "../.."),
      env: {
        ...process.env, NODE_ENV: "development", PORT: String(port), DATA_DIR: dataDir,
        SESSION_SECRET: secret, BOOTSTRAP_ADMIN_USERNAME: bootstrap ? "test-admin" : "",
        BOOTSTRAP_ADMIN_PASSWORD: bootstrap ? password : "", UPSTASH_REDIS_REST_URL: "",
        UPSTASH_REDIS_REST_TOKEN: "", VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    children.add(child);
    let output = "";
    child.stdout.on("data", (chunk) => { output += chunk; });
    child.stderr.on("data", (chunk) => { output += chunk; });
    const base = `http://127.0.0.1:${port}`;
    for (let attempt = 0; attempt < 100; attempt++) {
      try { if ((await fetch(`${base}/readyz`)).ok) return { child, base }; } catch {}
      if (child.exitCode !== null) return { child, output };
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error("لم يبدأ خادم الاختبار");
  }
  const first = await start(true);
  assert.ok(first.base);
  const exited = new Promise((resolve) => first.child.once("exit", resolve));
  first.child.kill();
  await exited;
  children.delete(first.child);
  const second = await start(false);
  assert.ok(second.base);
  const login = await fetch(`${second.base}/api/auth/login`, {
    method: "POST", headers: { Origin: second.base, "Content-Type": "application/json" },
    body: JSON.stringify({ username: "test-admin", password }),
  });
  assert.equal(login.status, 200);
  const empty = await start(false, path.join(directory, "empty"));
  assert.notEqual(empty.child.exitCode, 0);
  assert.match(empty.output, /BOOTSTRAP_ADMIN/);
});

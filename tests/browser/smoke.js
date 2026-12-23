/**
 * اختبار متصفح اختياري عبر Chrome DevTools Protocol.
 * يحتاج Node 22 أو أحدث ومتصفح Chromium. يستخدم بيانات مؤقتة مستقلة.
 */
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, label) {
  for (let attempt = 0; attempt < 150; attempt++) {
    try {
      const result = await check();
      if (result) return result;
    } catch {}
    await delay(100);
  }
  throw new Error(`انتهت مهلة الانتظار: ${label}`);
}
async function main() {
  if (typeof WebSocket !== "function") throw new Error("يتطلب الاختبار Node 22 أو أحدث.");
  const browserPath =
    process.env.BROWSER_PATH ||
    [
      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    ].find((file) => fs.existsSync(file));
  if (!browserPath) throw new Error("حدد BROWSER_PATH لمسار متصفح Chromium.");
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "step-browser-"));
  const listener = net.createServer();
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const base = `http://127.0.0.1:${port}`;
  const password = crypto.randomBytes(24).toString("hex");
  const secret = crypto.randomBytes(48).toString("hex");
  const display = require("../../services/display-tokens.js")(secret);
  const server = spawn(process.execPath, ["server.js"], {
    cwd: path.resolve(__dirname, "../.."),
    env: {
      ...process.env,
      NODE_ENV: "development",
      PORT: String(port),
      DATA_DIR: path.join(directory, "data"),
      BASE_URL: base,
      SESSION_SECRET: secret,
      BOOTSTRAP_ADMIN_USERNAME: "browser-admin",
      BOOTSTRAP_ADMIN_PASSWORD: password,
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      VAPID_PUBLIC_KEY: "",
      VAPID_PRIVATE_KEY: "",
      VAPID_SUBJECT: "",
    },
    stdio: "ignore",
  });
  let browser, socket;
  try {
    await waitFor(async () => (await fetch(base + "/healthz")).ok, "الخادم");
    const login = await fetch(base + "/api/auth/login", {
      method: "POST",
      headers: { Origin: base, "Content-Type": "application/json" },
      body: JSON.stringify({ username: "browser-admin", password }),
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get("set-cookie").split(";")[0];
    const created = await fetch(base + "/api/admin/shops", {
      method: "POST",
      headers: { Origin: base, Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "متجر المتصفح",
        username: "browser-shop",
        password,
        subscriptionEndDate: "2099-12-31",
        orderMode: "custom",
        themeOverrides: {
          surfaces: {
            customerCard: {
              light: { colors: { panel: "#223344", panelText: "#223344" } },
              dark: { colors: { panel: "#223344", panelText: "#223344" } },
            },
          },
        },
      }),
    });
    assert.equal(created.status, 201);
    const profile = path.join(directory, "profile");
    browser = spawn(
      browserPath,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        "--remote-debugging-port=0",
        `--user-data-dir=${profile}`,
        "about:blank",
      ],
      { stdio: "ignore", windowsHide: true },
    );
    browser.on("error", (error) => console.error("تعذر تشغيل المتصفح:", error.message));
    const activePortFile = path.join(profile, "DevToolsActivePort");
    await waitFor(() => fs.existsSync(activePortFile), "المتصفح");
    const debugPort = Number(fs.readFileSync(activePortFile, "utf8").split("\n")[0]);
    const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    socket = new WebSocket(targets.find((target) => target.type === "page").webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", reject, { once: true });
    });
    let sequence = 0;
    const pending = new Map(),
      errors = [];
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.method === "Runtime.exceptionThrown")
        errors.push(message.params.exceptionDetails.text);
      if (!message.id) return;
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(message.error.message));
      else entry.resolve(message.result);
    });
    function command(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        const timeout = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`انتهت مهلة المتصفح عند ${method}`));
        }, 10000);
        pending.set(id, {
          resolve: (value) => {
            clearTimeout(timeout);
            resolve(value);
          },
          reject: (error) => {
            clearTimeout(timeout);
            reject(error);
          },
        });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
    async function evaluate(expression) {
      const result = await command("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
      });
      if (result.exceptionDetails)
        throw new Error(
          result.exceptionDetails.exception?.description || result.exceptionDetails.text,
        );
      return result.result.value;
    }
    await command("Runtime.enable");
    await command("Page.enable");
    await command("Page.navigate", { url: base });
    await waitFor(() => evaluate("!!document.querySelector('#loginForm')"), "صفحة الدخول");
    await evaluate(`document.querySelector('#username').value = 'browser-admin';
      document.querySelector('#password').value = ${JSON.stringify(password)};
      document.querySelector('#loginForm').requestSubmit(); true`);
    await waitFor(
      () => evaluate("!!document.querySelector('[data-page=settings]')"),
      "لوحة الأدمن",
    );
    await waitFor(
      () =>
        evaluate(`(() => {
        const button = document.querySelector('#addShopBtn');
        const active = document.querySelector('.nav-item.active');
        return button && active && getComputedStyle(button).backgroundColor === getComputedStyle(active).backgroundColor
          && getComputedStyle(button).color === getComputedStyle(active).color;
      })()`),
      "ألوان زر إضافة متجر تتبع القسم المحدد",
    );
    await evaluate("document.querySelector('[data-page=settings]').click(); true");
    await waitFor(
      () => evaluate("document.querySelector('#pageTitle')?.textContent.includes('إعدادات')"),
      "إعدادات الأدمن",
    );
    await waitFor(
      () =>
        evaluate(
          "!!document.querySelector('[data-color-group=identity][data-color-surface=dashboard][data-color-mode=light]')",
        ),
      "مجموعات الألوان",
    );
    await evaluate(`(() => { const input = document.querySelector('[data-color-group=identity][data-color-surface=dashboard][data-color-mode=light]');
      const unified = document.querySelector('[data-unified-path="colors.info"][data-unified-mode="light"]');
      unified.value = '#13579b';
      input.value = '#123456'; input.dispatchEvent(new Event('input', {bubbles:true}));
      if (input.closest('.theme-group-editor').style.getPropertyValue('--group-accent') !== '#123456') throw Error('Preview mismatch');
      for (const mode of ['light','dark']) {
        const secondary = document.querySelector('[data-theme-path="surfaces.dashboard.' + mode + '.colors.textSecondary"]');
        secondary.value = '#2468ac'; secondary.dispatchEvent(new Event('input', {bubbles:true}));
        const border = document.querySelector('[data-theme-path="surfaces.dashboard.' + mode + '.components.borders.borderMode"]');
        border.value = 'shadow'; border.dispatchEvent(new Event('input', {bubbles:true}));
        const shadow = document.querySelector('[data-theme-path="surfaces.dashboard.' + mode + '.colors.borderShadow"]');
        shadow.value = '#123456'; shadow.dispatchEvent(new Event('input', {bubbles:true}));
      }
      const editor = input.closest('.theme-group-editor');
      const bulk = editor.querySelector('.theme-bulk-colors');
      for (const key of ['text', 'muted', 'error'])
        bulk.querySelector('[data-bulk-color-key="' + key + '"]').click();
      bulk.querySelector('[data-bulk-color]').value = '#6789ab';
      bulk.querySelector('[data-bulk-apply]').click();
      if (!['text', 'muted', 'error'].every(key => editor.querySelector('[data-theme-path$=".colors.' + key + '"]').value === '#6789ab'))
        throw Error('Bulk colors did not apply');
      if (editor.querySelector('[data-theme-path$=".colors.textSecondary"]').value !== '#2468ac')
        throw Error('Unselected color changed');
      document.querySelector('#saveAdminCustomization').click(); return true; })()`);
    await waitFor(
      () =>
        evaluate(`fetch('/api/admin/settings').then(r=>r.json()).then(d=> {
      const c=d.settings.adminThemeOverrides?.surfaces?.dashboard?.light?.colors;
      return c && ['accent','sidebarText'].every(k=>c[k]==='#123456')
        && ['text','muted','error'].every(k=>c[k]==='#6789ab') && c.textSecondary === '#2468ac'
        && ['dashboard','orders','menu','design','chats','settings','login','signage','customerCard']
          .every(s=>d.settings.adminThemeOverrides.surfaces[s]?.light?.colors?.info==='#13579b');
    })`),
      "حفظ مجموعة الألوان",
    );
    await waitFor(
      () =>
        evaluate(
          `getComputedStyle(document.querySelector('.topline .eyebrow')).color === 'rgb(36, 104, 172)'`,
        ),
      "لون مساحة الأدمن يتبع النص الثانوي",
    );
    await waitFor(
      () =>
        evaluate(
          "document.documentElement.dataset.borderMode === 'shadow' && getComputedStyle(document.documentElement).getPropertyValue('--theme-border-shadow').includes('#123456')",
        ),
      "حفظ ظل الحدود",
    );
    const savedTheme = await evaluate(`fetch('/api/admin/themes', {method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:'ثيم اختبار أساسي',baseTheme:'stap-default',themeOverrides:{surfaces:{dashboard:{light:{colors:{background:'#123456'}}}}},customerCardStyle:'split'})})
      .then(r=>r.json()).then(d=>d.theme.id)`);
    const savedSettings = await evaluate(`fetch('/api/admin/settings', {method:'PATCH', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({adminTheme:'stap-default',adminSavedThemeId:${JSON.stringify(savedTheme)},defaultSavedThemeId:${JSON.stringify(savedTheme)},
      adminThemeOverrides:{surfaces:{dashboard:{light:{colors:{background:'#123456'}}}}}})}).then(r=>r.json())`);
    assert.equal(savedSettings.settings.defaultSavedThemeId, savedTheme);
    const bootCss = await evaluate("fetch('/api/public/boot-theme.css').then(r=>r.text())");
    assert.ok(bootCss.includes("#123456"), "لون التحميل لا يتبع الثيم المحفوظ");
    await command("Page.reload");
    await waitFor(() => evaluate("!!document.querySelector('[data-page=settings]')"), "استعادة لوحة الأدمن");
    await evaluate("document.querySelector('[data-page=settings]').click(); true");
    await waitFor(() => evaluate(`document.querySelector('#adminThemeForm input[name=adminTheme]:checked')?.value===${JSON.stringify(savedTheme)} &&
      document.querySelector('#adminThemeForm input[name=platformDefault]')?.checked`), "استعادة الثيم المحفوظ");
    await evaluate("document.querySelector('[data-page=home]').click(); true");
    await evaluate("document.querySelector('[data-page=home]').click(); true");
    await waitFor(() => evaluate("!!document.querySelector('[data-edit]')"), "قائمة المتاجر");
    await evaluate("document.querySelector('[data-edit]').click(); true");
    await waitFor(
      () =>
        evaluate(
          "!!document.querySelector('#shopForm[data-ready=true] [data-color-group=surfaces][data-color-surface=signage][data-color-mode=dark]')",
        ),
      "ألوان شاشة المتجر",
    );
    await waitFor(
      () =>
        evaluate("document.querySelector('#shopForm')?.textContent.includes('شكل بطاقة العميل')"),
      "وضوح نصوص إعدادات المتجر",
    );
    await evaluate(`(() => { const input=document.querySelector('#shopForm [data-color-group=surfaces][data-color-surface=signage][data-color-mode=dark]');
      input.value='#345678'; input.dispatchEvent(new Event('input',{bubbles:true}));
      document.querySelector('#shopForm').requestSubmit(); return true; })()`);
    await waitFor(
      () =>
        evaluate(`fetch('/api/admin/shops').then(r=>r.json()).then(d=> {
      const c=d.shops.find(s=>s.username==='browser-shop')?.themeOverrides?.surfaces?.signage?.dark?.colors;
      return c && ['backgroundSubtle','card','panel','sidebar'].every(k=>c[k]==='#345678');
    })`),
      "حفظ ألوان المتجر المستقلة",
    );
    await waitFor(
      () => evaluate("!document.querySelector('#shopForm')"),
      "إغلاق نموذج المتجر بعد الحفظ",
    );
    await evaluate("document.querySelector('[data-page=commerce]').click(); true");
    await waitFor(() => evaluate("!!document.querySelector('#commercePlanForm')"), "لوحة الباقات");
    await evaluate(`const planForm = document.querySelector('#commercePlanForm');
      planForm.elements.name.value = 'باقة المتصفح';
      planForm.elements.price.value = '99.50';
      planForm.requestSubmit(); true`);
    await waitFor(
      () => evaluate("document.querySelector('#view')?.textContent.includes('باقة المتصفح')"),
      "حفظ الباقة",
    );
    await evaluate("document.querySelector('#logoutBtn').click(); true");
    await waitFor(() => evaluate("!!document.querySelector('#loginForm')"), "الخروج");
    await evaluate(`document.querySelector('#username').value = ${JSON.stringify("browser-shop")};
      document.querySelector('#password').value = ${JSON.stringify(password)};
      document.querySelector('#loginForm').requestSubmit(); true`);
    await waitFor(
      () => evaluate("!!document.querySelector('[data-page=\\\"cashier\\\"]')"),
      "لوحة المتجر",
    );
    await waitFor(() => evaluate(`(() => {
      const button=document.querySelector('#createOrderBtn'), active=document.querySelector('.nav-item.active');
      return button && active && getComputedStyle(button).backgroundColor===getComputedStyle(active).backgroundColor
        && getComputedStyle(button).color===getComputedStyle(active).color;
    })()`), "لون زر الطلب الجديد");
    await evaluate("document.querySelector('[data-page=\\\"cashier\\\"]').click(); true");
    await waitFor(() => evaluate("!!document.querySelector('#cashierEntryForm')"), "شاشة الكاشير");
    await evaluate(`const field = document.querySelector('#cashierEntryForm input');
      field.value = '12345'; field.dispatchEvent(new Event('input', {bubbles:true}));
      document.querySelector('#cashierEntryForm').requestSubmit(); true`);
    const order = await waitFor(
      () =>
        evaluate(`fetch('/api/shop/orders').then(r=>r.json())
      .then(d=>d.orders.find(o=>o.number==='12345') || null)`),
      "إنشاء الطلب",
    );
    const screenUrl = await evaluate(
      "fetch('/api/shop/config').then(r=>r.json()).then(d=>d.shop.screenUrl)",
    );
    await command("Page.navigate", { url: base + screenUrl });
    await waitFor(
      () => evaluate("!!document.querySelector('#screenQr')?.src.startsWith('data:image/')"),
      "شاشة QR المحمية",
    );
    await command("Page.navigate", {
      url: `${base}/scan/${order.id}?access=${display.scanToken(order.id)}`,
    });
    await waitFor(
      () =>
        evaluate(
          "document.querySelector('#orderPage') && document.querySelector('#orderNumber')?.textContent === '12345'",
        ),
      "بطاقة العميل",
    );
    assert.equal(
      await evaluate("getComputedStyle(document.querySelector('#orderStatus')).color"),
      "rgb(255, 255, 255)",
      "نص البطاقة غير مقروء فوق خلفية اللوحة",
    );
    for (const [width, height] of [
      [390, 844],
      [768, 1024],
      [1440, 900],
    ]) {
      await command("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: width < 800,
      });
      const bounds = await evaluate(`(() => {
        const rect = document.querySelector('.customer-ticket').getBoundingClientRect();
        return { left: rect.left, right: rect.right, width: rect.width,
          viewport: window.innerWidth, documentWidth: document.documentElement.scrollWidth };
      })()`);
      assert.ok(
        bounds.width > 0 && bounds.left >= -1 && bounds.right <= bounds.viewport + 1,
        `البطاقة خارج الشاشة عند عرض ${width}: ${JSON.stringify(bounds)}`,
      );
      assert.ok(bounds.documentWidth <= bounds.viewport + 1, `تمدد أفقي عند عرض ${width}`);
    }
    assert.equal(await evaluate("getComputedStyle(document.querySelector('.customer-ticket-status')).backgroundColor"),
      "rgb(34, 51, 68)", "خلفية لوحة البطاقة لا تتبع الثيم");
    for (const status of ["preparing", "ready", "completed"]) {
      const code = await evaluate(`fetch('/api/shop/orders/${order.id}', {
        method: 'PATCH', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({status: '${status}'})
      }).then(r => r.status)`);
      assert.equal(code, 200);
      await waitFor(
        () =>
          evaluate(
            status === "completed"
              ? "!!document.querySelector('.customer-ticket.is-completed')"
              : `!!document.querySelector('[data-progress="${status}"].current')`,
          ),
        status,
      );
    }
    assert.deepEqual(errors, [], "ظهرت أخطاء JavaScript في المتصفح");
    console.log("نجح اختبار المتصفح للأدمن والباقات والدخول والكاشير والطلب وبطاقة العميل.");
  } finally {
    socket?.close();
    await Promise.all(
      [browser, server].filter(Boolean).map(async (process) => {
        if (process.exitCode !== null || process.signalCode !== null) return;
        const exited = new Promise((resolve) => process.once("exit", resolve));
        process.kill();
        await Promise.race([exited, delay(2000)]);
      }),
    );
    try {
      fs.rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {}
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});

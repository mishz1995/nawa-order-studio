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
        errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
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
    await command("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
    await command("Page.navigate", { url: base });
    await waitFor(() => evaluate("!!document.querySelector('#loginForm')"), "صفحة الدخول");
    const loginLogos = await evaluate(`(() => {
      const art = document.querySelector('.login-art'), side = document.querySelector('.login-side');
      art.style.backgroundColor = '#ffffff'; side.style.backgroundColor = '#111111';
      syncPlatformLogoContrast();
      const logos = [art, side].map(el => el.querySelector('.stap-platform-logo').getAttribute('src'));
      art.style.removeProperty('background-color'); side.style.removeProperty('background-color');
      syncPlatformLogoContrast();
      return logos;
    })()`);
    assert.equal(loginLogos[0], "/api/public/boot-logo?mode=light");
    assert.equal(loginLogos[1], "/api/public/boot-logo?mode=dark");
    assert.equal(await evaluate(`shopLogoFor("light", {}) === "/api/public/boot-logo?mode=light" &&
      shopLogoFor("dark", { logoDark: "shop-dark" }) === "shop-dark"`), true);
    await evaluate(`document.querySelector('#username').value = 'browser-admin';
      document.querySelector('#password').value = ${JSON.stringify(password)};
      document.querySelector('#loginForm').requestSubmit(); true`);
    await waitFor(
      () => evaluate("!!document.querySelector('[data-page=settings]')"),
      "لوحة الأدمن",
    );
    assert.equal(await evaluate(`(() => {
      const rail = document.querySelector('.rail');
      rail.style.backgroundColor = '#ffffff'; syncPlatformLogoContrast();
      const light = rail.querySelector('.stap-platform-logo').getAttribute('src');
      rail.style.backgroundColor = '#111111'; syncPlatformLogoContrast();
      const dark = rail.querySelector('.stap-platform-logo').getAttribute('src');
      rail.style.removeProperty('background-color'); syncPlatformLogoContrast();
      return light.endsWith('boot-logo?mode=light') && dark.endsWith('boot-logo?mode=dark');
    })()`), true);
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
          "!!document.querySelector('[data-simple-theme-editor] [data-unified-path=\"colors.text\"]')",
        ),
      "مجموعات الألوان",
    );
    await evaluate(`(() => {
      const editor=document.querySelector('[data-simple-theme-editor]');
      for (const [key,value] of Object.entries({text:'#123456',textSecondary:'#2468ac',muted:'#6789ab',info:'#13579b',panel:'#223344',panelText:'#223344',actionBackground:'#456789'})) {
        const input=editor.querySelector('[data-unified-path="colors.'+key+'"][data-unified-mode="light"]');
        input.value=value; input.dispatchEvent(new Event('input',{bubbles:true}));
      }
      if (getComputedStyle(editor.querySelector('.simple-preview-screen')).getPropertyValue('--preview-colors-text').trim() !== '#123456') throw Error('Preview mismatch');
      if (!editor.querySelector('[data-simple-contrast]').textContent.includes('تباين منخفض · 1.0:1')) throw Error('Contrast warning missing');
      editor.querySelector('[data-simple-mode=dark]').click();
      if (editor.querySelector('[data-simple-fields=dark]').hidden) throw Error('Dark mode missing');
      document.querySelector('#saveAdminCustomization').click(); return true; })()`);
    await waitFor(
      () =>
        evaluate(`fetch('/api/admin/settings').then(r=>r.json()).then(d=> {
      const c=d.settings.adminThemeOverrides?.surfaces?.dashboard?.light?.colors;
      return c && c.text==='#123456' && c.muted==='#6789ab' && c.textSecondary === '#2468ac'
        && c.actionBackground==='#456789' && !Object.hasOwn(c,'sidebarActive')
        && !Object.hasOwn(c,'sidebar') && !Object.hasOwn(c,'card')
        && ['dashboard','orders','menu','design','chats','settings','login','signage','customerCard']
          .every(s=>d.settings.adminThemeOverrides.surfaces[s]?.light?.colors?.info==='#13579b');
    })`),
      "حفظ مجموعة الألوان",
    );
    await waitFor(() => evaluate("document.documentElement.style.getPropertyValue('--color-ink-2').toLowerCase()==='#2468ac'"), "لون النص الثانوي");
    await evaluate(`document.querySelector('#unifiedThemeName').value='ثيم موحد للتجربة';
      document.querySelector('#saveUnifiedTheme').click(); true`);
    const namedTheme = await waitFor(() => evaluate(`fetch('/api/admin/themes').then(r=>r.json())
      .then(d=>d.themes.find(t=>t.name==='ثيم موحد للتجربة'))`), "حفظ الثيم باسم");
    await waitFor(() => evaluate("!!document.querySelector('#unifiedThemeName') && !document.querySelector('#unifiedThemeName').value"), "تحديث محرر الثيم");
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
    await waitFor(() => evaluate(`document.querySelector('#adminThemeForm input[value="${savedTheme}"]')?.closest('.fixed-theme-choice')?.querySelector('.fixed-theme-swatches i')?.style.getPropertyValue('--theme-swatch')==='#123456'`), "ألوان عينة الثيم المحفوظ");
    await evaluate("document.querySelector('[data-page=home]').click(); true");
    await evaluate("document.querySelector('[data-page=home]').click(); true");
    await waitFor(() => evaluate("!!document.querySelector('[data-edit]')"), "قائمة المتاجر");
    // إنشاء متجر مع ثيم افتراضي محفوظ يجب ألا يتوقف عند تحميل إعدادات البطاقة.
    await evaluate("document.querySelector('#addShopBtn').click(); true");
    await waitFor(() => evaluate("!!document.querySelector('#shopForm[data-ready=true] #shopSaveButton:not(:disabled)')"), "جاهزية إنشاء متجر بثيم افتراضي");
    await evaluate(`(() => { const f=document.querySelector('#shopForm');
      f.elements.name.value='متجر اختبار الافتراضي'; f.elements.username.value='default-theme-qa';
      f.elements.password.value='Browser-Test-2026!'; f.requestSubmit(); return true; })()`);
    const createdDefaultShop = await waitFor(() => evaluate(`fetch('/api/admin/shops').then(r=>r.json())
      .then(d=>d.shops.find(s=>s.username==='default-theme-qa'))`), "إنشاء متجر بالثيم الافتراضي");
    assert.equal(createdDefaultShop.savedThemeId, savedTheme);
    await evaluate(`fetch('/api/admin/shops/${createdDefaultShop.id}', {method:'DELETE'}).then(r=>r.json())`);
    await evaluate("document.querySelector('#shopForm [data-close]')?.click(); true");
    await waitFor(() => evaluate("!document.querySelector('#shopForm')"), "إغلاق نموذج الإنشاء");
    await evaluate("document.querySelector('#addShopBtn').click(); true");
    await waitFor(() => evaluate("!!document.querySelector('#shopForm[data-ready=true]')"), "نموذج متجر مستقل");
    await evaluate(`(() => { const f=document.querySelector('#shopForm');
      const color=f.querySelector('[data-unified-path="colors.accent"][data-unified-mode="light"]');
      color.value='#a4c7df'; color.dispatchEvent(new Event('input',{bubbles:true}));
      f.elements.name.value='متجر مستقل'; f.elements.username.value='independent-qa';
      f.elements.password.value='Browser-Test-2026!'; f.requestSubmit(); return true; })()`);
    const independentShop = await waitFor(() => evaluate(`fetch('/api/admin/shops').then(r=>r.json())
      .then(d=>d.shops.find(s=>s.username==='independent-qa'))`), "حفظ تخصيص مستقل");
    assert.equal(independentShop.savedThemeId, "");
    assert.equal(independentShop.themeOverrides.surfaces.signage.light.colors.accent, "#a4c7df");
    await evaluate(`fetch('/api/admin/shops/${independentShop.id}', {method:'DELETE'}).then(r=>r.json())`);
    await waitFor(() => evaluate("!document.querySelector('#shopForm')"), "إغلاق نموذج المتجر المستقل");
    await evaluate("document.querySelector('[data-edit]').click(); true");
    await waitFor(
      () =>
        evaluate(
          "!!document.querySelector('#shopForm[data-ready=true] [data-simple-theme-editor]')",
        ),
      "ألوان شاشة المتجر",
    );
    await waitFor(
      () =>
        evaluate("document.querySelector('#shopForm')?.textContent.includes('شكل بطاقة العميل')"),
      "وضوح نصوص إعدادات المتجر",
    );
    await evaluate(`(() => { const radio=document.querySelector('#shopForm input[name=theme][value="${namedTheme.id}"]');
      radio.click(); return true; })()`);
    await evaluate(`(() => { const input=document.querySelector('#shopForm [data-unified-path="colors.card"][data-unified-mode=dark]');
      input.value='#345678'; input.dispatchEvent(new Event('input',{bubbles:true}));
      document.querySelector('#shopForm').requestSubmit(); return true; })()`);
    await waitFor(
      () =>
        evaluate(`fetch('/api/admin/shops').then(r=>r.json()).then(d=> {
      const c=d.shops.find(s=>s.username==='browser-shop')?.themeOverrides?.surfaces?.signage?.dark?.colors;
      const shop=d.shops.find(s=>s.username==='browser-shop');
      return shop.savedThemeId==='${namedTheme.id}' && c && c.card==='#345678' && shop.themeOverrides?.surfaces?.customerCard?.dark?.colors?.card==='#345678';
    })`),
      "حفظ ألوان المتجر المستقلة",
    );
    await waitFor(
      () => evaluate("!document.querySelector('#shopForm')"),
      "إغلاق نموذج المتجر بعد الحفظ",
    );
    await evaluate(`fetch('/api/admin/shops').then(r=>r.json()).then(async d => {
      const shop=d.shops.find(s=>s.username==='browser-shop');
      const canvas=document.createElement('canvas'); canvas.width=800; canvas.height=500;
      const ctx=canvas.getContext('2d'); ctx.fillStyle='#101010'; ctx.fillRect(0,0,800,500);
      const response=await fetch('/api/admin/shops/'+shop.id, {method:'PATCH',
        headers:{'Content-Type':'application/json'}, body:JSON.stringify({bannerImage:canvas.toDataURL('image/png')})});
      if (!response.ok) throw Error('Banner setup failed');
    })`);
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
      const sections=['.completed-orders','.quick-links-panel','.subscription-notice'];
      return sections.every(selector => {
        const element=document.querySelector(selector);
        if (!element) return false;
        const style=getComputedStyle(element);
        return style.boxShadow!=='none' && (style.borderTopWidth==='0px' || style.borderTopColor==='rgba(0, 0, 0, 0)');
      });
    })()`), "ظلال صفحة إدارة الطلبات دون حدود");
    await waitFor(() => evaluate(`(() => {
      const button=document.querySelector('#createOrderBtn'), active=document.querySelector('.nav-item.active');
      if (!button || !active) return false;
      const root=document.documentElement, before=getComputedStyle(button).backgroundColor;
      root.style.setProperty('--color-sidebar-active','#010203');
      const independent=getComputedStyle(button).backgroundColor===before && getComputedStyle(active).backgroundColor==='rgb(1, 2, 3)';
      root.style.removeProperty('--color-sidebar-active');
      return independent;
    })()`), "استقلال زر الطلب عن القائمة الجانبية");
    const bannerScreenUrl = await evaluate(
      "fetch('/api/shop/config').then(r=>r.json()).then(d=>d.shop.screenUrl)",
    );
    await command("Page.navigate", { url: base + bannerScreenUrl });
    await waitFor(() => evaluate(`(() => {
      const photo=document.querySelector('.signage-photo'), text=document.querySelector('.banner-inner');
      if (!photo?.complete || !photo.naturalWidth || !text) return false;
      const ink=window.StepLogoContrast.parseColor(getComputedStyle(text).color);
      return ink && ink.slice(0,3).reduce((a,b)=>a+b,0)>600;
    })()`), "نص البانر الفاتح فوق صورة داكنة");
    await command("Page.navigate", { url: base });
    await waitFor(() => evaluate("!!document.querySelector('[data-page=cashier]')"), "العودة للمتجر");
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
    assert.ok(await evaluate(`(() => {
      const panel=document.querySelector('#screenOrder');
      const hex=getComputedStyle(document.documentElement).getPropertyValue('--screen-order-background').trim();
      if (!/^#[0-9a-f]{6}$/i.test(hex)) return false;
      const rgb='rgb('+[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ')+')';
      return getComputedStyle(panel).backgroundColor===rgb &&
        hex===getComputedStyle(document.documentElement).getPropertyValue('--color-board').trim();
    })()`), "خلفية شاشة QR تتبع لوحة الثيم");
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

/* وظائف تتبع الطلب للعميل وشاشة QR، مفصولة عن واجهات الأدمن والمتجر. */
(() => {
  let customerReadySoundEnabled = false;
  // -----------------------------------------------------------------------------
  // بطاقة العميل: عرض الطلب بعد المسح وتحديث حالته حتى رسالة الشكر والتقييم
  // -----------------------------------------------------------------------------
  function orderPage(id) {
    const {
      app,
      api,
      json,
      esc,
      siteName,
      brandCopy,
      orderStates,
      languageToggle,
      applyLanguage,
      themeClass,
      applyStoreTheme,
      swapStatusText,
    } = window.StepCore;
    window.customerOrderPoll?.stop();
    document.body.className = "customer-page";
    window.customerMediaArtworkUrl = "/api/public/brand-icon";
    app.innerHTML = `<main class="customer-shell" id="orderPage"><div class="customer-order-loading" id="orderLoading" role="status" aria-live="polite"><span class="customer-order-loading-mark" aria-hidden="true"></span><strong id="orderLoadingMessage">جارٍ تجهيز بطاقة طلبك…</strong><button class="button soft hidden" id="retryOrderLoad" type="button">إعادة المحاولة</button></div><article class="customer-ticket customer-card customer-card--09 hidden" data-card-layout-root><section class="customer-ticket-status" data-card-zone="status"><header class="customer-ticket-brand" data-card-element="brand"><span class="ticket-brand-copy"><strong id="orderShop">${esc(siteName)}</strong></span><span id="customerLanguage"></span></header><div class="ticket-status-body" data-card-element="status"><span class="ticket-status-label">حالة الطلب</span><h1 id="orderStatus" aria-live="polite">جاري جلب طلبك...</h1></div><ol class="ticket-progress" id="orderProgress" data-card-element="progress">${orderStates.map((state, index) => `<li class="ticket-progress-step" data-progress="${state}"><span class="ticket-progress-mark" aria-hidden="true"></span><span>${["تم استلام الطلب", "جاري التحضير", "جاهز للاستلام", "شكراً لزيارتك"][index]}</span></li>`).join("")}</ol><div class="customer-notification-group" data-card-element="notifications"><button class="button notification-setup" data-card-element="notificationButton" id="enableNotify" type="button">${window.StepIcons.svg("bell", 18)} فعّل تنبيه الجاهزية</button><p class="notification-hint" data-card-element="notificationHint" id="notifyHint" aria-live="polite">فعّل التنبيه لاستلام إشعار عند جاهزية الطلب.</p></div><div class="customer-sound-group" data-card-element="sound"><button class="button notification-sound-setup" data-card-element="soundButton" id="enableSound" type="button" aria-pressed="false">${window.StepIcons.svg("volume", 18)} فعّل صوت الجاهزية</button><p class="notification-hint sound-hint" data-card-element="soundHint" id="soundHint">نغمة قصيرة عند بقاء بطاقة الطلب مفتوحة.</p><audio id="readySoundAudio" src="/sounds/glass.mp3" preload="auto"></audio></div><div class="ticket-complete hidden" id="orderComplete" data-card-element="completion"><span class="ticket-complete-mark" data-card-element="completionMark" aria-hidden="true">${window.StepIcons.svg("check", 22)}</span><h1 data-card-element="completionTitle">شكراً لزيارتك</h1><p data-card-element="reviewPrompt" id="reviewPrompt">يرجى تقييم تجربتك على Google Maps</p><a class="button review-btn hidden" data-card-element="reviewButton" id="reviewBtn" target="_blank" rel="noopener noreferrer">قيّم تجربتك على Google Maps ${window.StepIcons.svg("arrow-up-right", 16)}</a></div></section><section class="customer-ticket-info" data-card-zone="details"><div class="customer-order-number" data-card-element="orderNumber"><span>طلب</span><strong>#<span id="orderNumber">—</span></strong></div><p id="orderCustomer" data-card-element="customerName"></p><div class="ticket-store-logo hidden" id="orderShopLogoFrame" data-card-element="logo" role="img"><img id="orderShopLogo" alt="" class="hidden"></div><div class="ticket-info-rule" data-card-element="divider"></div><div class="customer-item-copy" data-card-element="item"><span>تفاصيل الطلب</span><p id="orderItem">—</p></div><p class="prep-estimate" id="prepEstimate" data-card-element="prepTime"></p></section></article></main>`;
    let lastOrderStatus = null;
    const soundButton = document.getElementById("enableSound"),
      soundHint = document.getElementById("soundHint");
    soundButton.classList.add("hidden");
    soundHint.classList.add("hidden");
    document.getElementById("customerLanguage").append(languageToggle());
    applyLanguage(document.body);
    let orderDesignLoaded = false,
      orderCardReady = false,
      orderUpdateInFlight = false,
      orderDesign = {};
    const update = async () => {
      if (orderUpdateInFlight) return;
      orderUpdateInFlight = true;
      try {
        const response = await api(
            `/api/public/orders/${encodeURIComponent(id)}${orderDesignLoaded ? "" : "?design=1"}`,
          ),
          { order } = response;
        let shop = response.shop;
        if (!orderDesignLoaded) orderDesign = { ...shop };
        else {
          // رابط التقييم يتغير عندما يصبح الطلب مكتملاً، لذلك نأخذه من أحدث استجابة.
          shop = { ...shop, ...orderDesign, reviewUrl: response.shop.reviewUrl };
        }
        orderDesignLoaded = true;
        window.publicBrandShop = shop;
        document.body.dataset.shopSlug = shop.slug || "";
        if (customerReadySoundEnabled && order.status === "ready" && lastOrderStatus !== "ready")
          void playReadySound().catch(() => {});
        lastOrderStatus = order.status;
        window.themeData = shop.themeData;
        document.body.className = `customer-page ${themeClass(shop.theme)} customer-card-layout-${shop.customerCardStyle || "split"}`;
        applyStoreTheme(shop.theme, shop.themeData, "customerCard");
        const mode = document.documentElement.dataset.themeMode === "dark" ? "dark" : "light";
        window.customerMediaArtworkUrl = `/api/public/orders/${encodeURIComponent(id)}/artwork?mode=${mode}`;
        syncIdentityIcon();
        if (shop.cardBackgroundImage)
          document.documentElement.style.setProperty(
            "--customer-card-art",
            `url("${shop.cardBackgroundImage}")`,
          );
        else document.documentElement.style.removeProperty("--customer-card-art");
        const orderLogo = document.getElementById("orderShopLogo"),
          logoFrame = document.getElementById("orderShopLogoFrame"),
          customerLogo = shopLogoFor(mode, shop);
        if (customerLogo) {
          orderLogo.src = customerLogo;
          orderLogo.alt = shop.name;
          orderLogo.classList.add("stap-platform-logo");
          orderLogo.dataset.shopLogo = "true";
          orderLogo.classList.remove("hidden");
          logoFrame.classList.remove("hidden");
          window.StepCore.syncPlatformLogoContrast();
        } else {
          orderLogo.classList.add("hidden");
          logoFrame.classList.add("hidden");
        }
        document.getElementById("orderShop").textContent = shop.name;
        document.getElementById("orderNumber").textContent = order.number;
        swapStatusText(
          document.getElementById("orderStatus"),
          order.status === "queued" ? "تم استلام الطلب" : order.statusLabel,
        );
        document.getElementById("orderCustomer").textContent = order.customerName
          ? `باسم: ${order.customerName}`
          : "";
        document.getElementById("orderItem").textContent = order.item;
        document.getElementById("prepEstimate").textContent = order.prepMinutes
          ? `المدة التقديرية: ${order.prepMinutes} دقائق`
          : "";
        const currentStep = orderStates.indexOf(order.status),
          isCompleted = order.status === "completed";
        document.querySelectorAll("[data-progress]").forEach((el) => {
          const step = orderStates.indexOf(el.dataset.progress),
            done =
              step >= 0 &&
              (step < currentStep ||
                (order.status === "ready" && step === currentStep) ||
                (isCompleted && step === currentStep));
          el.classList.toggle("done", done);
          el.classList.toggle("current", step === currentStep && !isCompleted);
        });
        const canReview = isCompleted && !!shop.reviewUrl,
          ticket = document.querySelector(".customer-ticket");
        ticket.classList.toggle("is-completed", isCompleted);
        document.querySelector(".ticket-status-body").classList.toggle("hidden", isCompleted);
        document.getElementById("enableNotify").classList.toggle("hidden", isCompleted);
        document.getElementById("notifyHint").classList.toggle("hidden", isCompleted);
        document.getElementById("orderComplete").classList.toggle("hidden", !isCompleted);
        document.getElementById("reviewPrompt").classList.toggle("hidden", !canReview);
        const review = document.getElementById("reviewBtn");
        if (canReview) {
          review.href = shop.reviewUrl;
          review.classList.remove("hidden");
        } else {
          review.removeAttribute("href");
          review.classList.add("hidden");
        }
        // لا نظهر البطاقة إلا بعد اكتمال بيانات الطلب والثيم الخاص بالمتجر.
        orderCardReady = true;
        ticket.classList.remove("hidden");
        document.getElementById("orderLoading").classList.add("hidden");
        return true;
      } catch (e) {
        if (!orderCardReady) {
          document.getElementById("orderLoadingMessage").textContent =
            e.message || "تعذر تحميل الطلب. تحقق من الاتصال ثم أعد المحاولة.";
          document.getElementById("retryOrderLoad").classList.remove("hidden");
        }
        return false;
      } finally {
        orderUpdateInFlight = false;
      }
    };
    document.getElementById("retryOrderLoad").onclick = () => update();
    setupPush(id);
    window.customerOrderPoll = window.StepPolling.start(update, 3500, { pauseHidden: false });
  }
  function decodeVapidKey(base64) {
    const padding = "=".repeat((4 - (base64.length % 4)) % 4);
    const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  }
  function playReadySound() {
    const audio = document.getElementById("readySoundAudio");
    if (!audio) return Promise.reject(new Error("Audio unavailable"));
    // يعلن أن هذا الصوت تابع لتشغيل الوسائط، كي يختار Safari سياسة صوت مناسبة.
    // الواجهة تجريبية في بعض المتصفحات؛ لذلك نستخدمها فقط عند توفرها.
    if ("audioSession" in navigator) {
      try {
        navigator.audioSession.type = "playback";
      } catch {}
    }
    if ("mediaSession" in navigator && "MediaMetadata" in window) {
      const artworkUrl = window.customerMediaArtworkUrl || "/api/public/brand-icon";
      navigator.mediaSession.metadata = new MediaMetadata({
        title: "طلب جاهز للاستلام",
        artist: "",
        album: "",
        artwork: [
          {
            src: new URL(artworkUrl, window.location.href).href,
            sizes: "512x512",
          },
        ],
      });
      navigator.mediaSession.playbackState = "playing";
      if (!audio.dataset.mediaSessionBound) {
        audio.addEventListener("ended", () => {
          if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "none";
        });
        audio.dataset.mediaSessionBound = "true";
      }
    }
    audio.currentTime = 0;
    return audio.play();
  }
  /** يطلب إذن Web Push بعد تفاعل المستخدم ويحفظ الاشتراك المرتبط بالطلب. */
  async function setupPush(orderId) {
    const { api, json } = window.StepCore;
    const button = document.getElementById("enableNotify"),
      hint = document.getElementById("notifyHint");
    button.innerHTML = `${window.StepIcons.svg("bell", 18)} فعّل الصوت وإشعار الجاهزية`;
    const soundOnly = async () => {
      try {
        await playReadySound();
        customerReadySoundEnabled = true;
        button.innerHTML = `${window.StepIcons.svg("check", 18)} تم تفعيل صوت الجاهزية`;
        hint.textContent = "سيعمل الصوت عند جاهزية الطلب ما دامت البطاقة مفتوحة.";
      } catch {
        hint.textContent = "تعذر تشغيل الصوت. تحقق من مستوى الصوت ثم أعد المحاولة.";
      }
    };
    button.onclick = soundOnly;
    const canPush =
      "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    let key = "";
    if (canPush)
      try {
        key = (await api("/api/public/push-key")).key || "";
      } catch {}
    if (!canPush || !key) {
      hint.textContent = "اضغط لتفعيل صوت الجاهزية. ستتحدث حالة الطلب ما دامت هذه الصفحة مفتوحة.";
      button.onclick = soundOnly;
      return;
    }
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent),
      standalone = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
    if (ios && !standalone)
      hint.textContent =
        "اضغط مرة لتفعيل الصوت. لإشعارات iPhone عند إغلاق الصفحة، أضف الموقع إلى الشاشة الرئيسية وافتحه منها.";
    button.onclick = async () => {
      const soundPromise = playReadySound();
      if (ios && !standalone) {
        try {
          await soundPromise;
          customerReadySoundEnabled = true;
          button.innerHTML = `${window.StepIcons.svg("check", 18)} تم تفعيل صوت الجاهزية`;
        } catch {}
        hint.textContent =
          "سيعمل الصوت عند جاهزية الطلب والبطاقة مفتوحة. لإشعارات الخلفية على iPhone، أضف الموقع للشاشة الرئيسية وافتحه منها.";
        return;
      }
      if (Notification.permission === "denied") {
        try {
          await soundPromise;
          customerReadySoundEnabled = true;
          button.innerHTML = `${window.StepIcons.svg("check", 18)} تم تفعيل الصوت · الإشعار محظور`;
        } catch {}
        hint.textContent =
          "تم تفعيل الصوت للصفحة المفتوحة، لكن الإشعارات محظورة من إعدادات المتصفح.";
        return;
      }
      const permissionPromise =
        Notification.permission === "granted"
          ? Promise.resolve("granted")
          : Notification.requestPermission();
      try {
        await soundPromise;
        customerReadySoundEnabled = true;
      } catch {}
      try {
        const permission = await permissionPromise;
        if (permission !== "granted") {
          hint.textContent = customerReadySoundEnabled
            ? "تم تفعيل الصوت. لم يتم السماح بإشعارات الخلفية؛ ستتحدث الحالة داخل الصفحة."
            : "لم يتم السماح بالإشعارات؛ ستتحدث الحالة داخل الصفحة.";
          if (customerReadySoundEnabled)
            button.innerHTML = `${window.StepIcons.svg("check", 18)} تم تفعيل الصوت`;
          return;
        }
        const { key } = await api("/api/public/push-key");
        const registration = await navigator.serviceWorker.register("/sw.js");
        let subscription = await registration.pushManager.getSubscription();
        if (!subscription)
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: decodeVapidKey(key),
          });
        await api(`/api/public/orders/${encodeURIComponent(orderId)}/push`, {
          method: "POST",
          body: json({ subscription: subscription.toJSON() }),
        });
        button.innerHTML = `${window.StepIcons.svg("check", 18)} تم تفعيل الصوت والإشعارات`;
        button.disabled = true;
        hint.textContent = "سيعمل الصوت داخل الصفحة، وسيصلك إشعار عند جاهزية الطلب.";
      } catch (error) {
        hint.textContent = error.message || "تعذر تفعيل الإشعار على هذا الجهاز.";
      }
    };
  }
  // شاشة العرض تعرض البانر افتراضيًا ثم QR الطلب النشط حتى مسح العميل له.
  async function screenPage(slug) {
    const { app, api, esc, siteName, brandCopy, themeClass, applyStoreTheme } = window.StepCore;
    document.body.className = "screen-page";
    app.innerHTML = `<main class="signage"><header class="signage-head"><div class="brand"><img id="screenShopIcon" class="brand-shop-icon" alt="" hidden><span id="screenShop">${esc(siteName)}</span></div></header><section class="signage-banner" id="banner"><img class="signage-photo" src="${esc(brandCopy.bannerImage)}" alt="صورة المتجر" hidden><div class="banner-inner"><div class="hero-kicker">WELCOME / ORDER HERE</div><h1 id="bannerTitle">أهلاً بك</h1><p id="bannerCopy">${esc(brandCopy.screenInstructions)}</p></div></section><section class="screen-order" id="screenOrder"><div class="screen-order-content"><div class="eyebrow" data-screen-order-element="label">NOW SERVING</div><h1 id="screenNumber" data-screen-order-element="number">#0000</h1><p class="customer-name" id="screenCustomer" data-screen-order-element="customer"></p><p id="screenStatus" data-screen-order-element="status">جاري التحضير</p></div><img id="screenQr" data-screen-order-element="qr" alt="QR لمتابعة الطلب"></section><footer class="signage-foot"><span id="screenFooterShop">${esc(siteName)}</span><span>امسح الرمز لمتابعة حالة طلبك</span></footer></main>`;
    let screenDesignLoaded = false,
      screenQrVersion = "",
      screenDesign = {};
    const banner = document.getElementById("banner"),
      photo = banner.querySelector(".signage-photo"),
      inkArea = banner.querySelector(".banner-inner");
    let contrastKey = "", contrastSource = "";
    function syncBannerContrast() {
      const contrast = window.StepLogoContrast;
      if (!contrast || !banner.clientWidth || !banner.clientHeight) return;
      const style = getComputedStyle(banner);
      const palette = ["--color-ink", "--color-board-type", "--color-sidebar-text",
        "--color-accent-ink", "--color-cotton", "--color-paper"]
        .map((key) => contrast.parseColor(style.getPropertyValue(key))?.slice(0, 3))
        .filter(Boolean);
      const key = JSON.stringify([photo.hidden, photo.complete,
        banner.clientWidth, banner.clientHeight, palette, style.backgroundColor]);
      if (key === contrastKey && photo.currentSrc === contrastSource) return;
      contrastKey = key;
      contrastSource = photo.currentSrc;
      let samples = [contrast.backgroundForElement(banner, (el) => getComputedStyle(el))];
      if (!photo.hidden) {
        // نقرأ منطقة منتصف الصورة بعد حساب قصّها بنمط cover.
        samples = [[0, 0, 0], [255, 255, 255]];
        if (photo.complete && photo.naturalWidth) try {
          const w = banner.clientWidth, h = banner.clientHeight;
          const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
          const visibleW = w / scale, visibleH = h / scale;
          const x = (photo.naturalWidth - visibleW) / 2;
          const y = (photo.naturalHeight - visibleH) * 0.58;
          const canvas = document.createElement("canvas");
          canvas.width = 24;
          canvas.height = 12;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.filter = getComputedStyle(photo).filter;
          ctx.drawImage(photo, x + visibleW * 0.22, y + visibleH * 0.28,
            visibleW * 0.56, visibleH * 0.44, 0, 0, 24, 12);
          const pixels = ctx.getImageData(0, 0, 24, 12).data;
          samples = [];
          for (let i = 0; i < pixels.length; i += 12)
            samples.push([pixels[i], pixels[i + 1], pixels[i + 2]]);
        } catch { /* عند تعذر قراءة الصورة نستخدم خلفية داعمة للنص. */ }
      }
      const result = contrast.bannerTextStyle(samples, palette);
      inkArea.style.setProperty("--banner-auto-ink", `rgb(${result.color.join(" ")})`);
      inkArea.style.setProperty("--banner-auto-scrim", result.scrim
        ? `rgb(${result.scrim.join(" ")} / ${result.opacity})` : "transparent");
    }
    window.syncScreenBannerContrast = syncBannerContrast;
    photo.addEventListener("load", () => { contrastKey = ""; syncBannerContrast(); });
    window.addEventListener("resize", syncBannerContrast);
    const update = async () => {
      try {
        const response = await api(
            `/api/public/screen/${encodeURIComponent(slug)}?${new URLSearchParams({ access: new URLSearchParams(location.search).get("access") || "", ...(screenQrVersion ? { qrVersion: screenQrVersion } : {}), ...(!screenDesignLoaded ? { design: "1" } : {}) })}`,
          ),
          { activeOrder } = response;
        let shop = response.shop;
        if (!screenDesignLoaded) screenDesign = { ...shop };
        else shop = { ...shop, ...screenDesign };
        screenDesignLoaded = true;
        window.publicBrandShop = shop;
        document.body.dataset.shopSlug = shop.slug || "";
        window.themeData = shop.themeData;
        document.body.className = `screen-page ${themeClass(shop.theme)}`;
        applyStoreTheme(shop.theme, shop.themeData, "signage");
        const mode = document.documentElement.dataset.themeMode === "dark" ? "dark" : "light",
          logo = shopLogoFor(mode, shop);
        syncIdentityIcon();
        document.getElementById("screenShop").textContent = shop.name;
        document.getElementById("screenFooterShop").textContent = shop.name;
        const shopIcon = document.getElementById("screenShopIcon");
        shopIcon.hidden = !logo;
        if (logo) {
          shopIcon.src = logo;
          shopIcon.classList.add("stap-platform-logo");
          shopIcon.dataset.shopLogo = "true";
          window.StepCore.syncPlatformLogoContrast();
        }
        const photo = document.querySelector(".signage-photo"),
          bannerSource =
            shop.bannerImage ||
            window.themeResolvedAssets?.banner ||
            window.themeResolvedAssets?.background ||
            "";
        if (photo) {
          photo.hidden = !bannerSource;
          if (bannerSource && photo.getAttribute("src") !== bannerSource) photo.src = bannerSource;
        }
        document.getElementById("bannerTitle").textContent = shop.name;
        document.getElementById("bannerCopy").textContent =
          shop.bannerText || brandCopy.screenInstructions;
        const banner = document.getElementById("banner"),
          order = document.getElementById("screenOrder");
        banner.classList.toggle("hidden", !!activeOrder);
        syncBannerContrast();
        order.classList.toggle("active", !!activeOrder);
        if (activeOrder) {
          document.getElementById("screenNumber").textContent = `#${activeOrder.number}`;
          document.getElementById("screenCustomer").textContent = activeOrder.customerName
            ? `باسم: ${activeOrder.customerName}`
            : "";
          document.getElementById("screenStatus").textContent = activeOrder.statusLabel;
          if (activeOrder.qr && activeOrder.qrVersion !== screenQrVersion)
            document.getElementById("screenQr").src = activeOrder.qr;
          screenQrVersion = activeOrder.qrVersion || "";
        } else {
          screenQrVersion = "";
        }
        return true;
      } catch (e) {
        document.getElementById("bannerTitle").textContent = "المتجر غير متاح";
        document.getElementById("banner").classList.remove("hidden");
        document.getElementById("screenOrder").classList.remove("active");
        return false;
      }
    };
    window.screenPoll?.stop();
    window.screenPoll = window.StepPolling.start(update, 3000);
  }

  window.StepCustomer = Object.freeze({ orderPage, screenPage });
})();

/** المحادثات وتنبيهاتها. يُحمّل قبل ملف التشغيل app.js. */
// -----------------------------------------------------------------------------
// نافذة المحادثة والتنبيهات بين الأدمن والمتجر
// -----------------------------------------------------------------------------
function openDirectChat(shopId, shopName, isAdmin = false) {
  if (!isAdmin) window.shopChatLastOpened = new Date().toISOString();
  document.getElementById("directChat")?.remove();
  clearInterval(chatPollTimer);
  document.getElementById("shopChatLaunch")?.classList.add("active");
  const endpoint = isAdmin
      ? `/api/admin/shops/${encodeURIComponent(shopId)}/chat`
      : "/api/shop/chat",
    readEndpoint = `${endpoint}?read=1`;
  const box = document.createElement("section");
  box.id = "directChat";
  box.className = "direct-chat t-panel-slide";
  box.dataset.open = "false";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", isAdmin ? `محادثة ${shopName}` : "التواصل مع الأدمن");
  box.innerHTML = `<header><div><strong>${isAdmin ? `محادثة ${esc(shopName)}` : "تواصل مع الأدمن"}</strong><small>${isAdmin ? "رسائل هذا المتجر" : "نحن هنا لمساعدتك"}</small></div><button type="button" class="close" aria-label="إغلاق">${window.StepIcons.svg("close", 18)}</button></header><div class="direct-chat-messages" aria-live="polite"><div class="loading-row">جاري تحميل المحادثة…</div></div><form class="direct-chat-compose"><textarea class="input" name="text" rows="2" maxlength="1000" placeholder="اكتب رسالتك…" required></textarea><button class="button primary" type="submit">إرسال</button></form>`;
  document.body.append(box);
  requestAnimationFrame(() => {
    if (box.isConnected) box.dataset.open = "true";
  });
  box.querySelector(".close").onclick = () => {
    box.dataset.open = "false";
    document.getElementById("shopChatLaunch")?.classList.remove("active");
    setTimeout(
      () => {
        box.remove();
        clearInterval(chatPollTimer);
      },
      parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue("--panel-close-dur"),
      ) || 350,
    );
  };
  const messages = box.querySelector(".direct-chat-messages");
  let lastId = null;
  const refresh = async () => {
    try {
      const data = await api(readEndpoint);
      const next = data.messages || [],
        latest = next.at(-1)?.id || "";
      if (latest !== lastId) {
        messages.innerHTML = next.length
          ? next
              .map(
                (m) =>
                  `<article class="chat-message ${m.sender === "admin" ? "mine" : ""}"><strong>${esc(m.senderName)}</strong><p>${esc(m.text)}</p><small>${new Date(m.createdAt).toLocaleString(uiLocale())}</small></article>`,
              )
              .join("")
          : '<div class="empty">لا توجد رسائل. ابدأ المحادثة هنا.</div>';
        messages.scrollTop = messages.scrollHeight;
        lastId = latest;
      }
    } catch (e) {
      messages.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  };
  box.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      field = form.elements.text,
      text = field.value.trim();
    if (!text) return;
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      await api(endpoint, { method: "POST", body: json({ text }) });
      field.value = "";
      await refresh();
    } catch (err) {
      toast(err.message);
    } finally {
      button.disabled = false;
    }
  };
  refresh();
  chatPollTimer = setInterval(refresh, 2500);
  if ("Notification" in window && Notification.permission === "default")
    Notification.requestPermission().catch(() => {});
}
function setupAdminChatAlerts() {
  clearInterval(chatInboxTimer);
  const poll = async () => {
    try {
      const { chats } = await api("/api/admin/chat/inbox");
      for (const chat of chats) {
        const latest = chat.latest;
        if (
          latest?.sender === "shop" &&
          chatLastSeen[chat.id] &&
          latest.createdAt > chatLastSeen[chat.id]
        ) {
          const message = `${chat.name}: ${latest.text}`;
          toast(message);
          if ("Notification" in window && Notification.permission === "granted")
            new Notification(`رسالة من ${chat.name}`, {
              body: latest.text,
              icon: "/icon.svg",
            });
        }
        if (latest) chatLastSeen[chat.id] = latest.createdAt;
        document.querySelectorAll(`[data-chat="${CSS.escape(chat.id)}"]`).forEach((button) => {
          button.textContent = chat.unread ? `المحادثة · ${chat.unread}` : "المحادثة";
        });
      }
    } catch {}
  };
  poll();
  chatInboxTimer = setInterval(poll, 5000);
}
function setupShopChatAlerts() {
  clearInterval(window.shopChatAlertTimer);
  const poll = async () => {
    try {
      const { messages = [] } = await api("/api/shop/chat"),
        latest = messages.at(-1);
      const isNew =
        latest?.sender === "admin" && chatLastSeen.__shop && latest.createdAt > chatLastSeen.__shop;
      if (isNew) {
        toast("رسالة جديدة من الأدمن");
        if ("Notification" in window && Notification.permission === "granted")
          new Notification("رسالة جديدة من الأدمن", {
            body: latest.text,
            icon: "/icon.svg",
          });
      }
      if (latest) chatLastSeen.__shop = latest.createdAt;
      const button = document.getElementById("shopChatLaunch"),
        hasNew = latest?.sender === "admin" && latest.createdAt > (window.shopChatLastOpened || "");
      if (button) {
        button.classList.toggle("has-new-message", hasNew);
        const badge = button.querySelector(".t-badge");
        if (badge) badge.dataset.open = String(!!hasNew);
      }
    } catch {}
  };
  poll();
  window.shopChatAlertTimer = setInterval(poll, 6000);
}

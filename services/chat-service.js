/** قراءة المحادثات وإرسالها وتنظيف الرسائل المقروءة. */
const crypto = require("node:crypto");
module.exports = function createChatService({ getDb, saveDb, cleanText }) {
  /** يقرأ رسائل المتجر أو يضيف رسالة بعد تحديد هوية المرسل من الجلسة نفسها. */
  function chatForShop(shop, req, res) {
    shop.messages ||= [];
    if (req.method === "GET") {
      const role = req.session.user.role,
        counterpart = role === "admin" ? "shop" : "admin",
        readKey = role === "admin" ? "adminReadAt" : "storeReadAt",
        readAt = new Date().toISOString();
      let changed = false;
      if (req.query.read === "1")
        for (const message of shop.messages)
          if (message.sender === counterpart && !message.readAt) {
            message.readAt = readAt;
            changed = true;
          }
      const latestUnread = [...shop.messages]
        .reverse()
        .find((message) => message.sender === counterpart);
      if (latestUnread && shop[readKey] !== latestUnread.createdAt) {
        shop[readKey] = latestUnread.createdAt;
        changed = true;
      }
      const before = shop.messages.length;
      shop.messages = shop.messages.filter(
        (message) => !message.readAt || Date.now() - Date.parse(message.readAt) < 10 * 60 * 1000,
      );
      if (shop.messages.length !== before) changed = true;
      if (changed) saveDb().catch(() => {});
      return res.json({ messages: shop.messages.slice(-100) });
    }
    const text = cleanText(req.body?.text, 1000);
    if (text.length < 1) return res.status(400).json({ error: "اكتب رسالة قبل الإرسال" });
    const role = req.session.user.role;
    const message = {
      id: crypto.randomUUID(),
      sender: role,
      senderName:
        role === "admin"
          ? getDb().settings.adminDisplayName || req.session.user.username
          : shop.name,
      text,
      createdAt: new Date().toISOString(),
    };
    shop.messages.push(message);
    if (shop.messages.length > 500) shop.messages.splice(0, shop.messages.length - 500);
    saveDb()
      .then(() => res.status(201).json({ message }))
      .catch(() => res.status(500).json({ error: "تعذر حفظ الرسالة" }));
  }
  const chatExpiryTimer = setInterval(() => {
    const cutoff = Date.now() - 10 * 60 * 1000;
    let changed = false;
    for (const shop of getDb().shops) {
      const messages = shop.messages || [];
      shop.messages = messages.filter(
        (message) =>
          !message.readAt ||
          !Number.isFinite(Date.parse(message.readAt)) ||
          Date.parse(message.readAt) > cutoff,
      );
      if (shop.messages.length !== messages.length) changed = true;
    }
    if (changed) saveDb().catch(() => {});
  }, 30_000);
  chatExpiryTimer.unref();

  return { chatForShop };
};

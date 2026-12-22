/** تخزين حالة STEP المشفرة ومزامنتها مع Upstash وفق الآلية الحالية. */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

module.exports = function createEncryptedStorage({ config, getDb }) {
  const dataDir = config.dataDir;
  // اسم الملف ومفتاح التشفير الداخليان يظلان ثابتين لحماية بيانات النسخة المنشورة.
  const dbFile = path.join(dataDir, "nawa.enc");
  fs.mkdirSync(dataDir, { recursive: true });

  // مفتاح AES-256-GCM مشتق من سر الجلسة؛ بقاؤه ثابتًا يحافظ على إمكانية فك البيانات الحالية.
  const deriveKey = () =>
    Buffer.from(crypto.hkdfSync("sha256", config.sessionSecret, "", "nawa-store-v1", 32));
  /** يفك ملف قاعدة البيانات ويتحقق من سلامة تشفير AES-GCM قبل تحليل JSON. */
  function decodeDb(encoded) {
    const [version, ivHex, tagHex, body] = encoded.split(":");
    if (version !== "nawa1" || !body) throw new Error("The local database has an unknown format.");
    const decipher = crypto.createDecipheriv("aes-256-gcm", deriveKey(), Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    return JSON.parse(
      Buffer.concat([decipher.update(Buffer.from(body, "base64")), decipher.final()]).toString(
        "utf8",
      ),
    );
  }
  /** يقرأ قاعدة البيانات المشفرة من مسار التخزين الحالي. */
  function readDb() {
    if (fs.existsSync(dbFile)) return decodeDb(fs.readFileSync(dbFile, "utf8"));
    return { users: [], shops: [], orders: [] };
  }
  const redisUrl = config.redisUrl;
  const redisToken = config.redisToken;
  if (Boolean(redisUrl) !== Boolean(redisToken))
    throw new Error("Set both Upstash REST URL and token, or leave both unset.");
  if (redisUrl && new URL(redisUrl).protocol !== "https:")
    throw new Error("Upstash REST storage must use HTTPS.");
  // كاتب واحد فقط يحتفظ بلقطة مشفرة واحدة أثناء انتظار الشبكة.
  // الإصدارات اللاحقة تُجمع في اللقطة التالية، ويظل كل حفظ منتظرًا حتى يشملها.
  let writing = null;
  let dirtyVersion = 0;
  let persistedVersion = 0;
  let remoteVersion = null;
  let healthy = true;
  function encryptDb() {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", deriveKey(), iv);
    const payload = Buffer.concat([cipher.update(JSON.stringify(getDb()), "utf8"), cipher.final()]);
    return [
      "nawa1",
      iv.toString("hex"),
      cipher.getAuthTag().toString("hex"),
      payload.toString("base64"),
    ].join(":");
  }
  /** يرسل أمر REST إلى Upstash مع رمز المصادقة ولا يعيد تفاصيل السر للعميل. */
  async function upstashCommand(command, args = [], body) {
    const url = `${redisUrl}/${command.toLowerCase()}/${args.map((arg) => encodeURIComponent(arg)).join("/")}`;
    const response = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        ...(body === undefined ? {} : { "Content-Type": "text/plain" }),
      },
      body,
      signal: AbortSignal.timeout(10000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.error)
      throw new Error(`Cloud storage ${command} failed (${response.status})`);
    return result.result;
  }
  async function loadRemoteDb() {
    if (!redisUrl) return null;
    const encoded = await upstashCommand("GET", ["nawa:state"]);
    remoteVersion = encoded || null;
    return encoded ? decodeDb(encoded) : null;
  }
  /** يزيد عداد الحماية ويحدد انتهاءه في عملية Redis ذرية واحدة. */
  async function incrementRateLimit(key, seconds) {
    const script =
      "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n";
    const response = await fetch(redisUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${redisToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(["EVAL", script, 1, key, String(seconds)]),
      signal: AbortSignal.timeout(10000),
    });
    const result = await response.json();
    const count = Number(result.result);
    if (!response.ok || result.error || !Number.isSafeInteger(count) || count < 1)
      throw new Error("Rate limiter unavailable");
    return count;
  }
  // يقارن القيمة المشفرة السابقة داخل Redis قبل استبدالها ذريًا.
  async function compareAndSet(encoded) {
    const script =
      "local old=redis.call('GET',KEYS[1]); if (old or '') ~= ARGV[1] then return 0 end; redis.call('SET',KEYS[1],ARGV[2]); return 1";
    const response = await fetch(redisUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${redisToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(["EVAL", script, 1, "nawa:state", remoteVersion || "", encoded]),
      signal: AbortSignal.timeout(10000),
    });
    const result = await response.json();
    if (!response.ok || result.error || Number(result.result) !== 1)
      throw new Error("Storage conflict or unavailable storage; restart after investigation");
    remoteVersion = encoded;
  }
  /** يكتب لقطة واحدة في التخزين البعيد والمحلي دون تراكم نسخ في طابور الذاكرة. */
  async function writeSnapshot() {
    const encoded = encryptDb();
    if (redisUrl) await compareAndSet(encoded);
    const temp = dbFile + ".tmp";
    const file = await fs.promises.open(temp, "w", 0o600);
    try {
      await file.writeFile(encoded);
      await file.sync();
    } finally {
      await file.close();
    }
    await fs.promises.rename(temp, dbFile);
  }

  /** ينتظر وصول كل التغييرات المطلوبة إلى التخزين، مع دمج عمليات الحفظ المتقاربة. */
  async function waitForVersion(version) {
    while (persistedVersion < version) {
      if (!healthy) throw new Error("Storage unavailable");
      if (!writing) {
        const target = dirtyVersion;
        writing = writeSnapshot()
          .then(() => {
            persistedVersion = target;
          })
          .catch((error) => {
            healthy = false;
            throw error;
          })
          .finally(() => {
            writing = null;
          });
      }
      await writing;
    }
  }

  /** يستدعى بعد تعديل الحالة في الذاكرة، ويؤكد الحفظ فقط بعد اكتماله. */
  async function saveDb() {
    if (!healthy) throw new Error("Storage unavailable");
    await waitForVersion(++dirtyVersion);
  }

  /** يتحقق من إمكانية قراءة الحالة دون الكتابة إليها أو كشفها. */
  async function checkReady() {
    if (!healthy) return false;
    if (!redisUrl) return true;
    try {
      await waitForVersion(dirtyVersion);
      const expected = remoteVersion;
      const current = await upstashCommand("GET", ["nawa:state"]);
      return (
        healthy &&
        typeof current === "string" &&
        (current === expected || current === remoteVersion)
      );
    } catch {
      return false;
    }
  }
  return {
    readDb,
    loadRemoteDb,
    saveDb,
    upstashCommand,
    incrementRateLimit,
    checkReady,
    flush: () => waitForVersion(dirtyVersion),
    isHealthy: () => healthy,
  };
};

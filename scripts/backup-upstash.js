/** مهمة نسخ اختيارية تقرأ الحالة المشفرة من Upstash وتحفظ نسخة جديدة فقط. */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { verifyBackup } = require("./encrypted-backup.js");

async function backup({ url, token, secret, directory }, request = fetch) {
  if (!url || new URL(url).protocol !== "https:" || !token || !directory)
    throw new Error("HTTPS storage and backup directory are required");
  const response = await request(`${url.replace(/\/$/, "")}/get/nawa%3Astate`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  if (!response.ok || result.error || typeof result.result !== "string")
    throw new Error("Unable to read encrypted state");
  verifyBackup(result.result, secret);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = path.join(
    directory,
    `step-${new Date().toISOString().replace(/[:.]/g, "-")}-${crypto.randomUUID()}.enc`,
  );
  fs.writeFileSync(file, result.result, { flag: "wx", mode: 0o600 });
  return file;
}
if (require.main === module) {
  backup({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
    secret: process.env.SESSION_SECRET,
    directory: process.env.BACKUP_DIR,
  })
    .then(() => console.log("Encrypted backup created."))
    .catch(() => {
      console.error("Encrypted backup failed.");
      process.exitCode = 1;
    });
}
module.exports = { backup };

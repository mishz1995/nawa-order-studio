/** يفحص استعادة نسخة مشفرة في مجلد مؤقت مستقل دون تعديل أي تخزين حي. */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { verifyBackup } = require("./encrypted-backup.js");
const createStorage = require("../services/encrypted-storage.js");

function checkRestore(encoded, secret) {
  verifyBackup(encoded, secret);
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "step-restore-check-"));
  try {
    fs.writeFileSync(path.join(directory, "nawa.enc"), encoded, { flag: "wx", mode: 0o600 });
    const storage = createStorage({
      config: { dataDir: directory, sessionSecret: secret },
      getDb: () => null,
    });
    const data = storage.readDb();
    return { users: data.users.length, shops: data.shops.length, orders: data.orders.length };
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}
if (require.main === module) {
  try {
    if (!process.argv[2]) throw new Error("Usage: node scripts/restore-check.js BACKUP_FILE");
    const counts = checkRestore(
      fs.readFileSync(process.argv[2], "utf8"),
      process.env.SESSION_SECRET,
    );
    console.log("Isolated restore verified.", JSON.stringify(counts));
  } catch {
    console.error("Isolated restore verification failed.");
    process.exitCode = 1;
  }
}
module.exports = { checkRestore };

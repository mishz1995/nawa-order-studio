/** نسخ ملف الحالة المشفر والتحقق من سلامته دون طباعة البيانات أو السر. */
const fs = require("node:fs");
const crypto = require("node:crypto");

function verifyBackup(encoded, secret) {
  const [version, iv, tag, body, extra] = encoded.split(":");
  if (
    version !== "nawa1" ||
    !/^[a-f0-9]{24}$/i.test(iv || "") ||
    !/^[a-f0-9]{32}$/i.test(tag || "") ||
    !body ||
    extra !== undefined
  )
    throw new Error("Invalid encrypted backup format");
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET is required");
  const key = Buffer.from(crypto.hkdfSync("sha256", secret, "", "nawa-store-v1", 32));
  const cipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "hex"));
  cipher.setAuthTag(Buffer.from(tag, "hex"));
  const data = JSON.parse(
    Buffer.concat([cipher.update(Buffer.from(body, "base64")), cipher.final()]).toString("utf8"),
  );
  if (!Array.isArray(data.users) || !Array.isArray(data.shops) || !Array.isArray(data.orders))
    throw new Error("Invalid database structure");
  return true;
}

if (require.main === module) {
  try {
    const [action, input, output] = process.argv.slice(2);
    if (!["copy", "verify"].includes(action) || !input || (action === "copy" && !output))
      throw new Error(
        "Usage: node scripts/encrypted-backup.js verify INPUT | copy INPUT NEW_OUTPUT",
      );
    const encoded = fs.readFileSync(input, "utf8");
    verifyBackup(encoded, process.env.SESSION_SECRET);
    if (action === "copy") fs.writeFileSync(output, encoded, { flag: "wx", mode: 0o600 });
    console.log(action === "copy" ? "Encrypted backup created and verified." : "Backup verified.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { verifyBackup };

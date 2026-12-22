/** اشتقاق كلمات المرور والتحقق منها ومن رموز المصادقة الثنائية. */
const crypto = require("node:crypto");

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${crypto.scryptSync(password, salt, 64).toString("hex")}`;
};
const validPassword = (password) =>
  typeof password === "string" && password.length >= 8 && password.length <= 128;
const base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32Encode(input) {
  let bits = 0,
    value = 0,
    output = "";
  for (const byte of input) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += base32Alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits) output += base32Alphabet[(value << (5 - bits)) & 31];
  return output;
}
function base32Decode(input) {
  let bits = 0,
    value = 0;
  const output = [];
  for (const char of String(input).replace(/=+$/g, "").toUpperCase()) {
    const index = base32Alphabet.indexOf(char);
    if (index < 0) throw new Error("Invalid base32");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}
function verifyTotp(secret, code) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return false;
  const now = Math.floor(Date.now() / 30_000);
  for (let drift = -1; drift <= 1; drift++) {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(now + drift));
    const digest = crypto.createHmac("sha1", base32Decode(secret)).update(counter).digest();
    const offset = digest[digest.length - 1] & 0x0f;
    const value = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
    if (crypto.timingSafeEqual(Buffer.from(String(value).padStart(6, "0")), Buffer.from(code)))
      return true;
  }
  return false;
}
const verifyPassword = (password, stored) => {
  if (!stored?.startsWith("scrypt$")) return false;
  const [, saltHex, expectedHex] = stored.split("$");
  const expected = Buffer.from(expectedHex, "hex");
  const actual = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), 64);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};

module.exports = { hashPassword, validPassword, base32Encode, verifyTotp, verifyPassword };

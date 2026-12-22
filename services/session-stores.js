/** مخازن الجلسات المشفرة للملفات وUpstash. */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const session = require("express-session");

module.exports = function createSessionStores({ config, upstashCommand }) {
  const dataDir = config.dataDir;
  const redisUrl = config.redisUrl;
  const redisToken = config.redisToken;
  const sessionKey = Buffer.from(
    crypto.hkdfSync("sha256", config.sessionSecret, "", "nawa-session-v1", 32),
  );
  function encryptSession(sessionData) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", sessionKey, iv);
    const body = Buffer.concat([
      cipher.update(JSON.stringify(sessionData), "utf8"),
      cipher.final(),
    ]);
    return [iv.toString("hex"), cipher.getAuthTag().toString("hex"), body.toString("base64")].join(
      ":",
    );
  }
  function decryptSession(encoded) {
    const [ivHex, tagHex, body] = encoded.split(":");
    const decipher = crypto.createDecipheriv("aes-256-gcm", sessionKey, Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    return JSON.parse(
      Buffer.concat([decipher.update(Buffer.from(body, "base64")), decipher.final()]).toString(
        "utf8",
      ),
    );
  }
  // مخزن جلسات Express المشفّر؛ أسماء مفاتيحه القديمة باقية لتوافق المستخدمين.
  class EncryptedUpstashSessionStore extends session.Store {
    get(sid, callback) {
      upstashCommand("GET", [`nawa:session:${sid}`])
        .then((value) => callback(null, value ? decryptSession(value) : null))
        .catch(callback);
    }
    set(sid, sessionData, callback) {
      const expiresAt = sessionData.cookie?.expires
        ? new Date(sessionData.cookie.expires).getTime()
        : Date.now() + 8 * 60 * 60 * 1000;
      const ttl = Math.max(1, Math.ceil((expiresAt - Date.now()) / 1000));
      const key = `nawa:session:${sid}`;
      const value = encryptSession(sessionData);
      fetch(`${redisUrl}/set/${encodeURIComponent(key)}?EX=${ttl}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redisToken}`,
          "Content-Type": "text/plain",
        },
        body: value,
      })
        .then(async (response) => {
          const result = await response.json().catch(() => ({}));
          if (!response.ok || result.error) throw new Error("Session storage write failed");
          callback(null);
        })
        .catch(callback);
    }
    destroy(sid, callback) {
      upstashCommand("DEL", [`nawa:session:${sid}`])
        .then(() => callback(null))
        .catch(callback);
    }
    touch(sid, sessionData, callback) {
      this.set(sid, sessionData, callback);
    }
  }
  // مخزن محلي بديل للجلسات في التطوير فقط، بملفات مشفّرة وصلاحيات مقيدة.
  class EncryptedFileSessionStore extends session.Store {
    constructor() {
      super();
      this.directory = path.join(dataDir, ".sessions");
      this.writeQueues = new Map();
      fs.mkdirSync(this.directory, { recursive: true, mode: 0o700 });
    }
    fileFor(sid) {
      return path.join(
        this.directory,
        `${crypto.createHash("sha256").update(sid).digest("hex")}.enc`,
      );
    }
    get(sid, callback) {
      fs.readFile(this.fileFor(sid), "utf8", (error, encoded) => {
        if (error?.code === "ENOENT") return callback(null, null);
        if (error) return callback(error);
        try {
          const value = decryptSession(encoded);
          if (value.cookie?.expires && new Date(value.cookie.expires).getTime() <= Date.now())
            return this.destroy(sid, (destroyError) => callback(destroyError, null));
          callback(null, value);
        } catch (decodeError) {
          callback(decodeError);
        }
      });
    }
    set(sid, value, callback) {
      const file = this.fileFor(sid),
        previous = this.writeQueues.get(sid) || Promise.resolve();
      const write = previous
        .catch(() => {})
        .then(
          () =>
            new Promise((resolve, reject) => {
              const temp = `${file}.${crypto.randomBytes(6).toString("hex")}.tmp`;
              fs.writeFile(
                temp,
                encryptSession(value),
                { encoding: "utf8", mode: 0o600 },
                (error) => {
                  if (error) return reject(error);
                  const cleanup = (failure) => fs.rm(temp, { force: true }, () => reject(failure));
                  const rename = (attempt = 0) =>
                    fs.rename(temp, file, (renameError) => {
                      if (!renameError) return resolve();
                      if (
                        (renameError.code === "EPERM" || renameError.code === "EEXIST") &&
                        attempt < 3
                      ) {
                        return setTimeout(() => rename(attempt + 1), 20 * (attempt + 1));
                      }
                      if (renameError.code === "EPERM" || renameError.code === "EEXIST") {
                        return fs.rm(file, { force: true }, (removeError) => {
                          if (removeError) return cleanup(renameError);
                          fs.rename(temp, file, (retryError) =>
                            retryError ? cleanup(retryError) : resolve(),
                          );
                        });
                      }
                      cleanup(renameError);
                    });
                  rename();
                },
              );
            }),
        );
      this.writeQueues.set(sid, write);
      const finish = (error) => {
        if (this.writeQueues.get(sid) === write) this.writeQueues.delete(sid);
        callback(error || null);
      };
      write.then(() => finish(), finish);
    }
    destroy(sid, callback) {
      fs.rm(this.fileFor(sid), { force: true }, callback);
    }
    touch(sid, value, callback) {
      this.set(sid, value, callback);
    }
  }

  return { EncryptedUpstashSessionStore, EncryptedFileSessionStore };
};

/** يتحقق من سلامة ترميز ملفات الواجهة قبل النشر. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

function sourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const location = path.join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(location);
    return /\.(js|css|html)$/.test(entry.name) ? [location] : [];
  });
}

test("ملفات الواجهة بترميز UTF-8 سليم دون أحرف استبدال", () => {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  for (const file of sourceFiles(path.resolve(__dirname, "../../public"))) {
    const content = decoder.decode(fs.readFileSync(file));
    assert.ok(!content.includes(String.fromCharCode(0xfffd)), `نص تالف في ${file}`);
  }
});

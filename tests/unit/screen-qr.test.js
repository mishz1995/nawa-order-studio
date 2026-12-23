const test = require("node:test");
const assert = require("node:assert/strict");
const QRCode = require("qrcode");
const createScreenQr = require("../../services/screen-qr");
const createDisplayTokens = require("../../services/display-tokens");

test("رمز الشاشة مستدير وثابت ويُجدد قبل انتهاء صلاحيته", () => {
  let time = 1_800_000_000_000;
  let renders = 0;
  const tokens = createDisplayTokens("test-secret");
  const screenQr = createScreenQr({
    QRCode: { create(...args) { renders++; return QRCode.create(...args); } },
    scanToken: tokens.scanToken,
    appBaseUrl: () => "https://example.test",
    now: () => time,
  });
  const first = screenQr("order-1");
  const svg = Buffer.from(first.image.split(",")[1], "base64").toString();
  assert.match(svg, /rx="0.2"/);
  assert.match(svg, /fill="#fff"/);
  time += 3000;
  assert.equal(screenQr("order-1").image, first.image);
  assert.equal(screenQr("order-1", first.version).image, undefined);
  assert.equal(renders, 1);
  time = (Math.floor(time / 240000) + 1) * 240000;
  assert.notEqual(screenQr("order-1", first.version).version, first.version);
  assert.equal(renders, 2);
});

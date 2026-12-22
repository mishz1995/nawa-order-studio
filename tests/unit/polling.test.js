const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("التحديث يتراجع عند الفشل ويستأنف بعد الاتصال ويتوقف", async () => {
  const timers = new Map(),
    events = new Map();
  let id = 0,
    calls = 0;
  const target = () => ({
    addEventListener: (name, fn) => events.set(name, fn),
    removeEventListener: (name) => events.delete(name),
  });
  const context = {
    window: target(),
    document: { ...target(), hidden: false },
    navigator: { onLine: true },
    setTimeout: (fn, delay) => {
      timers.set(++id, { fn, delay });
      return id;
    },
    clearTimeout: (key) => timers.delete(key),
  };
  vm.runInNewContext(fs.readFileSync("public/scripts/polling.js", "utf8"), context);
  const poll = context.window.StepPolling.start(async () => ++calls > 1, 1000);
  await new Promise(setImmediate);
  assert.equal([...timers.values()][0].delay, 2000);
  context.navigator.onLine = false;
  const timer = [...timers.entries()][0];
  timers.delete(timer[0]);
  await timer[1].fn();
  assert.equal(calls, 1);
  context.navigator.onLine = true;
  events.get("online")();
  const resumed = [...timers.entries()][0];
  assert.equal(resumed[1].delay, 0);
  timers.delete(resumed[0]);
  await resumed[1].fn();
  assert.equal(calls, 2);
  assert.equal([...timers.values()][0].delay, 1000);
  poll.stop();
  assert.equal(timers.size, 0);
  assert.equal(events.size, 0);
});

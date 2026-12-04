import assert from "node:assert/strict";
import test from "node:test";

function createLocalStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

globalThis.window = { localStorage: createLocalStorage() };

const { saveSharedBirth, loadSharedBirth } = await import("../lib/client/shared-birth.ts");

test("shared birth saves and loads across modules", () => {
  window.localStorage.clear();
  assert.equal(loadSharedBirth(), null);

  saveSharedBirth({
    name: "张三",
    calendar: "solar",
    year: "1995",
    month: "8",
    day: "18",
    hour: "10",
    minute: "30",
    gender: "男",
    trueSolar: true,
    birthPlace: "成都",
    longitude: "104.06",
  });

  const loaded = loadSharedBirth();
  assert.ok(loaded);
  assert.equal(loaded.name, "张三");
  assert.equal(loaded.year, "1995");
  assert.equal(loaded.month, "8");
  assert.equal(loaded.day, "18");
  assert.equal(loaded.gender, "男");
  assert.equal(loaded.birthPlace, "成都");
  assert.equal(loaded.longitude, "104.06");

  // Partial updates merge cleanly
  saveSharedBirth({ name: "李四", year: "1998" });
  const updated = loadSharedBirth();
  assert.equal(updated.name, "李四");
  assert.equal(updated.year, "1998");
  assert.equal(updated.month, "8"); // Preserved
  assert.equal(updated.birthPlace, "成都"); // Preserved
});

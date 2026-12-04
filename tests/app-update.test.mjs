import assert from "node:assert/strict";
import test from "node:test";
import { getUpdatePlatform, resolveAppDownloadUrl } from "../lib/client/app-update.ts";

test("iOS apps and iPad desktop browser mode never use the Android update flow", () => {
  assert.equal(getUpdatePlatform("ios"), "ios");
  assert.equal(getUpdatePlatform("web", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), "ios");
  assert.equal(getUpdatePlatform("web", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)", 5), "ios");
  assert.equal(getUpdatePlatform("web", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)", 0), "web");
  assert.equal(getUpdatePlatform("android"), "android");
  assert.equal(getUpdatePlatform("web", "Mozilla/5.0 (Linux; Android 14)"), "android");
});

test("App downloads resolve to same-origin, versioned APKs only", () => {
  const origin = "https://ziwei.chanderaskhar.xyz";
  assert.equal(resolveAppDownloadUrl("/download/zhiwei-v1.2.0.apk", origin), `${origin}/download/zhiwei-v1.2.0.apk`);
  assert.equal(resolveAppDownloadUrl("/download/zhiwei-latest.apk", origin), `${origin}/download/zhiwei-latest.apk`);
  for (const path of ["https://evil.example/download/zhiwei-v1.2.0.apk", "javascript:alert(1)", "/download/other.apk", "/api/auth/me", "/download/../private.apk"]) {
    assert.throws(() => resolveAppDownloadUrl(path, origin));
  }
});

test("App version API has a new versioned download URL and disables metadata caching", async () => {
  const { default: worker } = await import(`../dist/server/index.js?app-version=${Date.now()}`);
  const response = await worker.fetch(new Request("https://ziwei.chanderaskhar.xyz/api/app/version"), {
    ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
  }, { waitUntil() {}, passThroughOnException() {} });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const info = await response.json();
  assert.equal(info.versionCode, 3);
  assert.equal(info.versionName, "1.2.0");
  assert.equal(info.downloadUrl, `/download/zhiwei-v${info.versionName}.apk`);
});

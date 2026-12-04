import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (relative) => readFile(new URL(`../${relative}`, import.meta.url), "utf8");

test("iOS scene, storyboard and build target register the same native controller", async () => {
  const [scene, storyboard, project, controller, config] = await Promise.all([
    read("ios/App/App/SceneDelegate.swift"), read("ios/App/App/Base.lproj/Main.storyboard"),
    read("ios/App/App.xcodeproj/project.pbxproj"), read("ios/App/App/ZhiweiViewController.swift"),
    read("ios/App/App/capacitor.config.json"),
  ]);
  assert.match(scene, /rootViewController = ZhiweiViewController\(\)/);
  assert.match(storyboard, /customClass="ZhiweiViewController"/);
  assert.match(project, /ZhiweiViewController\.swift in Sources/);
  assert.match(controller, /registerPluginInstance\(ZhiweiIOSInfoPlugin\(\)\)/);
  assert.match(controller, /jsName = "ZhiweiUpdate"/);
  const settings = JSON.parse(config);
  assert.equal(settings.server.url, "https://ziwei.chanderaskhar.xyz");
  assert.equal(settings.ios.contentInset, "never");
  assert.equal(settings.ios.preferredContentMode, "mobile");
});

test("native app icons and Apple touch icon have correct raster dimensions", async () => {
  for (const [path, size] of [["ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png",1024], ["public/apple-touch-icon.png",180], ["public/icons/icon-512.png",512], ["android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png",192]]) {
    const png = await readFile(new URL(`../${path}`, import.meta.url));
    assert.equal(png.subarray(1,4).toString(), "PNG", path);
    assert.equal(png.readUInt32BE(16), size, path);
    assert.equal(png.readUInt32BE(20), size, path);
    assert.equal(png[25], 2, `${path} should be opaque RGB`);
  }
  const [logo, fallback] = await Promise.all([read("public/favicon.svg"), read("native-web/logo.svg")]);
  assert.equal(logo, fallback);
  assert.match(logo, /知微 · 微/);
  assert.doesNotMatch(logo, /<text/);
});

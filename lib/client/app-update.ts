import { Capacitor, registerPlugin } from "@capacitor/core";

type UpdatePlugin = {
  getInfo(): Promise<{ versionCode: number; versionName: string }>;
  download(options: { url: string }): Promise<{ downloadId: number }>;
};

const nativeUpdate = registerPlugin<UpdatePlugin>("ZhiweiUpdate");

export function hasNativeUpdater() {
  return Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("ZhiweiUpdate");
}

export function isLegacyAndroidApp() {
  return Capacitor.getPlatform() === "android" && !hasNativeUpdater();
}

export function getInstalledAppInfo() {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("ZhiweiUpdate") ? nativeUpdate.getInfo() : Promise.resolve(null);
}

export function getUpdatePlatform(platform: string, userAgent = "", maxTouchPoints = 0): "ios" | "android" | "web" {
  if (platform === "ios" || /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)) return "ios";
  if (platform === "android" || /Android/i.test(userAgent)) return "android";
  return "web";
}

export function getClientUpdatePlatform() {
  return getUpdatePlatform(Capacitor.getPlatform(), typeof navigator === "undefined" ? "" : navigator.userAgent, typeof navigator === "undefined" ? 0 : navigator.maxTouchPoints);
}

export function downloadAppUpdate(url: string) {
  return nativeUpdate.download({ url });
}

export function resolveAppDownloadUrl(path: string, origin: string) {
  const url = new URL(path, origin);
  if (url.origin !== new URL(origin).origin || !/^\/download\/zhiwei-(?:v\d+\.\d+\.\d+|latest)\.apk$/.test(url.pathname)) {
    throw new Error("安装包地址无效，请稍后重新检查更新。");
  }
  return url.href;
}

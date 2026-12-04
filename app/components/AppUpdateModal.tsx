"use client";

import { useEffect, useState } from "react";
import { downloadAppUpdate, getClientUpdatePlatform, getInstalledAppInfo, hasNativeUpdater, isLegacyAndroidApp, resolveAppDownloadUrl } from "../../lib/client/app-update";

export type VersionInfo = {
  versionCode: number;
  versionName: string;
  title: string;
  publishDate?: string;
  changelog: string[];
  downloadUrl: string;
  fileSize?: string;
  forceUpdate?: boolean;
};

type AppUpdateModalProps = {
  open: boolean;
  versionInfo: VersionInfo | null;
  onClose: () => void;
};

export default function AppUpdateModal({ open, versionInfo, onClose }: AppUpdateModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState("");
  const [installedCode, setInstalledCode] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getInstalledAppInfo().then((info) => {
      if (active) setInstalledCode(info?.versionCode ?? null);
    }).catch(() => { if (active) setInstalledCode(null); });
    return () => { active = false; };
  }, [open]);

  if (!open || !versionInfo) return null;
  const upToDate = installedCode !== null && installedCode >= versionInfo.versionCode;

  async function handleStartUpdate() {
    setDownloading(true);
    setNotice("");
    try {
      if (getClientUpdatePlatform() === "ios") {
        setNotice("这是 Android 安装包，不能安装到 iPhone 或 iPad。iOS 安装包需使用 Apple 签名后的分发渠道。");
        return;
      }
      const url = resolveAppDownloadUrl(versionInfo!.downloadUrl, window.location.origin);
      if (hasNativeUpdater()) {
        await downloadAppUpdate(url);
        setNotice("已加入系统下载任务，请在通知栏查看进度，下载完成后点按安装。");
      } else if (isLegacyAndroidApp()) {
        await navigator.clipboard.writeText(url);
        setNotice("旧版 App 不支持下载，地址已复制。请打开手机浏览器粘贴下载，无需卸载原 App。");
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setNotice("已打开下载地址。如果未开始下载，请复制链接到浏览器打开。");
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "下载未启动，请复制链接到浏览器打开。");
    } finally {
      setDownloading(false);
    }
  }

  async function copyDownloadLink() {
    try {
      await navigator.clipboard.writeText(resolveAppDownloadUrl(versionInfo!.downloadUrl, window.location.origin));
      setNotice("下载地址已复制，请在手机浏览器打开。");
    } catch {
      setNotice("未能复制，请长按下方下载地址复制到浏览器。");
    }
  }

  return (
    <div className="case-action-overlay app-update-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="app-update-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Top Decorative Banner */}
        <div className="update-dialog-head">
          <div className="update-seal">
            <span>新</span>
          </div>
          <span className="update-badge-pill">{upToDate ? "已是最新版本" : "安卓应用"}</span>
          <h3>{versionInfo.title || `知微 v${versionInfo.versionName}`}</h3>
          <p className="update-subtitle">
            {versionInfo.publishDate ? `发布于 ${versionInfo.publishDate}` : "体验更臻完善的易学推演"}
            {versionInfo.fileSize && ` · 大小约 ${versionInfo.fileSize}`}
          </p>
        </div>

        {/* Changelog Content */}
        <div className="update-changelog-box">
          <span className="changelog-kicker">更新要点</span>
          <ul>
            {versionInfo.changelog.map((log, index) => (
              <li key={index}>
                <span className="bullet">◈</span>
                <p>{log}</p>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer Actions */}
        <div className="update-dialog-actions">
          {!versionInfo.forceUpdate && (
            <button
              type="button"
              className="btn-update-cancel"
              onClick={onClose}
              disabled={downloading}
            >
              稍后再说
            </button>
          )}
          <button
            type="button"
            className="btn-update-confirm"
            onClick={handleStartUpdate}
            disabled={downloading}
          >
            {downloading ? "正在启动下载..." : upToDate ? "重新下载安装包" : "下载安装包 ↗"}
          </button>
        </div>

        <small className="update-hint-text">
          下载完成后点按安装包更新，无需卸载原 App。若系统提示，请允许当前浏览器或文件管理器安装应用。
        </small>
        {notice && <p className="update-download-notice" role="status">{notice}</p>}
        <div className="update-download-fallback"><button type="button" onClick={copyDownloadLink}>复制下载地址</button><a href={versionInfo.downloadUrl} target="_blank" rel="noopener noreferrer">{typeof window !== "undefined" ? new URL(versionInfo.downloadUrl, window.location.origin).href : versionInfo.downloadUrl}</a></div>
      </div>
    </div>
  );
}

export const runtime = "edge";

export async function GET() {
  // Current latest released version metadata
  const versionData = {
    versionCode: 3,
    versionName: "1.2.0",
    minSupportedVersion: 1,
    title: "知微 v1.2.0",
    publishDate: "2026-09-27",
    changelog: [
      "底部新增档案，统一管理紫微与八字命盘",
      "登录入口移至我的，统一手机端界面与操作体验",
      "修复安装包下载，支持通知栏查看下载进度",
      "独立版本下载地址，避免获取到缓存旧包",
    ],
    downloadUrl: "/download/zhiwei-v1.2.0.apk",
    fileSize: "1.0 MB",
    forceUpdate: false,
  };

  return Response.json(versionData, {
    headers: {
      "cache-control": "no-store",
    },
  });
}

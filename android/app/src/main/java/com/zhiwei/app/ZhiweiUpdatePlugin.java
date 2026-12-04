package com.zhiwei.app;

import android.app.DownloadManager;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Environment;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ZhiweiUpdate")
public class ZhiweiUpdatePlugin extends Plugin {
    @PluginMethod
    public void getInfo(PluginCall call) {
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            JSObject result = new JSObject();
            result.put("versionCode", Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode);
            result.put("versionName", info.versionName);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("无法读取安装版本", error);
        }
    }

    @PluginMethod
    public void download(PluginCall call) {
        try {
            long id = enqueue(getContext(), call.getString("url"));
            JSObject result = new JSObject();
            result.put("downloadId", id);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("下载未启动，请在浏览器中下载安装包", error);
        }
    }

    static long enqueue(Context context, String url) {
        if (url == null) throw new IllegalArgumentException("缺少下载地址");
        Uri uri = Uri.parse(url);
        String path = uri.getPath();
        if (!"https".equals(uri.getScheme()) || !"ziwei.chanderaskhar.xyz".equals(uri.getHost())
            || (uri.getPort() != -1 && uri.getPort() != 443) || uri.getUserInfo() != null
            || path == null || !path.matches("/download/zhiwei-(v[0-9]+\\.[0-9]+\\.[0-9]+|latest)\\.apk")) {
            throw new IllegalArgumentException("只允许下载官方安装包");
        }
        DownloadManager manager = (DownloadManager) context.getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager == null) throw new IllegalStateException("下载管理器不可用");
        DownloadManager.Request request = new DownloadManager.Request(uri)
            .setTitle("知微安装包")
            .setDescription("下载完成后点按通知安装更新")
            .setMimeType("application/vnd.android.package-archive")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS,
                uri.getLastPathSegment().replace(".apk", "-" + System.currentTimeMillis() + ".apk"));
        return manager.enqueue(request);
    }
}

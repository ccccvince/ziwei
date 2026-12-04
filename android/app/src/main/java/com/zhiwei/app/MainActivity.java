package com.zhiwei.app;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;
import android.widget.Toast;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ZhiweiUpdatePlugin.class);
        super.onCreate(savedInstanceState);
        if (getBridge() == null) return;
        getBridge().getWebView().setDownloadListener((url, userAgent, disposition, mimeType, length) -> {
            try {
                ZhiweiUpdatePlugin.enqueue(this, url);
                Toast.makeText(this, "已开始下载，可在通知栏查看进度", Toast.LENGTH_LONG).show();
            } catch (Exception error) {
                Toast.makeText(this, "下载未启动，请在浏览器中下载安装包", Toast.LENGTH_LONG).show();
            }
        });
    }
}

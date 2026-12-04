# 知微 iOS

工程：`ios/App/App.xcodeproj`，包名 `com.zhiwei.app`，版本 1.2.1（build 4），最低 iOS 15。

功能页面与 Android 共用线上网站：紫微、八字、周易、AI 问答、档案、个人中心。此版本需联网，不是离线排盘包。原生图标与启动画面沿用网页印章，文字统一为“微”；支持 iOS 返回手势。账号和 API 密钥保留在服务器，原生包不包含服务端密钥。

## 构建环境

需要完整 Xcode 26 或更新版本；仅安装 Command Line Tools、VS Code、Android Studio 无法构建 iOS 应用。当前电脑已安装 Xcode 16.2，位于 `/Users/vinceyuan/Downloads/Xcode.app`，系统为 macOS 15.7.7；全局工具链仍选择 Command Line Tools，尚无可用代码签名证书或模拟器。用显式 `DEVELOPER_DIR` 尝试构建后，工程依赖已成功解析，但构建在目标选择阶段因 iOS 平台组件未就绪而停止，尚未生成 IPA，也未完成模拟器或真机验证。

请升级到与当前系统兼容的 Xcode 26.3（Apple 要求 macOS 15.6 或更新版本），首次启动安装 iOS 平台/模拟器组件。不要只为了此工程直接安装要求 macOS 26 的更高版本，也不要为绕过环境要求降级 Capacitor。版本兼容表见 [Apple Xcode 系统要求](https://developer.apple.com/xcode/system-requirements)。

1. 从 Mac App Store 安装 Xcode，打开一次完成组件安装。
2. Xcode → Settings → Accounts，登录自己的 Apple 账号。不要把密码或证书私钥发到聊天里。
3. 打开 `ios/App/App.xcodeproj`，选择 App target → Signing & Capabilities → 自己的 Team。工程没有预填任何开发者 Team。
4. 接上 iPhone，信任电脑，按系统要求启用 Developer Mode，在 Xcode 中选设备并 Run。

模拟器构建：

```bash
sh scripts/ios-build.sh simulator
```

如果 Xcode 仍放在下载目录、未设为全局工具链，可只为这次构建指定路径（不改变系统设置）：

```bash
DEVELOPER_DIR=/Users/vinceyuan/Downloads/Xcode.app/Contents/Developer sh scripts/ios-build.sh simulator
```

脚本会先检查 Xcode 版本，不兼容时直接给出提示，不启动打包。通过编译不等于通过模拟器运行或真机测试，后两项需要实际设备/运行环境。

签名归档（先在 Xcode 中设置账号和 Team）：

```bash
ZHIWEI_APPLE_TEAM_ID=你的TeamID sh scripts/ios-build.sh archive
```

归档生成后，通过 Xcode Organizer 校验并分发；不会自动上传、创建证书或提交审核。若 Xcode 已装好但终端仍选择 Command Line Tools，可在 Xcode → Settings → Locations → Command Line Tools 选对应 Xcode。

## 给别人安装

个人设备测试可使用自己的开发签名；给其他人测试通常使用 Apple Developer Program 与 TestFlight。IPA 不是 APK，不能把未签名文件放到网站就让任意 iPhone 安装。当前没有配置 TestFlight 或 App Store 下载地址，因此 iOS 的更新入口显示版本/分发说明，不会提供 Android APK。

提交 TestFlight / App Store 前，需实测键盘遮挡、刘海安全区、返回手势、登录、档案保存与 AI 输出。当前应用加载线上网页，现有支付宝会员购买还需按 Apple 审核规则设计 iOS 数字内容购买流程，并补齐隐私政策、账号删除和 App Store 隐私问卷；不能把当前工程称作已可上架版本。第三方依赖的 PrivacyInfo.xcprivacy 由 Capacitor SPM 包提供，最终以 Xcode 的隐私报告核验。

本地网页修改只有发布到正式网站后才会在联网 App 中生效。此轮 iOS 适配与图标改动尚未发布到线上。

## 统一图标

矢量源：`public/favicon.svg`。所有平台 PNG 由 `scripts/generate-app-icons.mjs` 生成，避免图标各自修改。源 SVG 使用矢量字形，缺少中文字体的构建机也能保持同样外观。

参考：[Capacitor iOS 环境要求](https://capacitorjs.com/docs/ios)、[TestFlight 分发说明](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)、[Apple 审核指南](https://developer.apple.com/app-store/review/guidelines/)。

#!/bin/sh
set -eu

task_project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$task_project_root"

if ! xcodebuild -version >/dev/null 2>&1; then
  echo "缺少完整 Xcode。请从 Mac App Store 安装 Xcode 26 或更新版本，并打开一次完成组件安装。" >&2
  echo "VS Code 与 Android Studio 不包含 iOS SDK，不能替代 Xcode 打包。" >&2
  exit 1
fi

task_xcode_major=$(xcodebuild -version | awk '$1 == "Xcode" { split($2, parts, "."); print parts[1]; exit }')
case "$task_xcode_major" in
  ''|*[!0-9]*) echo "无法识别 Xcode 版本，请先打开 Xcode 完成初始化。" >&2; exit 1 ;;
esac
if [ "$task_xcode_major" -lt 26 ]; then
  echo "当前 Xcode 主版本为 ${task_xcode_major}，Capacitor 8 要求 Xcode 26 或更新版本。" >&2
  echo "macOS 15.7 可安装 Xcode 26.3；首次启动时请安装 iOS 平台/模拟器组件。" >&2
  echo "未修改全局工具链，也不会自动降级 Capacitor。" >&2
  exit 1
fi

npx cap sync ios
case "${1:-simulator}" in
  simulator)
    xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
      -destination 'generic/platform=iOS Simulator' \
      -derivedDataPath outputs/ios/DerivedData CODE_SIGNING_ALLOWED=NO build
    ;;
  archive)
    if [ -z "${ZHIWEI_APPLE_TEAM_ID:-}" ]; then
      echo "请设置 ZHIWEI_APPLE_TEAM_ID 为自己的 Apple Developer Team ID，勿填密码。" >&2
      exit 1
    fi
    xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
      -destination 'generic/platform=iOS' -archivePath outputs/ios/Zhiwei.xcarchive \
      DEVELOPMENT_TEAM="$ZHIWEI_APPLE_TEAM_ID" -allowProvisioningUpdates archive
    ;;
  *) echo "用法：sh scripts/ios-build.sh [simulator|archive]" >&2; exit 2 ;;
esac

import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.zhiwei.app",
  appName: "知微",
  webDir: "native-web",
  ios: {
    preferredContentMode: "mobile",
    contentInset: "never",
    backgroundColor: "#f8f6f0",
    allowsLinkPreview: false,
    loggingBehavior: "debug",
  },
  server: {
    url: "https://ziwei.chanderaskhar.xyz",
    cleartext: true,
    androidScheme: "https",
    iosScheme: "https",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: "#f8f6f0",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#f8f6f0",
    },
  },
};

export default config;

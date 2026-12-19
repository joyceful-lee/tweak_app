import type { CapacitorConfig } from "@capacitor/cli";
const config: CapacitorConfig = {
  appId: "com.tweak.myapp",
  appName: "Tweak",
  webDir: "dist",
  android: { path: "mobile/android" },
  ios: { path: "mobile/ios" },
  plugins: {
    CapacitorHttp: { enabled: true },
    SplashScreen: { launchAutoHide: true },
  },
};
export default config;

import type { CapacitorConfig } from "@capacitor/cli";

const maxApp = process.env["CAP_APP_VARIANT"] === "max";
const config: CapacitorConfig = {
  appId: maxApp ? "com.neuron.max" : "com.jarvis.voiceassistant",
  appName: maxApp ? "MAX" : "AURA",
  webDir: "dist",
  server: {
    androidScheme: "https",
    cleartext: false,
    ...(process.env.CAP_SERVER_URL ? { url: process.env.CAP_SERVER_URL } : {}),
  },
  android: {
    allowMixedContent: false,
    // Set by the build only when the Firebase config for this app id was added. The site reads it
    // before it registers the phone for notifications: registering in a build without Firebase crashes the app.
    ...(process.env["CAP_PUSH"] === "1" ? { appendUserAgent: "AuraPush/1" } : {}),
  },
  plugins: {
    LocalNotifications: {
      smallIcon: "ic_stat_icon",
      iconColor: "#00E5FF",
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;

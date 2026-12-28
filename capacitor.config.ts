import { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.linkup.app",
  appName: "LinkUpApp",
  webDir: "dist",
  plugins: {
    PushNotifications: {
      presentationOptions: [],
    },
  },
  server: {
    // Production-safe default: the packaged WebView origin is HTTPS, so the
    // API and WebSocket endpoints must also be HTTPS/WSS (set at build time
    // via VITE_API_BASE_URL). Do not revert this to "http" to make a
    // cleartext/localhost backend work in a release build; see RELEASE.md
    // for the debug-only localhost exception.
    androidScheme: "https",
  },
};

export default config;

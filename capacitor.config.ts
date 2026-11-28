/**
 * CAPACITOR CONFIGURATION
 * Wraps the live Vercel production deployment of Houses Hub into a native Android app shell.
 * 
 * By pointing server.url to your live Vercel URL:
 * 1. Future updates, page enhancements, and bug fixes appear automatically on mobile without rebuilding the APK.
 * 2. Supabase Realtime, Storage uploads, and interactive Leaflet maps work seamlessly.
 */
export interface CapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  server?: {
    url?: string;
    cleartext?: boolean;
    [key: string]: any;
  };
  android?: {
    allowMixedContent?: boolean;
    captureInput?: boolean;
    webContentsDebuggingEnabled?: boolean;
    [key: string]: any;
  };
  [key: string]: any;
}

const config: CapacitorConfig = {
  appId: 'com.houseshub.app',
  appName: 'Houses Hub',
  webDir: 'public',
  server: {
    // Live Vercel production URL (overrideable via CAPACITOR_SERVER_URL environment variable)
    url: process.env.CAPACITOR_SERVER_URL || 'https://houses-hub.vercel.app',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: true,
  },
};

export default config;

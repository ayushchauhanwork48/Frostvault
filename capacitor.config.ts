import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.frostvault.notes',
  appName: 'FrostVault Notes',
  webDir: 'dist',
  backgroundColor: '#0b1016',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0b1016',
      overlaysWebView: false,
    },
  },
};

export default config;

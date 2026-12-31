import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.qrcodeintelligentscanner.android',
  appName: 'Qr Docxit',
  webDir: 'dist',
  server: {
    url: 'https://www.qscans.top',
    cleartext: false,
    allowNavigation: ['www.qscans.top', 'qscans.top', 'www.qheystv.co.uk', 'qheystv.co.uk']
  },
  android: {
    allowMixedContent: false,
    captureInput: true
  }
};

export default config;

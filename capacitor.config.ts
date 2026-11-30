import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'br.com.meifacil.app',
  appName: 'MEI Fácil — Copiloto do MEI',
  webDir: 'public',
  server: {
    url: process.env.CAPACITOR_SERVER_URL || 'https://app.meifacil.com.br',
    androidScheme: 'https',
    iosScheme: 'https',
    allowNavigation: [
      'app.meifacil.com.br',
      '*.mercadopago.com.br',
      '*.mercadopago.com',
      'wa.me',
      '*.gov.br',
    ],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#0f172a',
  },
  ios: {
    contentInset: 'automatic',
    backgroundColor: '#0f172a',
    preferredContentMode: 'mobile',
  },
}

export default config

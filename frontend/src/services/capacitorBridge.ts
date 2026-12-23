import { Capacitor } from '@capacitor/core';
import type { jsPDF } from 'jspdf';

export const DEFAULT_RENDER_API_URL = 'https://respira-backend.onrender.com';

export function isNativeCapacitorApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Resolve a URL base da API de forma segura para Web (Vercel/dev) e Android (Capacitor WebView).
 * No WebView nativo do Android, paths relativos `/api` ou `localhost:3333` falhariam;
 * por isso fazemos fallback automático para o backend na Render quando `VITE_API_URL`
 * estiver ausente ou apontando para localhost no build nativo.
 */
export function resolveApiBaseUrl(configuredEnvUrl?: string): string {
  const cleaned = (configuredEnvUrl ?? '').trim().replace(/\/$/, '');
  const isNative = isNativeCapacitorApp();

  if (cleaned) {
    const pointsToLoopback =
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleaned);
    if (isNative && pointsToLoopback) {
      return DEFAULT_RENDER_API_URL;
    }
    return cleaned;
  }

  return isNative ? DEFAULT_RENDER_API_URL : 'http://localhost:3333';
}

/**
 * Configura StatusBar e botão físico Voltar no Android sem impactar o PWA na Web.
 */
export async function initCapacitorNativeBridge(): Promise<void> {
  if (!isNativeCapacitorApp()) return;

  try {
    const [{ StatusBar, Style }, { App }] = await Promise.all([
      import('@capacitor/status-bar'),
      import('@capacitor/app'),
    ]);

    await StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined);
    await StatusBar.setBackgroundColor({ color: '#0F172A' }).catch(() => undefined);

    await App.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack && window.history.length > 1) {
        window.history.back();
      } else {
        void App.exitApp();
      }
    }).catch(() => undefined);
  } catch {
    // Falha silenciosa fora do runtime nativo
  }
}

/**
 * Salva/baixa o PDF na Web (doc.save) ou grava no Cache e abre o compartilhamento nativo no Android.
 */
export function saveOrSharePdfDocument(doc: jsPDF, fileName: string): void {
  if (!isNativeCapacitorApp()) {
    doc.save(fileName);
    return;
  }

  void (async () => {
    try {
      const [{ Filesystem, Directory }, { Share }] = await Promise.all([
        import('@capacitor/filesystem'),
        import('@capacitor/share'),
      ]);

      const dataUri = doc.output('datauristring');
      const base64Data = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;

      const writeResult = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true,
      });

      await Share.share({
        title: 'Relatório Respira (PDF)',
        text: 'Seu relatório gerado pelo aplicativo Respira.',
        url: writeResult.uri,
        dialogTitle: 'Abrir ou compartilhar relatório PDF',
      });
    } catch {
      // Fallback seguro caso o compartilhamento nativo seja cancelado ou indisponível
      doc.save(fileName);
    }
  })();
}

export type MapPlatform = 'ios' | 'android' | 'desktop';

export interface NativeMapLinkParams {
  latitude?: number | null;
  longitude?: number | null;
  query?: string | null;
  userAgent?: string;
}

export interface NativeMapLinkResult {
  url: string | null;
  platform: MapPlatform;
  appLabel: string;
}

export const NATIVE_MAPS_LIMITATION_NOTICE =
  'Este botão abre o aplicativo de mapas do seu aparelho para visualização e navegação. O acompanhamento contínuo de trajeto dentro do aplicativo nativo do mapa não é retornado automaticamente ao navegador.';

export function detectMapPlatform(customUserAgent?: string): MapPlatform {
  const ua =
    customUserAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent : '');

  if (/iPad|iPhone|iPod/i.test(ua)) {
    return 'ios';
  }
  if (
    !customUserAgent &&
    typeof navigator !== 'undefined' &&
    /Macintosh/i.test(ua) &&
    navigator.maxTouchPoints > 1
  ) {
    return 'ios';
  }
  if (/Android/i.test(ua)) {
    return 'android';
  }
  return 'desktop';
}

/**
 * Gera URL segura para abrir o aplicativo nativo de mapas do dispositivo:
 * - iOS: https://maps.apple.com/?daddr=<lat>,<lng> (ou ?q=<endereço>)
 * - Android / Desktop: https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng> (ou busca)
 */
export function buildNativeMapUrl(params: NativeMapLinkParams): NativeMapLinkResult {
  const platform = detectMapPlatform(params.userAgent);
  const appLabel = platform === 'ios' ? 'Apple Maps' : 'Google Maps';

  const hasCoords =
    typeof params.latitude === 'number' &&
    Number.isFinite(params.latitude) &&
    typeof params.longitude === 'number' &&
    Number.isFinite(params.longitude);

  const cleanQuery = params.query?.trim() || '';

  if (hasCoords) {
    const coords = `${params.latitude},${params.longitude}`;
    if (platform === 'ios') {
      return {
        url: `https://maps.apple.com/?daddr=${encodeURIComponent(coords)}`,
        platform,
        appLabel,
      };
    }
    return {
      url: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(coords)}`,
      platform,
      appLabel,
    };
  }

  if (cleanQuery) {
    if (platform === 'ios') {
      return {
        url: `https://maps.apple.com/?q=${encodeURIComponent(cleanQuery)}`,
        platform,
        appLabel,
      };
    }
    return {
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleanQuery)}`,
      platform,
      appLabel,
    };
  }

  return { url: null, platform, appLabel };
}

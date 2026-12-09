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

export interface RouteWaypoint {
  latitude: number;
  longitude: number;
  label?: string | null;
  timestamp?: string | null;
}

export interface NativeRouteMapResult {
  url: string | null;
  platform: MapPlatform;
  appLabel: string;
  pointCount: number;
}

export const ROUTE_IMPORT_BROWSER_NOTICE =
  'Por privacidade dos navegadores, o app não lê automaticamente o banco interno do Google Maps ou Apple Maps. O percurso é registrado enquanto o Respira está ativo ou importando seu arquivo JSON/KML.';

function haversineMetersSimple(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function sampleIntermediateWaypoints(points: RouteWaypoint[], maxStops = 9): RouteWaypoint[] {
  if (points.length <= maxStops) return points;
  const sampled: RouteWaypoint[] = [];
  const step = (points.length - 1) / (maxStops - 1);
  for (let i = 0; i < maxStops; i += 1) {
    const idx = Math.round(i * step);
    const pt = points[idx];
    if (pt) sampled.push(pt);
  }
  return sampled;
}

/**
 * Gera URL de percurso completo com origem, paradas intermediárias (waypoints) e destino:
 * - Android / Desktop (Google Maps):
 *   https://www.google.com/maps/dir/?api=1&origin=lat,lng&destination=lat,lng&waypoints=lat1,lng1|lat2,lng2
 * - iOS (Apple Maps):
 *   https://maps.apple.com/?saddr=lat,lng&daddr=lat1,lng1+to:lat2,lng2+to:destLat,destLng
 */
export function buildNativeRouteMapUrl(
  rawPoints: RouteWaypoint[],
  customUserAgent?: string
): NativeRouteMapResult {
  const platform = detectMapPlatform(customUserAgent);
  const appLabel = platform === 'ios' ? 'Apple Maps' : 'Google Maps';

  const valid = rawPoints.filter(
    (p) =>
      typeof p.latitude === 'number' &&
      Number.isFinite(p.latitude) &&
      p.latitude >= -90 &&
      p.latitude <= 90 &&
      typeof p.longitude === 'number' &&
      Number.isFinite(p.longitude) &&
      p.longitude >= -180 &&
      p.longitude <= 180
  );

  // Deduplica pontos consecutivos muito próximos (< 25m)
  const deduped: RouteWaypoint[] = [];
  for (const pt of valid) {
    const prev = deduped[deduped.length - 1];
    if (
      !prev ||
      haversineMetersSimple(prev.latitude, prev.longitude, pt.latitude, pt.longitude) >= 25
    ) {
      deduped.push(pt);
    }
  }

  if (deduped.length === 0) {
    return { url: null, platform, appLabel, pointCount: 0 };
  }

  if (deduped.length === 1) {
    const single = buildNativeMapUrl({
      latitude: deduped[0].latitude,
      longitude: deduped[0].longitude,
      query: deduped[0].label ?? undefined,
      userAgent: customUserAgent,
    });
    return {
      url: single.url,
      platform: single.platform,
      appLabel: single.appLabel,
      pointCount: 1,
    };
  }

  const origin = deduped[0];
  const destination = deduped[deduped.length - 1];
  const middle = sampleIntermediateWaypoints(deduped.slice(1, -1), 9);

  const fmt = (p: RouteWaypoint) => `${p.latitude.toFixed(6)},${p.longitude.toFixed(6)}`;

  if (platform === 'ios') {
    const daddrStops = [...middle, destination].map((p) => fmt(p)).join('+to:');
    return {
      url: `https://maps.apple.com/?saddr=${encodeURIComponent(fmt(origin))}&daddr=${daddrStops}`,
      platform,
      appLabel,
      pointCount: deduped.length,
    };
  }

  const queryParts = [
    'api=1',
    `origin=${encodeURIComponent(fmt(origin))}`,
    `destination=${encodeURIComponent(fmt(destination))}`,
  ];
  if (middle.length > 0) {
    const waypointsParam = middle.map((p) => fmt(p)).join('|');
    queryParts.push(`waypoints=${encodeURIComponent(waypointsParam)}`);
  }

  return {
    url: `https://www.google.com/maps/dir/?${queryParts.join('&')}`,
    platform,
    appLabel,
    pointCount: deduped.length,
  };
}

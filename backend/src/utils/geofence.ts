import crypto from 'crypto';
import { sanitizePlainText } from './sanitize';

export interface SavedLocation {
  id: string;
  name: string;
  activity?: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  addressLabel?: string;
}

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Calcula a distância geodésica entre duas coordenadas (em metros) usando a fórmula de Haversine.
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

export function isWithinGeofence(
  userLat: number,
  userLng: number,
  location: Pick<SavedLocation, 'latitude' | 'longitude' | 'radiusMeters'>
): { inside: boolean; distanceMeters: number } {
  const distanceMeters = calculateDistanceMeters(
    userLat,
    userLng,
    location.latitude,
    location.longitude
  );
  return {
    inside: distanceMeters <= location.radiusMeters,
    distanceMeters,
  };
}

/**
 * Arredonda coordenadas a 2 casas decimais (~1.1 km) para exibição segura e privada na rede neural,
 * sem expor coordenadas exatas desnecessariamente na interface.
 */
export function formatApproxCoords(latitude: number, longitude: number): string {
  return `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`;
}

export function normalizeSavedLocations(raw: unknown): SavedLocation[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const normalized: SavedLocation[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;

    const name = typeof record.name === 'string' ? sanitizePlainText(record.name, 100) : '';
    const activity =
      typeof record.activity === 'string' ? sanitizePlainText(record.activity, 120) : '';
    const addressLabel =
      typeof record.addressLabel === 'string'
        ? sanitizePlainText(record.addressLabel, 140)
        : '';

    const latitude = Number(record.latitude);
    const longitude = Number(record.longitude);
    const rawRadius = Number(record.radiusMeters ?? 150);

    if (
      !name ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      continue;
    }

    const radiusMeters = Number.isFinite(rawRadius)
      ? Math.max(50, Math.min(2000, Math.round(rawRadius)))
      : 150;

    const id =
      typeof record.id === 'string' && record.id.trim().length > 0
        ? sanitizePlainText(record.id, 64)
        : crypto.randomUUID();

    const dedupKey = `${name.toLowerCase()}|${latitude.toFixed(4)}|${longitude.toFixed(4)}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    normalized.push({
      id,
      name,
      ...(activity ? { activity } : {}),
      latitude: Number(latitude.toFixed(6)),
      longitude: Number(longitude.toFixed(6)),
      radiusMeters,
      ...(addressLabel ? { addressLabel } : {}),
    });

    if (normalized.length >= 15) break;
  }

  return normalized;
}

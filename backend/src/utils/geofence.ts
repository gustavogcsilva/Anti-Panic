import crypto from 'crypto';
import { sanitizePlainText } from './sanitize';

export type LocationCategory = 'RESIDENCIA' | 'TRABALHO' | 'OUTRO';

export interface SavedLocation {
  id: string;
  category: LocationCategory;
  name: string;
  activity?: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  addressLabel?: string;
}

export type PresenceZone = 'RESIDENCIA' | 'TRABALHO' | 'EXTERNAL' | 'UNKNOWN';

export interface UserPresenceState {
  lastZone: PresenceZone;
  leftHomeAt: string | null;
  lastExternalLabel: string | null;
  lastExternalCoords: string | null;
  lastArrivalHomeAt: string | null;
  lastProactiveWhatsappAt: string | null;
  pendingCheckinScheduledFor: string | null;
  lastProactiveMessagePreview: string | null;
}

const VALID_CATEGORIES: ReadonlySet<LocationCategory> = new Set([
  'RESIDENCIA',
  'TRABALHO',
  'OUTRO',
]);

const VALID_ZONES: ReadonlySet<PresenceZone> = new Set([
  'RESIDENCIA',
  'TRABALHO',
  'EXTERNAL',
  'UNKNOWN',
]);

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

export function normalizePresenceState(raw: unknown): UserPresenceState {
  if (!raw || typeof raw !== 'object') {
    return {
      lastZone: 'UNKNOWN',
      leftHomeAt: null,
      lastExternalLabel: null,
      lastExternalCoords: null,
      lastArrivalHomeAt: null,
      lastProactiveWhatsappAt: null,
      pendingCheckinScheduledFor: null,
      lastProactiveMessagePreview: null,
    };
  }

  const record = raw as Record<string, unknown>;
  const zoneRaw =
    typeof record.lastZone === 'string' ? record.lastZone.trim().toUpperCase() : '';
  const lastZone: PresenceZone = VALID_ZONES.has(zoneRaw as PresenceZone)
    ? (zoneRaw as PresenceZone)
    : 'UNKNOWN';

  const asIsoOrNull = (val: unknown): string | null =>
    typeof val === 'string' && !Number.isNaN(new Date(val).getTime()) ? val : null;

  return {
    lastZone,
    leftHomeAt: asIsoOrNull(record.leftHomeAt),
    lastExternalLabel:
      typeof record.lastExternalLabel === 'string'
        ? sanitizePlainText(record.lastExternalLabel, 140) || null
        : null,
    lastExternalCoords:
      typeof record.lastExternalCoords === 'string'
        ? sanitizePlainText(record.lastExternalCoords, 64) || null
        : null,
    lastArrivalHomeAt: asIsoOrNull(record.lastArrivalHomeAt),
    lastProactiveWhatsappAt: asIsoOrNull(record.lastProactiveWhatsappAt),
    pendingCheckinScheduledFor: asIsoOrNull(record.pendingCheckinScheduledFor),
    lastProactiveMessagePreview:
      typeof record.lastProactiveMessagePreview === 'string'
        ? sanitizePlainText(record.lastProactiveMessagePreview, 360) || null
        : null,
  };
}

export function normalizeSavedLocations(raw: unknown): SavedLocation[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const normalized: SavedLocation[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;

    const rawCat =
      typeof record.category === 'string' ? record.category.trim().toUpperCase() : 'OUTRO';
    const category: LocationCategory = VALID_CATEGORIES.has(rawCat as LocationCategory)
      ? (rawCat as LocationCategory)
      : 'OUTRO';

    const defaultName =
      category === 'RESIDENCIA'
        ? 'Residência'
        : category === 'TRABALHO'
          ? 'Trabalho'
          : '';
    const name =
      typeof record.name === 'string' && record.name.trim().length > 0
        ? sanitizePlainText(record.name, 100)
        : defaultName;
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

    // Para RESIDENCIA e TRABALHO, mantemos apenas 1 local principal por categoria (último vence ou primeiro válido)
    const dedupKey =
      category === 'RESIDENCIA' || category === 'TRABALHO'
        ? `base:${category}`
        : `${name.toLowerCase()}|${latitude.toFixed(4)}|${longitude.toFixed(4)}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    normalized.push({
      id,
      category,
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
